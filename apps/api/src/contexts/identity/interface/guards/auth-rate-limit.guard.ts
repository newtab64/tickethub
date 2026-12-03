import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  Optional,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import type Redis from "ioredis";
import { createHash } from "node:crypto";
import { REDIS_CLIENT } from "../../../../database/redis.module";

// So yeu cau toi da moi phut cho mot IP, theo ten handler.
const LIMITS: Record<string, number> = {
  login: 20,
  register: 10,
  checkIdentifier: 30,
};

// shortcut: chi gioi han theo IP, van khoa duoc tai khoan nguoi khac bang 5 lan sai; khi bi lam dung thi gan khoa theo cap IP va tai khoan.
@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly logger = new Logger(AuthRateLimitGuard.name);

  // Redis la tuy chon trong IdentityModule, giong kho refresh token.
  constructor(
    @Optional() @Inject(REDIS_CLIENT) private readonly redis?: Redis,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.redis) return true;
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const route = context.getHandler().name;
    const ipHash = createHash("sha256").update(request.ip).digest("hex");
    const now = Date.now();
    const key = `auth:rl:${route}:${ipHash.slice(0, 24)}:${Math.floor(now / 60000)}`;

    let count: number;
    try {
      const results = await this.redis.multi().incr(key).expire(key, 70).exec();
      count = Number(results?.[0]?.[1]);
    } catch (error) {
      // Fail-open: Redis loi khong duoc chan dang nhap.
      this.logger.warn(
        `Auth rate limit failed, failing open: ${String(error)}`,
      );
      return true;
    }
    if (count <= (LIMITS[route] ?? 10)) return true;

    const retryAfter = Math.ceil((60000 - (now % 60000)) / 1000);
    context
      .switchToHttp()
      .getResponse<FastifyReply>()
      .header("Retry-After", String(retryAfter));
    throw new HttpException(
      {
        success: false,
        error: {
          code: "RATE_LIMITED",
          message: "Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.",
          retryAfterSeconds: retryAfter,
          timestamp: new Date().toISOString(),
        },
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

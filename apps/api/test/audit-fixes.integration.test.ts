import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import Redis from "ioredis";
import type { ExecutionContext } from "@nestjs/common";
import {
  EventStatus,
  HoldSeatsRequestSchema,
  OrderStatus,
  RefundPolicyType,
  TicketStatus,
  UserRole,
} from "@tickethub/shared";
import { env } from "../src/config/env.config";
import { db, sqlClient } from "../src/database/db";
import {
  events,
  orderItems,
  orders,
  ticketTypes,
  tickets,
  users,
} from "../src/database/schema";
import { createRefundUseCases } from "../src/contexts/refund/refund.composition";
import { RefreshSessionUseCase } from "../src/contexts/identity/application/identity.use-cases";
import { RedisRefreshTokenStore } from "../src/contexts/identity/infrastructure/redis-refresh-token.store";
import type {
  TokenService,
  UserRepository,
} from "../src/contexts/identity/domain/identity.ports";
import { AuthRateLimitGuard } from "../src/contexts/identity/interface/guards/auth-rate-limit.guard";

const redis = new Redis(env.REDIS_URL);

after(async () => {
  await redis.quit();
  await sqlClient.end();
});

test("a suspended event refunds 100% even when its policy is NO_REFUND", async () => {
  const [user] = await db.select().from(users).limit(1);
  const [row] = await db
    .select({ tt: ticketTypes, event: events })
    .from(ticketTypes)
    .innerJoin(events, eq(events.id, ticketTypes.eventId))
    .where(eq(events.status, EventStatus.PUBLISHED))
    .limit(1);
  assert.ok(user && row);
  const orderId = randomUUID();
  const ticketId = randomUUID();
  const code = orderId.replace(/-/g, "").slice(0, 16);
  try {
    await db
      .update(events)
      .set({
        status: EventStatus.SUSPENDED,
        refundPolicyType: RefundPolicyType.NO_REFUND,
      })
      .where(eq(events.id, row.event.id));
    await db.insert(orders).values({
      id: orderId,
      orderCode: "SUSP" + code,
      userId: user.id,
      eventId: row.event.id,
      totalAmount: "100000",
      finalAmount: "100000",
      status: OrderStatus.PAID,
      expiresAt: new Date(),
    });
    await db.insert(orderItems).values({
      orderId,
      ticketTypeId: row.tt.id,
      quantity: 1,
      unitPrice: "100000",
      subtotal: "100000",
    });
    await db.insert(tickets).values({
      id: ticketId,
      ticketCode: "TKSUSP" + code,
      orderId,
      userId: user.id,
      eventId: row.event.id,
      ticketTypeId: row.tt.id,
      status: TicketStatus.SOLD,
    });
    const preview = await createRefundUseCases().preview.execute(
      { userId: user.id, role: UserRole.BUYER },
      { orderId, ticketIds: [ticketId] },
    );
    assert.equal(preview.totalRefundAmount, 100000);
  } finally {
    await db.delete(tickets).where(eq(tickets.id, ticketId));
    await db.delete(orderItems).where(eq(orderItems.orderId, orderId));
    await db.delete(orders).where(eq(orders.id, orderId));
    await db
      .update(events)
      .set({
        status: row.event.status,
        refundPolicyType: row.event.refundPolicyType,
      })
      .where(eq(events.id, row.event.id));
  }
});

test("the hold request cannot carry a chosen seat", () => {
  const parsed = HoldSeatsRequestSchema.parse({
    eventId: randomUUID(),
    items: [{ ticketTypeId: randomUUID(), seatId: randomUUID(), quantity: 1 }],
  });
  assert.equal("seatId" in parsed.items[0]!, false);
});

test("one refresh token cannot be exchanged twice at the same time", async () => {
  const jti = randomUUID();
  const refresh = new RefreshSessionUseCase(
    {
      findById: async () => ({ id: "u", status: "ACTIVE" }),
    } as unknown as UserRepository,
    {
      verify: async () => ({ sub: "u", tokenType: "refresh", jti }),
      signAccessToken: async () => "a",
      signRefreshToken: async () => "r",
    } as unknown as TokenService,
    new RedisRefreshTokenStore(redis),
  );
  const results = await Promise.allSettled([
    refresh.execute("t"),
    refresh.execute("t"),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
});

test("login attempts are limited per IP", async () => {
  const ip = randomUUID();
  const guard = new AuthRateLimitGuard(redis);
  const context = {
    getHandler: () => ({ name: "login" }),
    switchToHttp: () => ({
      getRequest: () => ({ ip }),
      getResponse: () => ({ header() {} }),
    }),
  } as unknown as ExecutionContext;
  for (let i = 0; i < 20; i++)
    assert.equal(await guard.canActivate(context), true);
  await assert.rejects(guard.canActivate(context), { status: 429 });
});

test("frequently filtered columns are indexed", async () => {
  const rows = await db.execute<{ indexdef: string }>(
    sql`select indexdef from pg_indexes where schemaname = 'public'`,
  );
  for (const [table, column] of [
    ["order_items", "order_id"],
    ["tickets", "order_id"],
    ["tickets", "user_id"],
    ["tickets", "event_id"],
    ["transactions", "order_id"],
    ["seats", "hold_order_id"],
  ]) {
    assert.ok(
      rows.some((r) =>
        new RegExp(`ON public\\.${table} USING btree \\(${column}\\b`).test(
          r.indexdef,
        ),
      ),
      `missing index ${table}.${column}`,
    );
  }
});

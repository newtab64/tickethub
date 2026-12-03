import { randomUUID } from "node:crypto";
import type { Ed25519QrTokenService } from "../../src/contexts/ticketing/infrastructure/ed25519-qr-token.service";

/** Ky token QR voi thoi diem phat hanh lui ve qua khu. */
export function expiredQrToken(
  service: Ed25519QrTokenService,
  options: {
    sub: string;
    eventId: string;
    orderId: string;
    userId: string;
    issuedAtSecondsAgo: number;
  },
) {
  const { issuedAtSecondsAgo, ...subject } = options;
  const iat = Math.floor(Date.now() / 1000) - issuedAtSecondsAgo;
  return service.generateToken({
    ...subject,
    nonce: randomUUID(),
    iat,
    exp: iat + 30,
  });
}

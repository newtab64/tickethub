import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  GateLookupRequestSchema,
  GateScanRequestSchema,
  GetTicketQrResponseSchema,
} from "@tickethub/shared";
import {
  BARCODE_DETECTOR_UNSUPPORTED_NOTICE,
  buildGateLookupPayload,
  buildGateScanPayload,
  classifyScanError,
  classifyScanSuccess,
  classifyScanVerdict,
  describeGateError,
  extractQrTokenFromInput,
  isValidEmailContact,
  isValidLast4Digits,
  isValidUuid,
  parseGateErrorCode,
  verdictHeadline,
} from "../src/features/gate/domain/gate-rules.ts";

describe("W05-FE2: Ung dung soat ve tai cong (/gate/scanner) va ma QR dong 30s (UC05, UC08)", () => {
  describe("1. Boc tach du lieu ma QR dong (extractQrTokenFromInput)", () => {
    it("Doc chinh xac JSON payload tu ma QR dong", () => {
      const jsonQr = JSON.stringify({
        ticketId: "a0000000-0000-4000-8000-000000000010",
        ticketCode: "TH-982341-01",
        token: "qr_tok_live_123456",
        exp: Date.now() + 30000,
      });

      const parsed = extractQrTokenFromInput(jsonQr);
      assert.equal(parsed.qrToken, "qr_tok_live_123456");
      assert.equal(parsed.ticketCode, "TH-982341-01");
    });

    it("Chap nhan chuoi token thuan tu dau doc ma vach cam tay", () => {
      const parsed = extractQrTokenFromInput("  TH-982341-01  ");
      assert.equal(parsed.qrToken, "TH-982341-01");
    });

    it("Tra ve chuoi rong khi dau vao chi chua khoang trang", () => {
      const parsed = extractQrTokenFromInput("   ");
      assert.equal(parsed.qrToken, "");
    });
  });

  describe("2. Phan loai trang thai soat ve dung hop dong backend W05 (gate-rules)", () => {
    it("Backend tra status CHECKED_IN phai duoc xu ly la VALID", () => {
      assert.equal(classifyScanSuccess("CHECKED_IN"), "VALID");
      assert.equal(classifyScanVerdict("CHECKED_IN"), "VALID");
      assert.equal(classifyScanVerdict("VALID"), "VALID");
      assert.ok(verdictHeadline("VALID").includes("hợp lệ"));
    });

    it("Trich xuat ma loi tu ca err.code lan chuoi message CODE: mo ta cua NestJS", () => {
      assert.equal(
        parseGateErrorCode("UNKNOWN_ERROR", "MALFORMED_QR_TOKEN: bad jwt"),
        "MALFORMED_QR_TOKEN",
      );
      assert.equal(
        parseGateErrorCode(
          "UNKNOWN_ERROR",
          "QR_TOKEN_EXPIRED: Token expired 12 seconds ago",
        ),
        "QR_TOKEN_EXPIRED",
      );
      assert.equal(
        parseGateErrorCode("UNKNOWN_ERROR", "EVENT_NOT_ACTIVE"),
        "EVENT_NOT_ACTIVE",
      );
      assert.equal(
        parseGateErrorCode(
          "TICKET_ALREADY_USED",
          "TICKET_ALREADY_USED: Ve da soat",
        ),
        "TICKET_ALREADY_USED",
      );
    });

    it("Phan biet ro ma QR khong hop le (INVALID) voi ma QR het han (EXPIRED) va quet trung (DUPLICATE)", () => {
      const malformed = describeGateError(
        "UNKNOWN_ERROR",
        "MALFORMED_QR_TOKEN: invalid format",
      );
      assert.equal(malformed.verdict, "INVALID");
      assert.equal(malformed.headline.includes("hết hạn"), false);

      const badSig = describeGateError(
        "UNKNOWN_ERROR",
        "INVALID_QR_SIGNATURE: signature mismatch",
      );
      assert.equal(badSig.verdict, "INVALID");
      assert.equal(badSig.headline.includes("hết hạn"), false);

      const expired = describeGateError(
        "UNKNOWN_ERROR",
        "QR_TOKEN_EXPIRED: Token expired 10 seconds ago",
      );
      assert.equal(expired.verdict, "EXPIRED");
      assert.ok(expired.headline.includes("hết hạn"));

      const duplicate = describeGateError(
        "UNKNOWN_ERROR",
        "TICKET_ALREADY_USED: Vé đã được soát",
      );
      assert.equal(duplicate.verdict, "DUPLICATE");

      assert.equal(
        classifyScanError("UNKNOWN_ERROR", "EVENT_NOT_ACTIVE"),
        "INVALID",
      );

      const unauth = describeGateError("UNKNOWN_ERROR", "Unauthorized", 401);
      assert.equal(unauth.verdict, "INVALID");
      assert.ok(unauth.headline.includes("đăng nhập"));

      const forbidden = describeGateError(
        "UNKNOWN_ERROR",
        "Forbidden resource",
        403,
      );
      assert.equal(forbidden.verdict, "INVALID");
      assert.ok(forbidden.headline.includes("quyền"));
    });

    it("Kiem tra dinh dang UUID, 4 ky tu cuoi va email doi chieu", () => {
      assert.equal(isValidUuid("a0000000-0000-4000-8000-000000000001"), true);
      assert.equal(isValidUuid("gate-a"), false);
      assert.equal(isValidLast4Digits("6868"), true);
      assert.equal(isValidLast4Digits("ab12"), true);
      assert.equal(isValidLast4Digits("123"), false);
      assert.equal(isValidEmailContact("buyer@example.com"), true);
      assert.equal(isValidEmailContact("not-an-email"), false);
      assert.ok(BARCODE_DETECTOR_UNSUPPORTED_NOTICE.length > 20);
    });

    it("Khong gui gateId gia khi de trong va ho tro ca 4 so cuoi lan email day du", () => {
      const scanNoGate = buildGateScanPayload("eyJ.token.sig", "");
      assert.equal("gateId" in scanNoGate, false);
      assert.equal(GateScanRequestSchema.safeParse(scanNoGate).success, true);

      const scanWithGate = buildGateScanPayload(
        "eyJ.token.sig",
        "a0000000-0000-4000-8000-000000000099",
      );
      assert.equal(scanWithGate.gateId, "a0000000-0000-4000-8000-000000000099");
      assert.equal(GateScanRequestSchema.safeParse(scanWithGate).success, true);

      const lookupLast4 = buildGateLookupPayload({
        eventId: "a0000000-0000-4000-8000-000000000001",
        ticketCode: "th-88412-01",
        contact: "6868",
        reason: "Dien thoai khach het pin tai cong",
      });
      assert.equal("gateId" in lookupLast4, false);
      assert.equal(lookupLast4.ticketCode, "TH-88412-01");
      assert.equal(lookupLast4.phoneOrEmailLast4, "6868");
      assert.equal(
        GateLookupRequestSchema.safeParse(lookupLast4).success,
        true,
      );

      const lookupEmail = buildGateLookupPayload({
        eventId: "a0000000-0000-4000-8000-000000000001",
        ticketCode: "TH-88412-01",
        contact: "buyer@example.com",
        reason: "Dien thoai khach vo man hinh",
      });
      assert.equal(lookupEmail.email, "buyer@example.com");
      assert.equal(
        GateLookupRequestSchema.safeParse(lookupEmail).success,
        true,
      );

      const qr = GetTicketQrResponseSchema.safeParse({
        ticketId: "a0000000-0000-4000-8000-000000000010",
        qrToken: "qr_tok_live_123456",
        expiresAt: new Date(Date.now() + 30_000).toISOString(),
        remainingSeconds: 30,
      });
      assert.equal(qr.success, true);
    });
  });
});

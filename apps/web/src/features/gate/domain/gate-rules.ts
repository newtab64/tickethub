import type { GateLookupRequest, GateScanRequest } from "@tickethub/shared";

export type ScanVerdict = "VALID" | "DUPLICATE" | "EXPIRED" | "INVALID";

export interface ScanFeedbackState {
  verdict: ScanVerdict;
  headline: string;
  detail: string;
  ticketCode?: string | undefined;
  buyerName?: string | undefined;
  zoneName?: string | undefined;
  seatLabel?: string | undefined;
  checkedInAt?: string | undefined;
  latencyMs?: number | undefined;
}

export interface ScanHistoryEntry extends ScanFeedbackState {
  id: string;
  scannedAt: string;
  mode: "QR" | "MANUAL";
}

export const BARCODE_DETECTOR_UNSUPPORTED_NOTICE =
  "Trình duyệt này chưa hỗ trợ tự động đọc mã QR từ camera. Bạn hãy dùng Chrome/Edge trên thiết bị hỗ trợ, dùng đầu đọc mã cầm tay hoặc dán mã QR vào ô bên dưới.";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEADING_ERROR_CODE_REGEX = /^([A-Z][A-Z0-9_]{2,})(?:\s*:|$)/;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function isValidLast4Digits(value: string): boolean {
  return /^[0-9A-Za-z]{4}$/.test(value.trim());
}

export function isValidEmailContact(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function extractQrTokenFromInput(rawInput: string): {
  qrToken: string;
  ticketCode?: string | undefined;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return { qrToken: "" };

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        token?: unknown;
        qrToken?: unknown;
        ticketCode?: unknown;
      };
      const tokenRaw =
        typeof parsed.qrToken === "string"
          ? parsed.qrToken
          : typeof parsed.token === "string"
            ? parsed.token
            : "";
      const qrToken = tokenRaw.trim();
      const ticketCode =
        typeof parsed.ticketCode === "string"
          ? parsed.ticketCode.trim()
          : undefined;
      return {
        qrToken: qrToken || trimmed,
        ticketCode,
      };
    } catch {
      return { qrToken: trimmed };
    }
  }

  return { qrToken: trimmed };
}

/**
 * Trich xuat ma loi chuan tu phan hoi backend.
 * NestJS co the tra err.code = "UNKNOWN_ERROR" va dat ma loi o dau chuoi message ("CODE: mo ta").
 */
export function parseGateErrorCode(
  errorCode?: string,
  message?: string,
): string {
  const direct = (errorCode || "").trim().toUpperCase();
  if (direct && direct !== "UNKNOWN_ERROR") {
    return direct;
  }
  const msg = (message || "").trim();
  const match = msg.match(LEADING_ERROR_CODE_REGEX);
  if (match?.[1]) {
    return match[1].toUpperCase();
  }
  return direct || "UNKNOWN_ERROR";
}

/** Phan loai trang thai thanh cong tu POST /gate/scan va POST /gate/lookup (HTTP 200). */
export function classifyScanSuccess(status?: string): ScanVerdict {
  const normalized = (status || "").trim().toUpperCase();
  if (
    normalized === "CHECKED_IN" ||
    normalized === "VALID" ||
    normalized === "CHECKED_IN_OK"
  ) {
    return "VALID";
  }
  return "INVALID";
}

/** Phan loai ket qua loi tu ma loi / thong diep backend (khong danh dong loi cu phap thanh het han). */
export function classifyScanError(
  errorCode?: string,
  message?: string,
): ScanVerdict {
  const code = parseGateErrorCode(errorCode, message);
  if (
    code === "TICKET_ALREADY_USED" ||
    code === "ALREADY_CHECKED_IN" ||
    code.includes("DUPLICATE") ||
    code === "USED"
  ) {
    return "DUPLICATE";
  }
  if (code === "QR_TOKEN_EXPIRED" || code === "QR_EXPIRED") {
    return "EXPIRED";
  }
  return "INVALID";
}

/** Ham tong hop phan loai verdict cho ca phan hoi thanh cong lan loi. */
export function classifyScanVerdict(
  status?: string,
  errorCode?: string,
  message?: string,
): ScanVerdict {
  if (status && status.trim().length > 0) {
    return classifyScanSuccess(status);
  }
  return classifyScanError(errorCode, message);
}

export function verdictHeadline(verdict: ScanVerdict): string {
  switch (verdict) {
    case "VALID":
      return "Vé hợp lệ - Mời vào cổng";
    case "DUPLICATE":
      return "Vé đã được soát trước đó";
    case "EXPIRED":
      return "Mã QR đã hết hạn";
    default:
      return "Vé hoặc mã QR không hợp lệ";
  }
}

export function describeGateError(
  errorCode?: string,
  rawMessage?: string,
  httpStatus?: number,
): { verdict: ScanVerdict; headline: string; detail: string } {
  const code = parseGateErrorCode(errorCode, rawMessage);
  const verdict = classifyScanError(code, rawMessage);

  switch (code) {
    case "QR_TOKEN_EXPIRED":
    case "QR_EXPIRED":
      return {
        verdict: "EXPIRED",
        headline: "Mã QR đã hết hạn",
        detail:
          "Vui lòng yêu cầu khách mở lại vé trên ứng dụng để lấy mã QR mới (tự đổi mỗi 30 giây).",
      };
    case "TICKET_ALREADY_USED":
    case "ALREADY_CHECKED_IN":
      return {
        verdict: "DUPLICATE",
        headline: "Vé đã được soát trước đó",
        detail:
          "Vé này đã được xác nhận qua cổng trước đó và không thể dùng lại.",
      };
    case "MALFORMED_QR_TOKEN":
    case "INVALID_QR_SIGNATURE":
    case "QR_TICKET_MISMATCH":
      return {
        verdict: "INVALID",
        headline: "Mã QR không hợp lệ",
        detail:
          "Mã QR không đúng định dạng hoặc chữ ký bảo mật không khớp hệ thống.",
      };
    case "TICKET_NOT_FOUND":
      return {
        verdict: "INVALID",
        headline: "Không tìm thấy vé",
        detail: "Mã vé không tồn tại trong sự kiện đang chọn.",
      };
    case "TICKET_NOT_ACTIVE":
    case "TICKET_NOT_ELIGIBLE":
      return {
        verdict: "INVALID",
        headline: "Vé không còn hiệu lực",
        detail: "Vé đã bị hủy, hoàn tiền hoặc chưa hoàn tất thanh toán.",
      };
    case "VERIFICATION_FAILED":
      return {
        verdict: "INVALID",
        headline: "Thông tin đối chiếu chưa khớp",
        detail: "4 ký tự cuối SĐT hoặc email không khớp với chủ sở hữu vé.",
      };
    case "EVENT_NOT_ACTIVE":
      return {
        verdict: "INVALID",
        headline: "Sự kiện chưa mở soát vé",
        detail:
          "Sự kiện chưa được phát hành hoặc đang tạm dừng. Kiểm tra lại sự kiện đang chọn.",
      };
    case "CHECKIN_OUTSIDE_EVENT_WINDOW":
      return {
        verdict: "INVALID",
        headline: "Ngoài khung giờ soát vé",
        detail: "Chưa đến giờ mở cổng hoặc sự kiện đã kết thúc.",
      };
    case "STAFF_NOT_ASSIGNED_TO_EVENT":
      return {
        verdict: "INVALID",
        headline: "Chưa được phân công vào sự kiện",
        detail: "Tài khoản của bạn chưa được gán ca trực cho sự kiện này.",
      };
    case "STAFF_NOT_ASSIGNED_TO_GATE":
    case "INVALID_GATE_ID":
      return {
        verdict: "INVALID",
        headline: "Mã cổng không hợp lệ",
        detail:
          "Hãy để trống ô mã cổng để dùng cổng được phân công, hoặc nhập đúng mã cổng của sự kiện.",
      };
    case "GATE_REQUIRED":
      return {
        verdict: "INVALID",
        headline: "Thiếu mã cổng soát vé",
        detail:
          "Tài khoản chưa gắn cổng mặc định. Vui lòng nhập mã cổng hợp lệ trước khi soát.",
      };
    case "STAFF_INACTIVE":
      return {
        verdict: "INVALID",
        headline: "Tài khoản soát vé đang bị khóa",
        detail: "Liên hệ ban tổ chức để kích hoạt lại quyền soát vé.",
      };
    case "VALIDATION_ERROR":
      return {
        verdict: "INVALID",
        headline: "Thông tin nhập chưa hợp lệ",
        detail:
          "Kiểm tra lại mã vé, mã cổng hoặc thông tin đối chiếu rồi thử lại.",
      };
    case "NETWORK_ERROR":
      return {
        verdict: "INVALID",
        headline: "Không thể kết nối máy chủ soát vé",
        detail: "Kiểm tra đường truyền mạng rồi thử lại.",
      };
    default: {
      if (httpStatus === 401) {
        return {
          verdict: "INVALID",
          headline: "Chưa đăng nhập tài khoản soát vé",
          detail:
            "Vui lòng đăng nhập bằng tài khoản Nhân viên soát vé hoặc Quản trị viên để tiếp tục.",
        };
      }
      if (httpStatus === 403) {
        return {
          verdict: "INVALID",
          headline: "Không có quyền soát vé",
          detail:
            "Tài khoản hiện tại không thuộc vai trò Nhân viên soát vé hoặc Quản trị viên.",
        };
      }
      const cleaned = (rawMessage || "")
        .replace(LEADING_ERROR_CODE_REGEX, "")
        .trim();
      return {
        verdict,
        headline: verdictHeadline(verdict),
        detail: cleaned || "Không thể xác thực vé tại cổng. Vui lòng thử lại.",
      };
    }
  }
}

/** Tao payload quet QR: chi gui gateId khi nguoi dung nhap UUID cong hop le. */
export function buildGateScanPayload(
  qrToken: string,
  optionalGateId?: string,
): GateScanRequest {
  const payload: GateScanRequest = { qrToken: qrToken.trim() };
  const gate = optionalGateId?.trim();
  if (gate && isValidUuid(gate)) {
    payload.gateId = gate;
  }
  return payload;
}

/** Tao payload tra cuu thu cong: ho tro 4 ky tu cuoi hoac email day du, khong gui gateId gia. */
export function buildGateLookupPayload(input: {
  eventId: string;
  ticketCode: string;
  contact: string;
  reason: string;
  optionalGateId?: string;
}): GateLookupRequest {
  const contact = input.contact.trim();
  const payload: GateLookupRequest = {
    eventId: input.eventId.trim(),
    ticketCode: input.ticketCode.trim().toUpperCase(),
    reason: input.reason.trim(),
  };
  if (contact.includes("@")) {
    payload.email = contact;
  } else {
    payload.phoneOrEmailLast4 = contact;
  }
  const gate = input.optionalGateId?.trim();
  if (gate && isValidUuid(gate)) {
    payload.gateId = gate;
  }
  return payload;
}

/**
 * Quy tac dong bo trang thai ghe thoi gian thuc (SSE) va ton kho du phong (UC04).
 * Ham thuan, khong phu thuoc React hay mang.
 */

export type SeatLiveStatus = "AVAILABLE" | "HELD" | "SOLD" | "BLOCKED";

export interface SeatStatusChangedPayload {
  seatIds: string[];
  status: SeatLiveStatus;
  zoneId?: string | undefined;
  expiresAt?: string | null | undefined;
}

/** Ban do so ve kha dung theo ma hang ve (ticketTypeId -> available). */
export type InventoryCountMap = Record<string, number>;

export const DEFAULT_POLLING_INTERVAL_MS = 10_000;

const DEFAULT_API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";

export function buildSeatStreamUrl(
  eventId: string,
  apiBaseUrl: string = DEFAULT_API_BASE_URL,
): string {
  return `${apiBaseUrl}/events/${encodeURIComponent(eventId)}/seats/stream`;
}

export function buildSeatInventoryUrl(
  eventId: string,
  apiBaseUrl: string = DEFAULT_API_BASE_URL,
): string {
  return `${apiBaseUrl}/events/${encodeURIComponent(eventId)}/inventory`;
}

const VALID_SEAT_STATUSES: ReadonlySet<string> = new Set<SeatLiveStatus>([
  "AVAILABLE",
  "HELD",
  "SOLD",
  "BLOCKED",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Phan tich du lieu su kien seat_status_changed tu backend SSE. */
export function parseSeatStreamPayload(
  raw: string,
): SeatStatusChangedPayload | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if (!Array.isArray(parsed.seatIds) || typeof parsed.status !== "string") {
      return null;
    }
    if (!VALID_SEAT_STATUSES.has(parsed.status)) {
      return null;
    }

    const seatIds = parsed.seatIds.filter(
      (id): id is string => typeof id === "string" && id.length > 0,
    );
    const result: SeatStatusChangedPayload = {
      seatIds,
      status: parsed.status as SeatLiveStatus,
    };
    if (typeof parsed.zoneId === "string" && parsed.zoneId.length > 0) {
      result.zoneId = parsed.zoneId;
    }
    if (typeof parsed.expiresAt === "string" || parsed.expiresAt === null) {
      result.expiresAt = parsed.expiresAt;
    }
    return result;
  } catch {
    return null;
  }
}

/**
 * Phan tich phan hoi GET /api/v1/events/:id/inventory cua backend:
 * { success: true, data: { eventId, items: [{ ticketTypeId, available, ... }], refreshedAt } }
 */
export function parseInventorySnapshot(
  json: unknown,
): InventoryCountMap | null {
  if (!isRecord(json)) return null;
  const payload = isRecord(json.data) ? json.data : json;
  const items = payload.items;
  if (!Array.isArray(items)) return null;

  const map: InventoryCountMap = {};
  for (const entry of items) {
    if (!isRecord(entry)) continue;
    const id = entry.ticketTypeId;
    const available = entry.available;
    if (
      typeof id === "string" &&
      id.length > 0 &&
      typeof available === "number" &&
      Number.isFinite(available)
    ) {
      map[id] = Math.max(0, Math.floor(available));
    }
  }
  return map;
}

/** Cap nhat bang trang thai tung ghe khi nhan su kien SSE seat_status_changed. */
export function applySeatStatusEvent(
  prev: Record<string, SeatLiveStatus>,
  payload: SeatStatusChangedPayload,
): Record<string, SeatLiveStatus> {
  if (payload.seatIds.length === 0) return prev;
  const next: Record<string, SeatLiveStatus> = { ...prev };
  for (const seatId of payload.seatIds) {
    next[seatId] = payload.status;
  }
  return next;
}

/** Ap dung so ve con lai moi nhat tu snapshot ton kho len danh sach hang ve. */
export function applyInventoryOverrides<
  T extends { id: string; availableTickets: number },
>(listings: T[], snapshot: InventoryCountMap | null): T[] {
  if (!snapshot) return listings;
  let changed = false;
  const updated = listings.map((item) => {
    const freshCount = snapshot[item.id];
    if (freshCount === undefined || freshCount === item.availableTickets) {
      return item;
    }
    changed = true;
    return { ...item, availableTickets: freshCount };
  });
  return changed ? updated : listings;
}

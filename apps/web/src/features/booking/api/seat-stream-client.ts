import {
  DEFAULT_POLLING_INTERVAL_MS,
  buildSeatInventoryUrl,
  buildSeatStreamUrl,
  parseInventorySnapshot,
  parseSeatStreamPayload,
  type InventoryCountMap,
  type SeatLiveStatus,
  type SeatStatusChangedPayload,
} from "../domain/seat-stream";

export type { InventoryCountMap, SeatLiveStatus, SeatStatusChangedPayload };
export {
  DEFAULT_POLLING_INTERVAL_MS,
  buildSeatInventoryUrl,
  buildSeatStreamUrl,
  parseInventorySnapshot,
  parseSeatStreamPayload,
};

/** Tai ton kho moi nhat tu API du phong khi kenh SSE bi ngat ket noi. */
export async function fetchInventorySnapshot(
  eventId: string,
  signal?: AbortSignal,
): Promise<InventoryCountMap | null> {
  try {
    const init: RequestInit = {
      method: "GET",
      credentials: "include",
    };
    if (signal) init.signal = signal;

    const res = await fetch(buildSeatInventoryUrl(eventId), init);
    if (!res.ok) return null;
    const json: unknown = await res.json();
    return parseInventorySnapshot(json);
  } catch {
    return null;
  }
}

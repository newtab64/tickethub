"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import {
  DEFAULT_POLLING_INTERVAL_MS,
  buildSeatStreamUrl,
  fetchInventorySnapshot,
  parseSeatStreamPayload,
  type InventoryCountMap,
  type SeatLiveStatus,
  type SeatStatusChangedPayload,
} from "../api/seat-stream-client";
import { applySeatStatusEvent } from "../domain/seat-stream";

export type { InventoryCountMap, SeatLiveStatus, SeatStatusChangedPayload };
export { DEFAULT_POLLING_INTERVAL_MS };

export interface UseSeatStreamOptions {
  eventId: string;
  enabled?: boolean;
  pollingIntervalMs?: number;
  onSeatStatusChanged?: (payload: SeatStatusChangedPayload) => void;
  onInventorySync?: () => void;
}

export interface UseSeatStreamReturn {
  isConnected: boolean;
  isPollingFallback: boolean;
  lastUpdated: Date | null;
  seatStatusMap: Record<string, SeatLiveStatus>;
  inventorySnapshot: InventoryCountMap | null;
  inventorySnapshotAt: number;
  heldCount: number;
  reconnect: () => void;
}

const SYNC_DEBOUNCE_MS = 250;

/**
 * Dong bo trang thai ghe thoi gian thuc qua SSE voi du phong lay ton kho moi 10 giay.
 * Moi su kien seat_status_changed va moi chu ky polling deu cap nhat lai so ghe con lai.
 */
export function useSeatStream({
  eventId,
  enabled = true,
  pollingIntervalMs = DEFAULT_POLLING_INTERVAL_MS,
  onSeatStatusChanged,
  onInventorySync,
}: UseSeatStreamOptions): UseSeatStreamReturn {
  const [isConnected, setIsConnected] = useState(false);
  const [isPollingFallback, setIsPollingFallback] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [seatStatusMap, setSeatStatusMap] = useState<
    Record<string, SeatLiveStatus>
  >({});
  const [inventorySnapshot, setInventorySnapshot] =
    useState<InventoryCountMap | null>(null);
  const [inventorySnapshotAt, setInventorySnapshotAt] = useState(0);
  const [reconnectTick, setReconnectTick] = useState(0);

  const onSeatChangeRef = useRef(onSeatStatusChanged);
  const onSyncRef = useRef(onInventorySync);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onSeatChangeRef.current = onSeatStatusChanged;
  }, [onSeatStatusChanged]);

  useEffect(() => {
    onSyncRef.current = onInventorySync;
  }, [onInventorySync]);

  const scheduleInventorySync = useCallback(() => {
    if (syncTimerRef.current) return;
    syncTimerRef.current = setTimeout(() => {
      syncTimerRef.current = null;
      onSyncRef.current?.();
    }, SYNC_DEBOUNCE_MS);
  }, []);

  const applyPayload = useCallback(
    (payload: SeatStatusChangedPayload) => {
      setSeatStatusMap((prev) => applySeatStatusEvent(prev, payload));
      setLastUpdated(new Date());
      onSeatChangeRef.current?.(payload);
      // Backend SSE phat seatIds + status (khong kem zoneId), nen can dong bo lai ton kho.
      scheduleInventorySync();
    },
    [scheduleInventorySync],
  );

  const reconnect = useCallback(() => {
    setReconnectTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled || !eventId || typeof window === "undefined") return;

    let es: EventSource | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let bc: BroadcastChannel | null = null;
    const abortCtrl = new AbortController();

    const runInventoryPoll = () => {
      void fetchInventorySnapshot(eventId, abortCtrl.signal).then((snap) => {
        if (abortCtrl.signal.aborted) return;
        if (snap) {
          const now = Date.now();
          setInventorySnapshot(snap);
          setInventorySnapshotAt(now);
          setLastUpdated(new Date(now));
        }
        onSyncRef.current?.();
      });
    };

    const startPolling = () => {
      if (pollTimer) return;
      setIsPollingFallback(true);
      runInventoryPoll();
      pollTimer = setInterval(runInventoryPoll, pollingIntervalMs);
    };

    if ("BroadcastChannel" in window) {
      bc = new BroadcastChannel(`tickethub-seats-${eventId}`);
      bc.onmessage = (evt: MessageEvent) => {
        const parsed =
          typeof evt.data === "string"
            ? parseSeatStreamPayload(evt.data)
            : null;
        if (parsed) applyPayload(parsed);
      };
    }

    if ("EventSource" in window) {
      try {
        es = new EventSource(buildSeatStreamUrl(eventId), {
          withCredentials: true,
        });
        es.onopen = () => {
          setIsConnected(true);
          setIsPollingFallback(false);
          if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
          }
          // Lam moi ton kho ngay khi ket noi SSE tro lai de khong sot su kien.
          scheduleInventorySync();
        };
        es.addEventListener("seat_status_changed", (evt: MessageEvent) => {
          const parsed = parseSeatStreamPayload(String(evt.data ?? ""));
          if (parsed) {
            applyPayload(parsed);
            bc?.postMessage(JSON.stringify(parsed));
          }
        });
        es.onerror = () => {
          setIsConnected(false);
          startPolling();
        };
      } catch {
        startPolling();
      }
    } else {
      startPolling();
    }

    return () => {
      abortCtrl.abort();
      es?.close();
      bc?.close();
      if (pollTimer) clearInterval(pollTimer);
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [
    enabled,
    eventId,
    pollingIntervalMs,
    reconnectTick,
    applyPayload,
    scheduleInventorySync,
  ]);

  const heldCount = Object.values(seatStatusMap).filter(
    (s) => s === "HELD",
  ).length;

  return {
    isConnected,
    isPollingFallback,
    lastUpdated,
    seatStatusMap,
    inventorySnapshot,
    inventorySnapshotAt,
    heldCount,
    reconnect,
  };
}

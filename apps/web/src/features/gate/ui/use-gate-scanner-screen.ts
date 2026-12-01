"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPublicEvents } from "@/features/event";
import { lookupGateTicket, scanGateTicket } from "../api/gate-api";
import {
  BARCODE_DETECTOR_UNSUPPORTED_NOTICE,
  buildGateLookupPayload,
  buildGateScanPayload,
  extractQrTokenFromInput,
  isValidEmailContact,
  isValidLast4Digits,
  isValidUuid,
  type ScanFeedbackState,
  type ScanHistoryEntry,
} from "../domain/gate-rules";
import { triggerScanFeedback } from "./sound-haptics";

export type GateScannerMode = "QR" | "MANUAL";

type BarcodeDetectorCtor = new (opts: { formats: string[] }) => {
  detect: (
    source: HTMLVideoElement,
  ) => Promise<Array<{ rawValue?: string | undefined }>>;
};

function getBarcodeDetectorCtor(): BarcodeDetectorCtor | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
    .BarcodeDetector;
}

/** Trang thai va logic cho man hinh soat ve tai cong /gate/scanner. */
export function useGateScannerScreen() {
  const eventsQuery = useQuery({
    queryKey: ["gate-active-events"],
    queryFn: fetchPublicEvents,
    retry: 1,
  });
  const events = eventsQuery.data ?? [];

  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [gateIdInput, setGateIdInput] = useState<string>("");
  const [mode, setMode] = useState<GateScannerMode>("QR");

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [qrInput, setQrInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [manualTicketCode, setManualTicketCode] = useState("");
  const [manualContact, setManualContact] = useState("");
  const [manualReason, setManualReason] = useState(
    "Điện thoại khách hết pin hoặc không hiển thị được mã QR",
  );
  const [manualError, setManualError] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<ScanFeedbackState | null>(null);
  const [history, setHistory] = useState<ScanHistoryEntry[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastScannedRef = useRef<{ token: string; at: number }>({
    token: "",
    at: 0,
  });

  const activeEventId = selectedEventId || events[0]?.id || "";

  const recordFeedback = useCallback(
    (result: ScanFeedbackState, entryMode: "QR" | "MANUAL") => {
      setFeedback(result);
      triggerScanFeedback(result.verdict);
      setHistory((prev) => [
        {
          ...result,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          scannedAt: new Date().toLocaleTimeString("vi-VN"),
          mode: entryMode,
        },
        ...prev.slice(0, 19),
      ]);
    },
    [],
  );

  const handleSubmitQr = useCallback(
    async (
      rawInput: string,
      source: "MANUAL_INPUT" | "CAMERA" = "MANUAL_INPUT",
    ) => {
      const { qrToken, ticketCode } = extractQrTokenFromInput(rawInput);
      if (!qrToken) return;

      const trimmedGate = gateIdInput.trim();
      if (trimmedGate && !isValidUuid(trimmedGate)) {
        setFeedback({
          verdict: "INVALID",
          headline: "Mã cổng không đúng định dạng",
          detail:
            "Mã cổng phải là UUID hợp lệ, hoặc để trống để hệ thống dùng cổng bạn được phân công.",
          ticketCode,
        });
        return;
      }

      const now = Date.now();
      if (
        source === "CAMERA" &&
        lastScannedRef.current.token === qrToken &&
        now - lastScannedRef.current.at < 2500
      ) {
        return;
      }
      lastScannedRef.current = { token: qrToken, at: now };

      setIsSubmitting(true);
      const payload = buildGateScanPayload(qrToken, trimmedGate || undefined);
      const result = await scanGateTicket(payload, ticketCode);
      recordFeedback(result, "QR");
      setIsSubmitting(false);
      setQrInput("");
    },
    [gateIdInput, recordFeedback],
  );

  const handleSubmitManualLookup = useCallback(async () => {
    setManualError(null);
    const code = manualTicketCode.trim().toUpperCase();
    const contact = manualContact.trim();
    const reason = manualReason.trim();
    const trimmedGate = gateIdInput.trim();

    if (!activeEventId || !isValidUuid(activeEventId)) {
      setManualError("Vui lòng chọn một sự kiện đang hoạt động từ danh sách.");
      return;
    }
    if (trimmedGate && !isValidUuid(trimmedGate)) {
      setManualError(
        "Mã cổng phải là UUID hợp lệ, hoặc để trống để dùng cổng đã phân công.",
      );
      return;
    }
    if (!code) {
      setManualError("Vui lòng nhập mã vé cần kiểm tra.");
      return;
    }
    const contactValid = contact.includes("@")
      ? isValidEmailContact(contact)
      : isValidLast4Digits(contact);
    if (!contactValid) {
      setManualError(
        "Nhập đúng 4 ký tự cuối của số điện thoại/email hoặc địa chỉ email đầy đủ.",
      );
      return;
    }
    if (reason.length < 5) {
      setManualError("Vui lòng ghi rõ lý do hỗ trợ (tối thiểu 5 ký tự).");
      return;
    }

    setIsSubmitting(true);
    const payload = buildGateLookupPayload({
      eventId: activeEventId,
      ticketCode: code,
      contact,
      reason,
      optionalGateId: trimmedGate || undefined,
    });
    const result = await lookupGateTicket(payload);
    recordFeedback(result, "MANUAL");
    setIsSubmitting(false);
    setManualTicketCode("");
    setManualContact("");
  }, [
    activeEventId,
    gateIdInput,
    manualTicketCode,
    manualContact,
    manualReason,
    recordFeedback,
  ]);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setCameraNotice(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraError(
        "Thiết bị chưa hỗ trợ mở camera trên trình duyệt. Bạn có thể dùng đầu đọc cầm tay hoặc nhập mã QR bên dưới.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      const BarcodeCtor = getBarcodeDetectorCtor();
      if (BarcodeCtor && videoRef.current) {
        const detector = new BarcodeCtor({ formats: ["qr_code"] });
        scanTimerRef.current = setInterval(() => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          void detector
            .detect(videoRef.current)
            .then((codes) => {
              const first = codes[0]?.rawValue;
              if (first) void handleSubmitQr(first, "CAMERA");
            })
            .catch(() => undefined);
        }, 350);
      } else {
        setCameraNotice(BARCODE_DETECTOR_UNSUPPORTED_NOTICE);
      }
    } catch {
      setCameraError(
        "Không mở được camera. Hãy cấp quyền camera cho trình duyệt hoặc chuyển sang nhập mã thủ công.",
      );
      stopCamera();
    }
  }, [handleSubmitQr, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleChangeMode = useCallback((nextMode: GateScannerMode) => {
    setMode(nextMode);
    setFeedback(null);
    setManualError(null);
  }, []);

  const validCount = history.filter((h) => h.verdict === "VALID").length;
  const rejectedCount = history.length - validCount;

  return {
    events,
    eventsLoading: eventsQuery.isLoading,
    eventsError: eventsQuery.isError,
    reloadEvents: () => void eventsQuery.refetch(),
    selectedEventId: activeEventId,
    setSelectedEventId,
    gateIdInput,
    setGateIdInput,
    mode,
    setMode: handleChangeMode,
    cameraActive,
    cameraError,
    cameraNotice,
    startCamera,
    stopCamera,
    videoRef,
    qrInput,
    setQrInput,
    isSubmitting,
    handleSubmitQr,
    manualTicketCode,
    setManualTicketCode,
    manualContact,
    setManualContact,
    manualReason,
    setManualReason,
    manualError,
    handleSubmitManualLookup,
    feedback,
    clearFeedback: () => setFeedback(null),
    history,
    validCount,
    rejectedCount,
  };
}

export type GateScannerScreen = ReturnType<typeof useGateScannerScreen>;

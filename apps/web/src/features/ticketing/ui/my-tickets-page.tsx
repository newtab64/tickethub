"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import type { GetTicketQrResponse, MyTicketItem } from "@tickethub/shared";
import {
  Calendar,
  MapPin,
  QrCode,
  CheckCircle2,
  Ticket,
  X,
  ShieldCheck,
  Clock,
  RefreshCw,
} from "lucide-react";
import { apiClient } from "@/shared/api/client";
import { formatVndCurrency } from "@/shared/lib/format-vi";

const QR_REFRESH_MS = 28_000;

function formatEventTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function MyTicketsPage() {
  const [tickets, setTickets] = useState<MyTicketItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedTicket, setSelectedTicket] = useState<MyTicketItem | null>(
    null,
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrExpiresAt, setQrExpiresAt] = useState<string | null>(null);
  const [qrSecondsLeft, setQrSecondsLeft] = useState<number>(30);
  const [qrError, setQrError] = useState<string | null>(null);
  const [isRefreshingQr, setIsRefreshingQr] = useState(false);

  const loadTickets = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await apiClient<MyTicketItem[]>("/tickets/my-tickets");
      setTickets(Array.isArray(data) ? data : []);
    } catch {
      setLoadError(
        "Không thể tải danh sách vé của bạn. Vui lòng đăng nhập lại hoặc thử lại sau.",
      );
      setTickets([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const data = await apiClient<MyTicketItem[]>("/tickets/my-tickets");
        if (!cancelled) {
          setTickets(Array.isArray(data) ? data : []);
          setLoadError(null);
        }
      } catch {
        if (!cancelled) {
          setLoadError(
            "Không thể tải danh sách vé của bạn. Vui lòng đăng nhập lại hoặc thử lại sau.",
          );
          setTickets([]);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchRollingQr = useCallback(async (ticketId: string) => {
    setIsRefreshingQr(true);
    setQrError(null);
    try {
      const qr = await apiClient<GetTicketQrResponse>(
        `/tickets/${encodeURIComponent(ticketId)}/qr`,
      );
      const dataUrl = await QRCode.toDataURL(qr.qrToken, {
        width: 400,
        margin: 1,
        color: {
          dark: "#141d23",
          light: "#ffffff",
        },
        errorCorrectionLevel: "M",
      });
      setQrDataUrl(dataUrl);
      setQrExpiresAt(qr.expiresAt);
      setQrSecondsLeft(qr.remainingSeconds);
    } catch {
      setQrDataUrl("");
      setQrError(
        "Không thể cấp mã QR động Ed25519 cho vé này. Vé có thể đã được soát hoặc sự kiện đang tạm ngưng.",
      );
    } finally {
      setIsRefreshingQr(false);
    }
  }, []);

  const openQrModal = (ticket: MyTicketItem) => {
    setQrDataUrl("");
    setQrExpiresAt(null);
    setQrError(null);
    setSelectedTicket(ticket);
    void fetchRollingQr(ticket.id);
  };

  const closeQrModal = () => {
    setSelectedTicket(null);
    setQrDataUrl("");
    setQrExpiresAt(null);
    setQrError(null);
  };

  useEffect(() => {
    if (!selectedTicket) return;
    const refreshTimer = setInterval(() => {
      void fetchRollingQr(selectedTicket.id);
    }, QR_REFRESH_MS);

    return () => clearInterval(refreshTimer);
  }, [selectedTicket, fetchRollingQr]);

  useEffect(() => {
    if (!qrExpiresAt || !selectedTicket) return;
    const sync = () => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(qrExpiresAt).getTime() - Date.now()) / 1000),
      );
      setQrSecondsLeft(remaining);
    };
    sync();
    const timer = setInterval(sync, 1000);
    return () => clearInterval(timer);
  }, [qrExpiresAt, selectedTicket]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-extrabold tracking-[-0.02em] text-foreground">
            Vé của tôi
          </h1>
          <p className="text-[14px] text-muted-foreground">
            Danh sách vé điện tử đã xác thực trên hệ thống TicketHub
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadTickets()}
          className="inline-flex items-center gap-1.5 justify-center h-10 px-4 rounded-full border border-border bg-background text-foreground text-[13px] font-semibold hover:border-primary hover:text-primary transition-colors self-start"
        >
          <RefreshCw className="size-4 text-primary" />
          Làm mới danh sách
        </button>
      </div>

      {isLoading ? (
        <div className="rounded-[16px] border border-border bg-background p-8 text-center text-sm text-muted-foreground">
          Đang tải danh sách vé...
        </div>
      ) : loadError ? (
        <div className="rounded-[16px] border border-destructive/30 bg-destructive/5 p-6 text-center space-y-3">
          <p className="text-sm font-medium text-destructive">{loadError}</p>
          <Link
            href="/auth"
            className="inline-flex items-center justify-center h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-bold"
          >
            Đăng nhập lại
          </Link>
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-[16px] border border-border bg-background p-8 text-center space-y-3">
          <Ticket className="size-8 text-muted-foreground mx-auto" />
          <p className="text-sm font-semibold text-foreground">
            Bạn chưa có vé sự kiện nào
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center h-10 px-5 rounded-full bg-primary text-primary-foreground text-[13px] font-bold"
          >
            Khám phá sự kiện
          </Link>
        </div>
      ) : (
        <div className="space-y-4 max-w-3xl">
          {tickets.map((ticket) => (
            <div
              key={ticket.id}
              className="rounded-[16px] border border-border bg-background shadow-xs overflow-hidden"
            >
              <div className="p-6 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-primary text-[12px] font-bold">
                    <CheckCircle2 className="size-3.5" /> Trạng thái:{" "}
                    {ticket.status}
                  </span>
                  <span className="text-[12px] font-mono font-bold text-muted-foreground">
                    MÃ ĐƠN #{ticket.orderCode}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
                  {ticket.eventBannerUrl &&
                    /^https?:\/\//i.test(ticket.eventBannerUrl) && (
                      <Image
                        src={ticket.eventBannerUrl}
                        alt={ticket.eventTitle}
                        width={128}
                        height={80}
                        unoptimized
                        className="w-full sm:w-32 aspect-[16/10] object-cover rounded-[10px] bg-secondary shrink-0"
                      />
                    )}
                  <div className="space-y-1.5">
                    <h2 className="text-[19px] sm:text-[21px] font-extrabold text-foreground">
                      {ticket.eventTitle}
                    </h2>
                    <div className="flex flex-wrap items-center gap-4 text-[13px] text-muted-foreground pt-0.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="size-4 text-primary" />{" "}
                        {formatEventTime(ticket.eventStartTime)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="size-4 text-primary" />{" "}
                        {ticket.eventVenueName}, {ticket.eventCity}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 rounded-[12px] bg-muted border border-border p-4">
                  <div>
                    <span className="block text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Hạng vé
                    </span>
                    <span className="font-bold text-[15px] text-foreground">
                      {ticket.ticketTypeName}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Vị trí
                    </span>
                    <span className="font-mono font-bold text-[14px] text-foreground">
                      {ticket.seatInfo.formattedLabel}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Mã vé dự phòng
                    </span>
                    <span className="font-mono font-bold text-[13px] text-foreground break-all">
                      {ticket.ticketCode}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Giá thực trả
                    </span>
                    <span className="font-bold text-[15px] text-primary">
                      {formatVndCurrency(ticket.effectivePaidPrice)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ShieldCheck className="size-4 text-primary" />
                    Mã QR động ký số Ed25519 tự động làm mới mỗi 30 giây
                  </span>
                  <button
                    type="button"
                    onClick={() => openQrModal(ticket)}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-primary text-primary-foreground text-[13px] font-bold hover:bg-primary/90 transition-colors"
                  >
                    <QrCode className="size-4" />
                    Mở mã QR soát vé
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-background border border-border rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl relative">
            <button
              type="button"
              onClick={closeQrModal}
              aria-label="Đóng mã QR"
              className="absolute top-4 right-4 h-8 w-8 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <X className="size-4" />
            </button>

            <div className="space-y-1 pr-8">
              <h3 className="text-base font-bold text-foreground">
                {selectedTicket.eventTitle}
              </h3>
              <p className="text-xs text-muted-foreground">
                {selectedTicket.seatInfo.formattedLabel}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-white p-4 flex items-center justify-center min-h-[260px]">
              {qrError ? (
                <p className="text-xs text-destructive text-center">
                  {qrError}
                </p>
              ) : qrDataUrl ? (
                <Image
                  src={qrDataUrl}
                  alt="Mã QR động soát vé Ed25519"
                  width={240}
                  height={240}
                  unoptimized
                />
              ) : (
                <p className="text-xs text-muted-foreground">
                  Đang tạo mã QR động...
                </p>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5 text-primary" />
                Làm mới sau {qrSecondsLeft} giây
              </span>
              <button
                type="button"
                disabled={isRefreshingQr}
                onClick={() => void fetchRollingQr(selectedTicket.id)}
                className="text-primary font-semibold hover:underline disabled:opacity-50"
              >
                Làm mới ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

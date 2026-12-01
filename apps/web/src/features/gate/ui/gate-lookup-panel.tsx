"use client";

import {
  CheckCircle2,
  RotateCcw,
  Search,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import type { GateScannerScreen } from "./use-gate-scanner-screen";

/** Bieu mau tra cuu thu cong khi khach gap su co dien thoai tai cong. */
export function GateLookupPanel({ vm }: { vm: GateScannerScreen }) {
  const {
    manualTicketCode,
    setManualTicketCode,
    manualContact,
    setManualContact,
    manualReason,
    setManualReason,
    manualError,
    isSubmitting,
    handleSubmitManualLookup,
    feedback,
    clearFeedback,
  } = vm;

  const bannerStyles = feedback
    ? feedback.verdict === "VALID"
      ? "border border-success-border bg-success-soft text-success"
      : feedback.verdict === "DUPLICATE" || feedback.verdict === "EXPIRED"
        ? "bg-warning-soft text-warning"
        : "bg-destructive/10 text-destructive"
    : "";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tra cứu và xác nhận thủ công</CardTitle>
        <CardDescription>
          Dùng khi điện thoại khách hết pin, vỡ màn hình hoặc không tải được mã
          QR.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmitManualLookup();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label
                htmlFor="manual-ticket-code"
                className="block text-[13px] font-semibold text-foreground"
              >
                Mã vé tĩnh
              </label>
              <Input
                id="manual-ticket-code"
                type="text"
                value={manualTicketCode}
                onChange={(e) => setManualTicketCode(e.target.value)}
                placeholder="Ví dụ: TH-88412-01"
                className="font-mono"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="manual-contact"
                className="block text-[13px] font-semibold text-foreground"
              >
                4 ký tự cuối SĐT hoặc email đầy đủ
              </label>
              <Input
                id="manual-contact"
                type="text"
                value={manualContact}
                onChange={(e) => setManualContact(e.target.value)}
                placeholder="Ví dụ: 6868 hoặc buyer@email.com"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="manual-reason"
              className="block text-[13px] font-semibold text-foreground"
            >
              Lý do hỗ trợ tại cổng
            </label>
            <Input
              id="manual-reason"
              type="text"
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
              placeholder="Ghi ngắn gọn tình huống cần hỗ trợ..."
            />
          </div>

          {manualError && (
            <p
              role="alert"
              className="text-[13px] font-semibold text-destructive"
            >
              {manualError}
            </p>
          )}

          <Button type="submit" size="lg" disabled={isSubmitting}>
            <Search aria-hidden="true" className="size-4" />
            {isSubmitting ? "Đang tra cứu..." : "Xác minh và cho qua cổng"}
          </Button>
        </form>

        {feedback && (
          <div
            role="status"
            aria-live="assertive"
            className={`flex items-start justify-between gap-4 rounded-2xl p-5 ${bannerStyles}`}
          >
            <div className="flex items-start gap-3">
              {feedback.verdict === "VALID" ? (
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 size-6 shrink-0"
                />
              ) : feedback.verdict === "DUPLICATE" ||
                feedback.verdict === "EXPIRED" ? (
                <ShieldAlert
                  aria-hidden="true"
                  className="mt-0.5 size-6 shrink-0"
                />
              ) : (
                <XCircle
                  aria-hidden="true"
                  className="mt-0.5 size-6 shrink-0"
                />
              )}
              <div className="space-y-1">
                <p className="text-[17px] font-semibold">{feedback.headline}</p>
                <p className="text-[15px]">{feedback.detail}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearFeedback}
              aria-label="Xóa thông báo"
              className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-background/40"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

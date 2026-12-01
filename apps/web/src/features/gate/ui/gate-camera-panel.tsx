"use client";

import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  QrCode,
  RotateCcw,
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

/** Khung quet camera QR, o nhap ma nhanh va bang phan hoi trang thai ve. */
export function GateCameraPanel({ vm }: { vm: GateScannerScreen }) {
  const {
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <CardTitle>Quét mã QR động</CardTitle>
            <CardDescription>
              Dùng camera sau hoặc đầu đọc mã vạch cầm tay để kiểm tra vé.
            </CardDescription>
          </div>
          {cameraActive ? (
            <Button type="button" variant="secondary" onClick={stopCamera}>
              <CameraOff aria-hidden="true" className="size-4" />
              Tắt camera
            </Button>
          ) : (
            <Button type="button" onClick={() => void startCamera()}>
              <Camera aria-hidden="true" className="size-4" />
              Bật camera quét
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl bg-surface-dark">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`size-full object-cover ${cameraActive ? "block" : "hidden"}`}
          />
          {!cameraActive && (
            <div className="max-w-sm space-y-2 p-6 text-center text-primary-foreground">
              <QrCode
                aria-hidden="true"
                className="mx-auto size-10 opacity-80"
              />
              <p className="text-[15px] font-semibold">Camera đang tắt</p>
              <p className="text-[13px] opacity-80">
                Bấm &ldquo;Bật camera quét&rdquo; hoặc nhập trực tiếp chuỗi mã
                QR vào ô bên dưới.
              </p>
            </div>
          )}
        </div>

        {cameraNotice && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-2xl bg-warning-soft p-4 text-[13px] text-warning"
          >
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <p>{cameraNotice}</p>
          </div>
        )}

        {cameraError && (
          <div
            role="alert"
            className="rounded-2xl bg-destructive/10 p-4 text-[13px] font-semibold text-destructive"
          >
            {cameraError}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmitQr(qrInput);
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <Input
            type="text"
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            placeholder="Dán chuỗi mã QR hoặc quét bằng đầu đọc cầm tay..."
            aria-label="Chuỗi mã QR"
            className="flex-1 font-mono"
          />
          <Button
            type="submit"
            size="lg"
            variant={cameraActive ? "default" : "secondary"}
            disabled={isSubmitting || !qrInput.trim()}
          >
            {isSubmitting ? "Đang kiểm tra..." : "Kiểm tra mã"}
          </Button>
        </form>

        {feedback && (
          <div
            role="status"
            aria-live="assertive"
            className={`space-y-4 rounded-2xl p-6 ${bannerStyles}`}
          >
            <div className="flex items-start justify-between gap-4">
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
                  <p className="text-[17px] font-semibold">
                    {feedback.headline}
                  </p>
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

            {(feedback.ticketCode ||
              feedback.buyerName ||
              feedback.zoneName ||
              feedback.seatLabel) && (
              <div className="grid grid-cols-2 gap-3 border-t border-current/15 pt-4 text-[13px] sm:grid-cols-4">
                {feedback.ticketCode && (
                  <div>
                    <span className="block opacity-80">Mã vé</span>
                    <span className="font-mono font-semibold">
                      {feedback.ticketCode}
                    </span>
                  </div>
                )}
                {feedback.buyerName && (
                  <div>
                    <span className="block opacity-80">Khách hàng</span>
                    <span className="font-semibold">{feedback.buyerName}</span>
                  </div>
                )}
                {(feedback.zoneName || feedback.seatLabel) && (
                  <div>
                    <span className="block opacity-80">Khu vực / Chỗ ngồi</span>
                    <span className="font-semibold">
                      {feedback.seatLabel || feedback.zoneName}
                    </span>
                  </div>
                )}
                {typeof feedback.latencyMs === "number" && (
                  <div className="inline-flex items-center gap-1 self-end">
                    <Clock aria-hidden="true" className="size-4" />
                    <span>{feedback.latencyMs} ms</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

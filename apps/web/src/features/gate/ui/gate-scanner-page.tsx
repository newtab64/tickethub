"use client";

import { Keyboard, QrCode, RefreshCw } from "lucide-react";
import { Button } from "@/shared/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/card";
import { CustomSelect } from "@/shared/ui/custom-select";
import { Input } from "@/shared/ui/input";
import { useGateScannerScreen } from "./use-gate-scanner-screen";
import { GateCameraPanel } from "./gate-camera-panel";
import { GateLookupPanel } from "./gate-lookup-panel";
import { GateHistoryList } from "./gate-history-list";

/** Man hinh soat ve tai cong cho nhan vien (quet QR dong va tra cuu thu cong). */
export function GateScannerPage() {
  const vm = useGateScannerScreen();
  const eventOptions = vm.events.map((ev) => ({
    value: ev.id,
    label: ev.title,
  }));

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-foreground">
          Soát vé tại cổng
        </h1>
        <p className="text-[15px] text-muted-foreground">
          Chọn đúng sự kiện đang trực rồi quét mã QR động hoặc tra cứu dự phòng
          khi điện thoại khách gặp sự cố.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Thông tin ca trực</CardTitle>
          <CardDescription>
            Nhân viên đã được phân công cổng có thể để trống ô mã cổng để hệ
            thống tự động nhận diện.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label
                htmlFor="gate-event-select"
                className="block text-[13px] font-semibold text-foreground"
              >
                Sự kiện đang trực
              </label>
              {vm.eventsError ? (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-destructive/10 px-4 py-3 text-[13px] text-destructive">
                  <span>Không tải được danh sách sự kiện.</span>
                  <Button
                    type="button"
                    variant="surface"
                    onClick={vm.reloadEvents}
                  >
                    <RefreshCw aria-hidden="true" className="size-4" />
                    Thử lại
                  </Button>
                </div>
              ) : (
                <CustomSelect
                  id="gate-event-select"
                  value={vm.selectedEventId}
                  onChange={vm.setSelectedEventId}
                  options={eventOptions}
                  disabled={vm.eventsLoading || eventOptions.length === 0}
                  placeholder={
                    vm.eventsLoading
                      ? "Đang tải sự kiện..."
                      : "Chưa có sự kiện đang mở"
                  }
                  ariaLabel="Sự kiện đang trực"
                  className="w-full"
                />
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="gate-id-input"
                className="block text-[13px] font-semibold text-foreground"
              >
                Mã cổng (tùy chọn)
              </label>
              <Input
                id="gate-id-input"
                type="text"
                value={vm.gateIdInput}
                onChange={(e) => vm.setGateIdInput(e.target.value)}
                placeholder="Để trống nếu đã phân công cổng"
                className="font-mono"
              />
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Chế độ soát vé"
            className="inline-flex rounded-full bg-field p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={vm.mode === "QR"}
              onClick={() => vm.setMode("QR")}
              className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-colors motion-reduce:transition-none ${
                vm.mode === "QR"
                  ? "bg-background text-foreground shadow-sheet"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <QrCode aria-hidden="true" className="size-4" />
              Quét mã QR
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={vm.mode === "MANUAL"}
              onClick={() => vm.setMode("MANUAL")}
              className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-colors motion-reduce:transition-none ${
                vm.mode === "MANUAL"
                  ? "bg-background text-foreground shadow-sheet"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Keyboard aria-hidden="true" className="size-4" />
              Tra cứu thủ công
            </button>
          </div>
        </CardContent>
      </Card>

      {vm.mode === "QR" ? (
        <GateCameraPanel vm={vm} />
      ) : (
        <GateLookupPanel vm={vm} />
      )}

      <GateHistoryList vm={vm} />
    </div>
  );
}

"use client";

import { Badge } from "@/shared/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import type { GateScannerScreen } from "./use-gate-scanner-screen";

/** Nhat ky cac luot quet gan nhat tai cong truc. */
export function GateHistoryList({ vm }: { vm: GateScannerScreen }) {
  const { history, validCount, rejectedCount } = vm;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Lịch sử soát vé gần đây</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="success">Hợp lệ: {validCount}</Badge>
            <Badge variant="destructive">Từ chối: {rejectedCount}</Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {history.length === 0 ? (
          <p className="py-4 text-center text-[15px] text-muted-foreground">
            Chưa có lượt soát vé nào trong ca trực này.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 py-4"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-[15px] font-semibold text-foreground">
                    {item.ticketCode || "Mã quét không xác định"}
                    {item.buyerName ? ` - ${item.buyerName}` : ""}
                  </p>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {item.scannedAt} -{" "}
                    {item.mode === "QR" ? "Quét QR" : "Tra cứu thủ công"} -{" "}
                    {item.detail}
                  </p>
                </div>
                <Badge
                  variant={
                    item.verdict === "VALID"
                      ? "success"
                      : item.verdict === "DUPLICATE" ||
                          item.verdict === "EXPIRED"
                        ? "warning"
                        : "destructive"
                  }
                >
                  {item.verdict === "VALID"
                    ? "Hợp lệ"
                    : item.verdict === "DUPLICATE"
                      ? "Quét trùng"
                      : item.verdict === "EXPIRED"
                        ? "Hết hạn"
                        : "Từ chối"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

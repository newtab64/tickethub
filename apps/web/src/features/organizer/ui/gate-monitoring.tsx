"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/features/identity";
import { Button } from "@/shared/ui/button";
import { formatNumberVi } from "@/shared/lib/format-vi";
import { organizerOperationsApi as api } from "../api/organizer-operations-api";
import { scanRejection } from "../domain/operations";
import {
  Metric,
  OperationsDetails,
  panelClass,
  sectionTitleClass,
  QueryMessage,
  time,
  Pagination,
} from "./operations-shared";
export function GateMonitoring({ eventId }: { eventId: string }) {
  const { user } = useSession();
  const [live, setLive] = useState(true);
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["organizer", user?.id, eventId, "gate-monitor"],
    queryFn: ({ signal }) => api.monitor(eventId, signal),
    retry: false,
    refetchInterval: (q) =>
      live
        ? Math.max(5000, q.state.data?.suggestedPollIntervalMs || 5000)
        : false,
    refetchIntervalInBackground: false,
  });
  const history = useQuery({
    queryKey: ["organizer", user?.id, eventId, "checkins", page],
    queryFn: ({ signal }) => api.checkins(eventId, page, signal),
    retry: false,
    refetchInterval: live && page === 1 ? 5000 : false,
    refetchIntervalInBackground: false,
  });
  const data = query.data;
  const gateName = (id: string | null) =>
    data?.gates.find((g) => g.gateId === id)?.gateName ||
    (id ? `Cổng ${id.slice(0, 8)}` : "Chưa xác định cổng");
  return (
    <div className="space-y-4">
      <section
        className={`${panelClass} space-y-4`}
        aria-label="Tổng quan vào cổng"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className={sectionTitleClass}>Theo dõi vào cổng</h2>
            <p role="status" className="text-[15px] text-muted-foreground mt-2">
              {query.error || history.error
                ? "Mất kết nối cập nhật. Dữ liệu bên dưới có thể đã cũ."
                : live
                  ? "Tự động cập nhật"
                  : "Đã tạm dừng cập nhật"}
            </p>
            {data && (
              <p className="text-[13px] text-muted-foreground mt-2">
                Lần cập nhật dữ liệu trực tiếp: {time(data.generatedAt)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="link"
              aria-pressed={live}
              onClick={() => setLive(!live)}
            >
              {live ? "Tạm dừng" : "Tiếp tục"}
            </Button>
            <Button
              variant="outline"
              disabled={query.isFetching || history.isFetching}
              onClick={() => {
                void query.refetch();
                void history.refetch();
              }}
            >
              Làm mới
            </Button>
          </div>
        </div>
        <QueryMessage
          loading={query.isPending}
          error={data ? null : query.error}
          retry={() => void query.refetch()}
        />
        {data && (
          <>
            <dl className="grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-4">
              <Metric
                label="Vé đã vào cổng"
                value={formatNumberVi(data.summary.checkedInTickets)}
                note={`${data.summary.checkinPercentage.toFixed(2)}% / ${formatNumberVi(data.summary.validTickets)} vé còn hiệu lực`}
              />
              <Metric
                label="Vé chưa vào cổng"
                value={formatNumberVi(data.summary.remainingTickets)}
              />
              <Metric
                label="Lượt quét thành công"
                value={formatNumberVi(data.summary.successfulAttempts)}
              />
              <Metric
                label="Lượt quét bị từ chối"
                value={formatNumberVi(data.summary.rejectedAttempts)}
              />
            </dl>
          </>
        )}
      </section>
      {data && (
        <OperationsDetails title="Chi tiết theo cổng">
          <div className="divide-y divide-border">
            {data.gates.map((gate, i) => (
              <div
                key={gate.gateId || `unknown-${i}`}
                className="grid gap-2 py-4 sm:grid-cols-2"
              >
                <h3 className="font-semibold">
                  {gate.gateName || "Chưa xác định cổng"}
                </h3>
                <p className="text-[28px] font-semibold tabular-nums">
                  {formatNumberVi(gate.checkedInTickets)}{" "}
                  <span className="text-[13px] font-normal">vé đã vào</span>
                </p>
                <p className="text-[13px] text-muted-foreground">
                  {gate.activeAssignedStaff} nhân viên hoạt động được phân công
                </p>
                <p className="text-[13px]">
                  {gate.successfulAttempts} lượt thành công ·{" "}
                  {gate.rejectedAttempts} lượt bị từ chối
                </p>
                {gate.lastScanAt && (
                  <p className="text-[13px] text-muted-foreground">
                    Lượt gần nhất: {time(gate.lastScanAt)}
                  </p>
                )}
              </div>
            ))}
          </div>
          {!data.gates.length && (
            <p className="py-4 text-[13px] text-muted-foreground">
              Chưa có cổng vào cho sự kiện này.
            </p>
          )}
          <div className="overflow-x-auto border-t border-border pt-4">
            <h2 className={`${sectionTitleClass} mb-4`}>
              Lưu lượng 24 giờ gần nhất
            </h2>
            <table className="w-full text-[15px] text-left">
              <thead>
                <tr>
                  <th scope="col" className="pb-4">
                    Giờ Việt Nam
                  </th>
                  <th scope="col">Thành công</th>
                  <th scope="col">Bị từ chối</th>
                </tr>
              </thead>
              <tbody>
                {data.timelineLast24Hours.map((row) => (
                  <tr key={row.hour} className="border-t">
                    <td className="py-4">{time(row.hour)}</td>
                    <td>{row.successfulAttempts}</td>
                    <td>{row.rejectedAttempts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.timelineLast24Hours.length && (
              <p className="text-[15px] text-muted-foreground py-4">
                Chưa có lượt quét trong 24 giờ gần nhất.
              </p>
            )}
          </div>
        </OperationsDetails>
      )}
      <QueryMessage
        loading={history.isPending}
        error={history.error}
        retry={() => void history.refetch()}
      />
      {history.data && (
        <div className={`${panelClass} overflow-x-auto`}>
          <table className="w-full text-left text-[15px]">
            <caption className={`${sectionTitleClass} mb-4 text-left`}>
              Lịch sử quét cổng
            </caption>
            <thead className="border-b text-[13px] text-muted-foreground">
              <tr>
                {[
                  "Thời gian",
                  "Cổng",
                  "Nhân viên",
                  "Phương thức",
                  "Kết quả",
                ].map((name) => (
                  <th key={name} scope="col" className="py-4 pr-4">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.data.data.map((scan) => (
                <tr key={scan.id} className="border-b last:border-0">
                  <td className="py-4 pr-4 whitespace-nowrap">
                    {time(scan.checkedInAt)}
                  </td>
                  <td className="pr-4">{gateName(scan.gateId)}</td>
                  <td className="pr-4">{scan.staffName || "Không rõ"}</td>
                  <td className="pr-4">
                    {scan.method === "MANUAL" ? "Thủ công" : "Quét mã QR"}
                  </td>
                  <td>
                    <span
                      className={
                        scan.outcome === "SUCCESS"
                          ? "text-primary"
                          : "text-destructive"
                      }
                    >
                      {scan.outcome === "SUCCESS" ? "Thành công" : "Bị từ chối"}
                    </span>
                    {scan.errorCode && (
                      <p className="text-[13px]">
                        {scanRejection(scan.errorCode)}
                      </p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!history.data.data.length && (
            <p className="py-6 text-[15px] text-muted-foreground">
              Chưa ghi nhận lượt quét.
            </p>
          )}
          <Pagination
            meta={history.data.meta}
            busy={history.isFetching}
            onPage={setPage}
          />
        </div>
      )}
    </div>
  );
}

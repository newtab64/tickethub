"use client";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/features/identity";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { CustomSelect } from "@/shared/ui/custom-select";
import { DatePicker } from "@/shared/ui/date-picker";
import { formatNumberVi, formatVndCurrency } from "@/shared/lib/format-vi";
import { organizerOperationsApi as api } from "../api/organizer-operations-api";
import {
  initialPeriod,
  validatePeriod,
  salesGroups,
} from "../domain/operations";
import {
  Field,
  Metric,
  OperationsDetails,
  panelClass,
  sectionTitleClass,
  QueryMessage,
  PickerField,
  day,
  time,
} from "./operations-shared";
import { ReportExports } from "./report-exports";
export function RevenueDashboard({ eventId }: { eventId: string }) {
  const { user } = useSession();
  const [period, setPeriod] = useState(initialPeriod);
  const [draft, setDraft] = useState(period);
  const [error, setError] = useState("");
  const report = useQuery({
    queryKey: ["organizer", user?.id, eventId, "report", period],
    queryFn: ({ signal }) => api.report(eventId, period, signal),
    retry: false,
  });
  const types = useQuery({
    queryKey: ["organizer", user?.id, eventId, "ticket-types"],
    queryFn: ({ signal }) => api.ticketTypes(eventId, signal),
    retry: false,
  });
  function apply(e: FormEvent) {
    e.preventDefault();
    const issue = validatePeriod(draft);
    setError(issue || "");
    if (!issue)
      setPeriod({
        ...draft,
        voucherCode: draft.voucherCode?.trim().toUpperCase(),
      });
  }
  const data = report.data;
  const summary = data?.summary;
  const groups = salesGroups(data?.sales || []);
  const maxRevenue = Math.max(1, ...groups.daily.map((day) => day.revenue));
  return (
    <div className="space-y-4">
      <OperationsDetails title="Bộ lọc báo cáo">
        <form onSubmit={apply} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <PickerField label="Từ ngày">
              <DatePicker
                ariaLabel="Từ ngày"
                value={draft.from}
                onChange={(from) => setDraft({ ...draft, from })}
              />
            </PickerField>
            <PickerField label="Đến ngày">
              <DatePicker
                ariaLabel="Đến ngày"
                value={draft.to}
                minDate={draft.from}
                onChange={(to) => setDraft({ ...draft, to })}
              />
            </PickerField>
            <PickerField label="Hạng vé">
              <CustomSelect
                ariaLabel="Hạng vé"
                disabled={!types.data}
                value={draft.ticketTypeId || ""}
                onChange={(ticketTypeId) =>
                  setDraft({ ...draft, ticketTypeId })
                }
                options={[
                  { value: "", label: "Tất cả hạng vé" },
                  ...(types.data ?? []).map(({ id, name }) => ({
                    value: id,
                    label: name,
                  })),
                ]}
                className="w-full"
              />
            </PickerField>
            <Field label="Mã voucher">
              <Input
                maxLength={50}
                value={draft.voucherCode || ""}
                onChange={(e) =>
                  setDraft({ ...draft, voucherCode: e.target.value })
                }
                placeholder="Tất cả voucher"
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="outline">
              Áp dụng
            </Button>
            <Button
              type="button"
              variant="link"
              disabled={report.isFetching}
              onClick={() => void report.refetch()}
            >
              Làm mới
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-[15px] text-destructive">
              {error}
            </p>
          )}
          {types.error && (
            <p className="text-[13px] text-destructive">
              Chưa tải được danh sách hạng vé.{" "}
              <Button
                type="button"
                variant="link"
                className="px-2"
                onClick={() => void types.refetch()}
              >
                Thử lại
              </Button>
            </p>
          )}
        </form>
      </OperationsDetails>
      <p className="text-[13px] text-muted-foreground">
        Kỳ báo cáo: {day(period.from)} đến {day(period.to)}
        {period.ticketTypeId
          ? ` · Hạng vé: ${types.data?.find((type) => type.id === period.ticketTypeId)?.name || "Đã chọn"}`
          : ""}
        {period.voucherCode ? ` · Voucher: ${period.voucherCode}` : ""}
      </p>
      <QueryMessage
        loading={report.isPending}
        error={report.error}
        retry={() => void report.refetch()}
      />
      {data && !summary && (
        <p className={panelClass}>
          Chưa có dữ liệu tổng hợp cho sự kiện. Vui lòng chờ tiến trình báo cáo
          cập nhật.
        </p>
      )}
      {summary && (
        <>
          <section
            className={`${panelClass} space-y-6`}
            aria-label="Tổng quan doanh thu"
          >
            <p className="text-[13px] text-muted-foreground">
              Số liệu cập nhật lúc {time(summary.refreshed_at)}
            </p>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Metric
                label="Tiền thu sau hoàn"
                value={formatVndCurrency(summary.net_revenue)}
              />
              <Metric
                label="Tiền thực thu"
                value={formatVndCurrency(summary.paid_revenue)}
              />
              <Metric
                label="Tiền đã hoàn"
                value={formatVndCurrency(summary.total_refunded_amount)}
              />
            </dl>
            <div className="space-y-4 border-t border-border pt-4">
              <h2 className={sectionTitleClass}>Tiền thực thu theo ngày</h2>
              {!groups.daily.length ? (
                <p className="text-[15px] text-muted-foreground">
                  Chưa có khoản thu trong khoảng thời gian này.
                </p>
              ) : (
                <div className="space-y-4">
                  {groups.daily.map((sale) => (
                    <div
                      key={sale.date}
                      className="grid grid-cols-[6rem_1fr] sm:grid-cols-[6rem_1fr_9rem] items-center gap-x-4 gap-y-2 text-[13px]"
                    >
                      <span>{day(sale.date)}</span>
                      <div
                        className="h-2 overflow-hidden rounded-full bg-fill"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{
                            width: `${(Math.max(0, sale.revenue) / maxRevenue) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="col-start-2 sm:col-start-auto tabular-nums sm:text-right">
                        {formatVndCurrency(sale.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
          <OperationsDetails title="Chi tiết doanh thu">
            <dl className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Metric
                label="Vé còn hiệu lực"
                value={formatNumberVi(summary.total_sold_tickets)}
                note="Vé đã bán và chưa hủy"
              />
              <Metric
                label="Tỷ lệ vào cổng"
                value={`${summary.checkin_percentage.toFixed(2)}%`}
                note={`${formatNumberVi(summary.total_checked_in_tickets)} vé đã vào cổng trong nhóm vé bán của kỳ`}
              />
              <Metric
                label="Tỷ lệ hủy vé"
                value={
                  data?.analytics
                    ? `${data.analytics.cancellationPercentage.toFixed(2)}%`
                    : "Chưa có dữ liệu"
                }
                note={`${formatNumberVi(summary.total_cancelled_tickets)} vé đã hủy trong nhóm vé của kỳ`}
              />
            </dl>
            <div className="overflow-x-auto border-t border-border pt-4">
              <table className="w-full text-[15px] text-left">
                <caption className={`${sectionTitleClass} mb-4 text-left`}>
                  Vé bán theo hạng
                </caption>
                <thead className="border-b text-[13px] text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-4">
                      Hạng vé
                    </th>
                    <th scope="col" className="text-right py-4">
                      Vé còn hiệu lực
                    </th>
                    <th scope="col" className="text-right py-4">
                      Tiền thực thu
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {groups.ticketTypes.map((item) => (
                    <tr key={item.id} className="border-b last:border-0">
                      <td className="py-4 pr-4">{item.name}</td>
                      <td className="py-4 text-right tabular-nums">
                        {formatNumberVi(item.sold)}
                      </td>
                      <td className="py-4 text-right tabular-nums">
                        {formatVndCurrency(item.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!groups.ticketTypes.length && (
                <p className="text-[15px] text-muted-foreground py-6">
                  Chưa có doanh số theo hạng vé trong kỳ.
                </p>
              )}
            </div>
          </OperationsDetails>
        </>
      )}
      <ReportExports
        eventId={eventId}
        period={period}
        ticketTypes={types.data || []}
      />
    </div>
  );
}

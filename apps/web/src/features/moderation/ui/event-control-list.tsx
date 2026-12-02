"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { EventControlQuerySchema } from "@tickethub/shared";
import { Button } from "@/shared/ui/button";
import { CustomSelect } from "@/shared/ui/custom-select";
import { Input } from "@/shared/ui/input";
import { PageNavigation } from "@/shared/ui/page-navigation";
import { formatDateTimeVi } from "@/shared/lib/format-vi";
import { AdminEventPoster } from "./admin-event-poster";
import { EventControlStatus } from "./event-control-status";
import { getEventControls } from "../api/event-control-api";

const statusOptions = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "PUBLISHED", label: "Đã công bố" },
  { value: "SUSPENDED", label: "Đang đình chỉ" },
];

export function EventControlList() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [eventId, setEventId] = useState("");
  const [invalidId, setInvalidId] = useState(false);
  const router = useRouter();
  const events = useQuery({
    queryKey: ["adminEventControls", status, page],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ page: String(page) });
      if (status) params.set("status", status);
      return getEventControls(params, signal);
    },
    retry: false,
  });

  return (
    <section className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="text-[28px] font-semibold tracking-tight">
        Điều khiển sự kiện
      </h1>
      <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-border bg-background p-4">
        <div className="grid w-full min-w-0 gap-2 text-[13px] font-semibold sm:w-48">
          <label htmlFor="admin-event-status">Trạng thái</label>
          <CustomSelect
            id="admin-event-status"
            value={status}
            onChange={(next) => {
              setStatus(next);
              setPage(1);
            }}
            options={statusOptions}
            className="w-full"
          />
        </div>
        <form
          className="flex w-full min-w-0 flex-wrap items-end gap-2 sm:w-auto sm:flex-1"
          onSubmit={(event) => {
            event.preventDefault();
            const result = EventControlQuerySchema.safeParse({
              eventId: eventId.trim(),
            });
            if (!result.success) {
              setInvalidId(true);
              return;
            }
            router.push(`/admin/events/${result.data.eventId}/control`);
          }}
        >
          <label className="grid w-full min-w-0 gap-2 text-[13px] font-semibold sm:w-auto sm:flex-1">
            Mã sự kiện (UUID)
            <Input
              placeholder="Dán mã sự kiện"
              value={eventId}
              required
              aria-invalid={invalidId}
              onChange={(event) => {
                setEventId(event.target.value);
                setInvalidId(false);
              }}
            />
          </label>
          <Button className="w-full sm:w-auto">
            <Search aria-hidden="true" />
            Mở sự kiện
          </Button>
        </form>
      </div>
      {invalidId && (
        <p role="alert" className="text-[15px] text-destructive">
          Mã sự kiện không hợp lệ.
        </p>
      )}
      {events.isPending && <p role="status">Đang tải sự kiện...</p>}
      {events.isError && (
        <p role="alert" className="text-destructive">
          {events.error.message}
        </p>
      )}
      {events.data && (
        <>
          {events.data.items.length > 0 ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-background">
              <table className="w-full table-fixed text-[13px]">
                <thead className="bg-muted text-muted-foreground">
                  <tr className="text-left [&>th]:h-11 [&>th]:px-4 [&>th]:font-semibold">
                    <th>Sự kiện</th>
                    <th className="hidden w-44 sm:table-cell">Kết thúc</th>
                    <th className="w-28 sm:w-36">Trạng thái</th>
                    <th className="hidden w-24 text-right sm:table-cell">
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {events.data.items.map((event) => (
                    <tr
                      key={event.id}
                      className="border-b border-border bg-background transition-colors last:border-b-0 hover:bg-muted [&>td]:px-4 [&>td]:py-2 motion-reduce:transition-none"
                    >
                      <td className="max-w-0">
                        <Link
                          href={`/admin/events/${event.id}/control`}
                          prefetch={false}
                          className="group flex min-h-11 items-center gap-2 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <span className="relative hidden aspect-video w-16 shrink-0 overflow-hidden rounded-lg bg-muted sm:block">
                            <AdminEventPoster event={event} sizes="64px" />
                          </span>
                          <span className="min-w-0">
                            <span className="block break-words font-semibold text-foreground group-hover:text-primary">
                              {event.title}
                            </span>
                            <span className="block truncate text-muted-foreground sm:hidden">
                              Kết thúc {formatDateTimeVi(event.endTime)}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="hidden tabular-nums text-muted-foreground sm:table-cell">
                        {formatDateTimeVi(event.endTime)}
                      </td>
                      <td>
                        <EventControlStatus status={event.status} />
                      </td>
                      <td className="hidden text-right sm:table-cell">
                        <Link
                          href={`/admin/events/${event.id}/control`}
                          prefetch={false}
                          className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          Mở
                          <ArrowRight aria-hidden="true" className="size-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-2xl border border-border bg-background p-8 text-center text-muted-foreground">
              Không có sự kiện phù hợp.
            </p>
          )}
          {(page > 1 || events.data.hasMore) && (
            <PageNavigation
              page={page}
              hasMore={events.data.hasMore}
              onChange={setPage}
            />
          )}
        </>
      )}
    </section>
  );
}

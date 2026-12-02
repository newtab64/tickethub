"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { AdminEventPoster } from "./admin-event-poster";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardCheck, Search, X } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import {
  getAdminOrganizers,
  getAdminPendingEvents,
  reviewAdminEvent,
  reviewOrganizerProfile,
} from "../api/moderation-api";
import { formatDateTimeVi } from "@/shared/lib/format-vi";
import type {
  AdminPendingEvent,
  AdminPendingOrganizer,
  ReviewDecision,
} from "../domain/moderation.types";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/shared/ui/dialog";

// Ham an thong tin ca nhan (Decree 13/2023/ND-CP)
function maskIdentifier(val?: string): string {
  if (!val) return "";
  if (val.length <= 4) return val;
  return "*".repeat(val.length - 4) + val.slice(-4);
}

function maskEmail(email?: string): string {
  if (!email || !email.includes("@")) return email || "";
  const [local, domain] = email.split("@");
  if (local.length <= 2) return `*@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

const BADGE_BASE =
  "inline-flex items-center rounded-full px-3 py-1 text-[13px] font-semibold";
const BADGE_PENDING = "bg-warning-soft text-warning";

type QueueRow = {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  statusLabel: string;
  badgeClass: string;
  pending: boolean;
  event?: AdminPendingEvent;
  searchText: string;
};

export function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="p-4 text-[13px] text-muted-foreground">Đang tải...</div>
      }
    >
      <Workspace />
    </Suspense>
  );
}

function Workspace() {
  const view =
    useSearchParams().get("view") === "events" ? "events" : "organizers";
  return (
    <section className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="text-[28px] font-semibold tracking-tight">Kiểm duyệt</h1>
      <nav
        aria-label="Hàng đợi kiểm duyệt"
        className="flex flex-wrap gap-x-6 border-b border-checkout-border"
      >
        <Link
          href="/admin/moderation"
          aria-current={view === "organizers" ? "page" : undefined}
          className="inline-flex min-h-11 items-center border-b-2 border-transparent text-[15px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary motion-reduce:transition-none"
        >
          Hồ sơ ban tổ chức
        </Link>
        <Link
          href="/admin/moderation?view=events"
          aria-current={view === "events" ? "page" : undefined}
          className="inline-flex min-h-11 items-center border-b-2 border-transparent text-[15px] text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-primary motion-reduce:transition-none"
        >
          Sự kiện chờ duyệt
        </Link>
      </nav>
      <QueueView key={view} kind={view} />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Queue (organizer profiles / pending events) with detail side panel   */
/* ------------------------------------------------------------------ */

function QueueView({ kind }: { kind: "organizers" | "events" }) {
  const queryClient = useQueryClient();
  const isOrg = kind === "organizers";

  const {
    data: organizers,
    isLoading: loadingOrgs,
    error: organizerError,
  } = useQuery({
    queryKey: ["adminOrganizers"],
    queryFn: getAdminOrganizers,
    enabled: isOrg,
  });
  const {
    data: events,
    isLoading: loadingEvents,
    error: eventError,
  } = useQuery({
    queryKey: ["adminPendingEvents"],
    queryFn: getAdminPendingEvents,
    enabled: !isOrg,
  });
  const loading = isOrg ? loadingOrgs : loadingEvents;
  const error = isOrg ? organizerError : eventError;

  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectFor, setRejectFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{
    kind: "APPROVE" | "REJECT";
    reason?: string;
  } | null>(null);
  const [lastIndex, setLastIndex] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const mutation = useMutation({
    mutationFn: async (d: ReviewDecision) => {
      if (isOrg) await reviewOrganizerProfile(d);
      else await reviewAdminEvent(d);
    },
    onSuccess: async (_, decision) => {
      setRejectFor(null);
      setConfirm(null);
      const updates = [
        queryClient.invalidateQueries({
          queryKey: isOrg ? ["adminOrganizers"] : ["adminPendingEvents"],
        }),
      ];
      if (!isOrg) {
        updates.push(
          queryClient.invalidateQueries({ queryKey: ["adminEventControls"] }),
          queryClient.invalidateQueries({
            queryKey: ["adminEventControl", decision.id],
          }),
          queryClient.invalidateQueries({
            queryKey: ["adminEventAudit", decision.id],
          }),
        );
      }
      await Promise.all(updates);
    },
  });

  const rows: QueueRow[] = useMemo(() => {
    if (isOrg) {
      return (organizers ?? []).map((org) => ({
        id: org.id,
        title: org.organizationName,
        subtitle: org.representativeName,
        meta: maskIdentifier(org.taxCode),
        statusLabel: "Chờ xác minh",
        badgeClass: BADGE_PENDING,
        pending: true,
        searchText:
          `${org.organizationName} ${org.representativeName} ${org.taxCode}`.toLowerCase(),
      }));
    }
    return (events ?? []).map((event) => ({
      id: event.id,
      title: event.title,
      event,
      subtitle: event.organizationName,
      meta: formatDateTimeVi(event.startTime),
      statusLabel: "Chờ duyệt",
      badgeClass: BADGE_PENDING,
      pending: true,
      searchText: `${event.title} ${event.organizationName}`.toLowerCase(),
    }));
  }, [isOrg, organizers, events]);

  const pendingCount = rows.filter((r) => r.pending).length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => row.searchText.includes(q));
  }, [rows, query]);

  // Giu vi tri chon: neu muc dang chon bien mat (da duyet), chon muc ke tiep
  const found = visible.findIndex((r) => r.id === selectedId);
  const selectedIndex =
    found >= 0 ? found : Math.min(lastIndex, visible.length - 1);
  const selected = visible[selectedIndex] ?? null;

  const rawOrg = isOrg ? organizers?.find((o) => o.id === selected?.id) : null;
  const rawEvent = !isOrg ? events?.find((e) => e.id === selected?.id) : null;

  const version = rawOrg?.version ?? rawEvent?.version;

  const approve = useCallback(() => {
    if (!selected?.pending || version === undefined || mutation.isPending)
      return;
    mutation.reset();
    setConfirm({ kind: "APPROVE" });
  }, [selected, mutation, version]);

  const submitConfirmed = () => {
    if (!selected || version === undefined || !confirm || mutation.isPending)
      return;
    mutation.mutate(
      confirm.kind === "APPROVE"
        ? { id: selected.id, decision: "APPROVE", version }
        : {
            id: selected.id,
            decision: "REJECT",
            reason: confirm.reason,
            version,
          },
    );
  };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (
        confirm ||
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      const move = (delta: number) => {
        if (visible.length === 0) return;
        const next = Math.max(
          0,
          Math.min(visible.length - 1, selectedIndex + delta),
        );
        setLastIndex(next);
        setSelectedId(visible[next].id);
        setRejectFor(null);
      };
      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        move(1);
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        move(-1);
      } else if (e.key === "a") {
        approve();
      } else if (e.key === "r" && selected?.pending) {
        e.preventDefault();
        setRejectFor(selected.id);
      } else if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, selectedIndex, selected, approve, confirm]);

  const mutationError =
    mutation.isError && mutation.variables?.id === selected?.id
      ? mutation.error.message || "Thao tác thất bại. Vui lòng thử lại."
      : null;

  return (
    <div className="space-y-4">
      <Toolbar
        title={isOrg ? "Hồ sơ Ban tổ chức" : "Sự kiện chờ duyệt"}
        count={`${pendingCount} chờ duyệt`}
        query={query}
        onQuery={setQuery}
        searchRef={searchRef}
        placeholder={
          isOrg ? "Tìm tên đơn vị, MST..." : "Tìm sự kiện, ban tổ chức..."
        }
      />
      {error && (
        <p role="alert" className="p-3 text-[15px] text-destructive">
          {error.message}
        </p>
      )}
      <div
        className={cn(
          "grid items-start gap-4",
          selected && "lg:grid-cols-[minmax(0,1fr)_minmax(20rem,23rem)]",
        )}
      >
        <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-background">
          <table className="w-full table-fixed text-[13px]">
            <thead className="bg-muted text-muted-foreground">
              <tr className="text-left [&>th]:h-11 [&>th]:px-4 [&>th]:font-semibold">
                <th>{isOrg ? "Đơn vị / Đại diện" : "Sự kiện / Ban tổ chức"}</th>
                <th className="hidden w-36 sm:table-cell">
                  {isOrg ? "MST / CCCD" : "Bắt đầu"}
                </th>
                <th className="w-28 sm:w-36">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const active = r.id === selected?.id;
                return (
                  <tr
                    key={r.id}
                    className={`border-b border-border last:border-b-0 [&>td]:px-4 [&>td]:py-2 ${
                      active ? "bg-accent" : "bg-background hover:bg-muted"
                    }`}
                  >
                    <td className="max-w-0">
                      <button
                        type="button"
                        aria-pressed={active}
                        className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-md py-1 text-left focus-visible:outline-2 focus-visible:outline-ring"
                        onClick={() => {
                          setSelectedId(r.id);
                          setLastIndex(visible.indexOf(r));
                          setRejectFor(null);
                        }}
                      >
                        {r.event && (
                          <span className="relative aspect-video hidden w-14 shrink-0 overflow-hidden rounded-lg bg-muted md:block">
                            <AdminEventPoster event={r.event} sizes="80px" />
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-foreground">
                            {r.title}
                          </span>
                          <span className="block truncate text-muted-foreground">
                            {r.subtitle}
                          </span>
                        </span>
                      </button>
                    </td>
                    <td className="hidden tabular-nums text-muted-foreground sm:table-cell">
                      {r.meta}
                    </td>
                    <td>
                      <span className={`${BADGE_BASE} ${r.badgeClass}`}>
                        {r.statusLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!loading && !error && visible.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
              <ClipboardCheck
                aria-hidden="true"
                className="size-6 text-muted-foreground"
              />
              <p className="text-[15px] font-semibold">
                {query
                  ? "Không có kết quả phù hợp"
                  : "Không có mục nào chờ duyệt"}
              </p>
              {query && (
                <Button
                  type="button"
                  variant="link"
                  onClick={() => setQuery("")}
                >
                  Xóa tìm kiếm
                </Button>
              )}
            </div>
          )}
          {loading && (
            <p
              role="status"
              className="px-4 py-12 text-center text-[15px] text-muted-foreground"
            >
              Đang tải...
            </p>
          )}
        </div>

        {selected && (
          <aside
            aria-label="Chi tiết kiểm duyệt"
            className="min-w-0 overflow-hidden rounded-2xl border border-border bg-background"
          >
            <DetailPanel
              key={selected.id}
              row={selected}
              org={rawOrg ?? null}
              event={rawEvent ?? null}
              rejecting={rejectFor === selected.id}
              busy={mutation.isPending}
              error={mutationError}
              onApprove={approve}
              onStartReject={() => setRejectFor(selected.id)}
              onCancelReject={() => setRejectFor(null)}
              onReject={(reason) => {
                mutation.reset();
                setConfirm({ kind: "REJECT", reason });
              }}
            />
          </aside>
        )}
      </div>

      {confirm && selected && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !mutation.isPending) setConfirm(null);
          }}
        >
          <DialogContent showCloseButton={false}>
            <DialogTitle>
              {confirm.kind === "APPROVE"
                ? isOrg
                  ? "Xác nhận phê duyệt hồ sơ"
                  : "Xác nhận duyệt mở bán"
                : "Xác nhận từ chối"}
            </DialogTitle>
            <DialogDescription className="break-words">
              {selected.title}.{" "}
              {confirm.kind === "APPROVE"
                ? isOrg
                  ? "Ban tổ chức sẽ được cấp quyền tạo sự kiện."
                  : "Sự kiện sẽ được công bố và mở bán ngay."
                : "Ban tổ chức sẽ nhận được lý do từ chối bên dưới."}
            </DialogDescription>
            {confirm.kind === "REJECT" && (
              <p className="whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-[15px]">
                {confirm.reason}
              </p>
            )}
            {mutationError && (
              <p role="alert" className="text-[15px] text-destructive">
                {mutationError}
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => setConfirm(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                autoFocus
                variant={confirm.kind === "REJECT" ? "destructive" : "default"}
                disabled={mutation.isPending}
                onClick={submitConfirmed}
              >
                {mutation.isPending
                  ? "Đang xử lý..."
                  : confirm.kind === "APPROVE"
                    ? "Xác nhận duyệt"
                    : "Xác nhận từ chối"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function DetailPanel({
  row,
  org,
  event,
  rejecting,
  busy,
  error,
  onApprove,
  onStartReject,
  onCancelReject,
  onReject,
}: {
  row: QueueRow;
  org: AdminPendingOrganizer | null;
  event: AdminPendingEvent | null;
  rejecting: boolean;
  busy: boolean;
  error: string | null;
  onApprove: () => void;
  onStartReject: () => void;
  onCancelReject: () => void;
  onReject: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const fields: [string, string][] = org
    ? [
        ["Đại diện pháp luật", org.representativeName],
        ["MST", maskIdentifier(org.taxCode)],
        ["Email", maskEmail(org.email)],
        ["Ngày gửi", formatDateTimeVi(org.createdAt)],
        ["Phiên bản", String(org.version)],
      ]
    : event
      ? [
          ["Ban tổ chức", event.organizationName],
          ["Bắt đầu", formatDateTimeVi(event.startTime)],
          ["Phiên bản", String(event.version)],
        ]
      : [];
  const licenseUrl = org?.businessLicenseUrl;
  const licenseLink =
    licenseUrl && /^https?:\/\//i.test(licenseUrl) ? licenseUrl : null;

  return (
    <div className="flex min-w-0 flex-col">
      {event && (
        <div className="relative aspect-video overflow-hidden bg-muted">
          <AdminEventPoster
            event={event}
            sizes="(min-width: 1024px) 384px, 100vw"
            labeled
          />
        </div>
      )}
      <div className="p-4 border-b border-border">
        <span className={`${BADGE_BASE} ${row.badgeClass}`}>
          {row.statusLabel}
        </span>
        <h2 className="mt-2 break-words text-[17px] font-semibold leading-snug">
          {row.title}
        </h2>
        {licenseLink && (
          <a
            href={licenseLink}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex min-h-11 items-center text-[13px] text-primary underline underline-offset-4"
          >
            Giấy phép kinh doanh
          </a>
        )}
      </div>

      <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-x-2 gap-y-2 p-4 text-[13px]">
        {fields.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-semibold break-words">{v}</dd>
          </div>
        ))}
      </dl>

      {row.pending && (
        <div className="space-y-2 border-t border-border bg-background p-4">
          {error && (
            <p role="alert" className="text-[13px] text-destructive">
              {error}
            </p>
          )}
          {rejecting ? (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!reason.trim()) {
                  setReasonError(true);
                  return;
                }
                onReject(reason.trim());
              }}
            >
              <Input
                autoFocus
                value={reason}
                aria-invalid={reasonError}
                onChange={(e) => {
                  setReason(e.target.value);
                  setReasonError(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") onCancelReject();
                }}
                placeholder="Lý do từ chối (bắt buộc, gửi cho BTC)"
              />
              {reasonError && (
                <p className="text-[13px] text-destructive">
                  Vui lòng nhập lý do từ chối.
                </p>
              )}
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="destructive"
                  className="flex-1"
                  disabled={busy}
                >
                  {busy ? "Đang xử lý..." : "Tiếp tục"}
                </Button>
                <Button type="button" variant="ghost" onClick={onCancelReject}>
                  Hủy
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                className="flex-1 px-4"
                disabled={busy}
                onClick={onApprove}
              >
                <Check /> {event ? "Duyệt mở bán" : "Phê duyệt"}
              </Button>
              <Button variant="outline" disabled={busy} onClick={onStartReject}>
                <X /> Từ chối
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Toolbar({
  title,
  count,
  query,
  onQuery,
  searchRef,
  placeholder,
}: {
  title: string;
  count: string;
  query: string;
  onQuery: (v: string) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
  placeholder: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-background p-4">
      <div className="space-y-1">
        <h2 className="text-[17px] font-semibold">{title}</h2>
        <p className="text-[13px] text-muted-foreground tabular-nums">
          {count}
        </p>
      </div>
      <div className="relative w-full sm:w-64">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={searchRef}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              onQuery("");
              e.currentTarget.blur();
            }
          }}
          placeholder={placeholder}
          aria-label="Tìm kiếm"
          className="pl-10"
        />
      </div>
    </div>
  );
}

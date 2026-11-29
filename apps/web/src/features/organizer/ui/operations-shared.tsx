"use client";

import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { operationsError } from "../api/organizer-operations-api";
import type { PageMeta } from "../domain/operations";

export function OperationsSelect({
  className,
  ...props
}: ComponentPropsWithoutRef<"select">) {
  return (
    <span className="relative block min-w-0">
      <select
        {...props}
        className={cn(
          "block h-12 w-full min-w-0 appearance-none truncate rounded-full bg-field ps-4 pe-14 text-[15px] text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 forced-colors:appearance-auto",
          className,
        )}
      />
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute end-6 top-1/2 size-4 -translate-y-1/2 text-muted-foreground forced-colors:hidden"
      />
    </span>
  );
}

export const panelClass =
  "min-w-0 rounded-3xl bg-background p-4 shadow-sm sm:p-6";
export const sectionTitleClass = "text-[17px] font-semibold tracking-tight";

export const vnd = (value: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
export const number = (value: number) =>
  new Intl.NumberFormat("vi-VN").format(value);
export const time = (value: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));

export function QueryMessage({
  loading,
  error,
  retry,
}: {
  loading: boolean;
  error: unknown;
  retry: () => void;
}) {
  if (loading)
    return (
      <p
        role="status"
        className={`${panelClass} text-[15px] text-muted-foreground`}
      >
        Đang tải dữ liệu...
      </p>
    );
  if (!error) return null;
  return (
    <div role="alert" className={cn(panelClass, "space-y-4")}>
      <p className="text-[15px] text-destructive">{operationsError(error)}</p>
      <Button variant="outline" onClick={retry}>
        Thử lại
      </Button>
    </div>
  );
}

export function Metric({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <dt className="text-[13px] font-semibold text-muted-foreground">
        {label}
      </dt>
      <dd className="text-[17px] font-semibold wrap-anywhere tabular-nums">
        {value}
      </dd>
      {note && (
        <dd className="text-[13px] leading-relaxed text-muted-foreground">
          {note}
        </dd>
      )}
    </div>
  );
}

export function OperationsDetails({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="group min-w-0 rounded-3xl bg-background shadow-sm">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-3xl px-4 text-[17px] font-semibold hover:bg-accent hover:text-accent-foreground hover:inset-ring-1 hover:inset-ring-accent-foreground/25 focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-4 sm:px-6 [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="min-w-0 px-4 pb-4 sm:px-6 sm:pb-6">{children}</div>
    </details>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid min-w-0 gap-2 text-[13px] font-semibold">
      {label}
      {children}
    </label>
  );
}

export function Pagination({
  meta,
  busy,
  onPage,
}: {
  meta: PageMeta;
  busy: boolean;
  onPage: (page: number) => void;
}) {
  if (meta.page === 1 && !meta.hasMore) return null;

  return (
    <nav
      aria-label="Phân trang"
      className="mt-4 flex flex-wrap items-center justify-between gap-x-2 text-[13px]"
    >
      <Button
        variant="link"
        className="px-2"
        disabled={busy || meta.page <= 1}
        onClick={() => onPage(meta.page - 1)}
      >
        Trang trước
      </Button>
      <span>Trang {meta.page}</span>
      <Button
        variant="link"
        className="px-2"
        disabled={busy || !meta.hasMore}
        onClick={() => onPage(meta.page + 1)}
      >
        Trang sau
      </Button>
    </nav>
  );
}

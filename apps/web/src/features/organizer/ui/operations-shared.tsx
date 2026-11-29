"use client";

import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { operationsError } from "../api/organizer-operations-api";
import type { PageMeta } from "../domain/operations";

export const selectClass =
  "h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50";
export const panelClass =
  "min-w-0 rounded-xl border border-border bg-card p-4 text-card-foreground sm:p-6";
export const sectionTitleClass = "text-base font-semibold tracking-tight";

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
        className={`${panelClass} text-sm text-muted-foreground`}
      >
        Đang tải dữ liệu...
      </p>
    );
  if (!error) return null;
  return (
    <div
      role="alert"
      className={cn(panelClass, "space-y-3 border-destructive/40")}
    >
      <p className="text-sm text-destructive">{operationsError(error)}</p>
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
  note: string;
}) {
  return (
    <div className="min-w-0 bg-card p-4 sm:p-5">
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1.5 text-xl font-bold tracking-tight wrap-anywhere tabular-nums sm:text-2xl">
        {value}
      </dd>
      <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {note}
      </dd>
    </div>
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
    <label className="grid min-w-0 gap-1.5 text-sm font-medium">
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
  return (
    <nav
      aria-label="Phân trang"
      className="mt-5 flex items-center justify-between gap-3 text-sm"
    >
      <Button
        variant="outline"
        disabled={busy || meta.page <= 1}
        onClick={() => onPage(meta.page - 1)}
      >
        Trang trước
      </Button>
      <span>Trang {meta.page}</span>
      <Button
        variant="outline"
        disabled={busy || !meta.hasMore}
        onClick={() => onPage(meta.page + 1)}
      >
        Trang sau
      </Button>
    </nav>
  );
}

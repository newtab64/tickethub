import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/shared/lib/utils";
import { Logo } from "./logo";

/** Header chung: một viên thuốc, logo bên trái, nội dung do trang ghép vào. */
export function SiteHeader({
  className,
  leading,
  logoClassName,
  center,
  actions,
}: {
  className?: string;
  /** Đứng trước logo, ví dụ nút Quay lại. */
  leading?: ReactNode;
  logoClassName?: string;
  center?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <header className={cn("px-4 pt-3 sm:px-6", className)}>
      <nav
        aria-label="Điều hướng chính"
        className="relative mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 rounded-full bg-background pr-1.5 pl-4 shadow-sheet max-[359px]:gap-1 max-[359px]:pl-3 sm:pl-6"
      >
        <div className="flex shrink-0 items-center gap-2">
          {leading}
          <Logo className={logoClassName} />
        </div>
        {center && <div className="min-w-0 flex-1">{center}</div>}
        <div className="flex shrink-0 items-center gap-2 max-[359px]:gap-0">
          {actions}
        </div>
      </nav>
    </header>
  );
}

export function MyTicketsLink({
  current = false,
  className,
}: {
  current?: boolean;
  className?: string;
}) {
  return (
    <Link
      href="/buyer/orders"
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex min-h-11 min-w-11 items-center justify-center px-2 text-[13px] whitespace-nowrap decoration-2 underline-offset-8 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none max-[359px]:px-1 sm:text-[15px]",
        current
          ? "font-semibold text-foreground underline"
          : "text-muted-foreground",
        className,
      )}
    >
      Vé của tôi
    </Link>
  );
}

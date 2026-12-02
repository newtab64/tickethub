"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeaderActions } from "@/features/identity";
import { SiteHeader } from "@/shared/ui/site-header";

const links = [
  { href: "/admin/moderation", label: "Kiểm duyệt", short: "Kiểm duyệt" },
  {
    href: "/admin/events/control",
    label: "Điều khiển sự kiện",
    short: "Sự kiện",
  },
  {
    href: "/admin/dashboard",
    label: "Đối soát và chi trả",
    short: "Đối soát",
  },
];

function AdminNavigation({ className }: { className: string }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Điều hướng quản trị" className={className}>
      {links.map(({ href, label, short }) => {
        const active =
          pathname === href ||
          (href === "/admin/moderation" && pathname === "/admin") ||
          (href === "/admin/events/control" &&
            pathname.startsWith("/admin/events/"));
        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            className="inline-flex min-h-11 items-center px-2 text-[13px] whitespace-nowrap text-muted-foreground decoration-2 underline-offset-8 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:underline motion-reduce:transition-none sm:text-[15px]"
          >
            <span className="sm:hidden">{short}</span>
            <span className="hidden sm:inline">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminHeader() {
  return (
    <div className="sticky top-0 z-30 bg-checkout-page pb-2">
      <SiteHeader
        center={
          <AdminNavigation className="hidden items-center justify-end gap-2 lg:flex" />
        }
        actions={
          <>
            <span className="text-[13px] font-semibold whitespace-nowrap text-muted-foreground">
              Quản trị
            </span>
            <HeaderActions />
          </>
        }
      />
      <AdminNavigation className="mx-4 mt-2 flex flex-wrap items-center justify-center gap-x-2 border-b border-checkout-border sm:mx-6 lg:hidden" />
    </div>
  );
}

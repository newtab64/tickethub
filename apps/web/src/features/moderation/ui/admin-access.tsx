"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useSession } from "@/features/identity";
import { QueryProvider } from "@/shared/providers/query-provider";
import { AdminHeader } from "./admin-header";

export function AdminAccess({ children }: { children: ReactNode }) {
  const { user, isLoading } = useSession();

  if (isLoading)
    return (
      <p role="status" className="p-6">
        Đang kiểm tra phiên đăng nhập...
      </p>
    );
  if (user?.role !== "ADMIN") {
    return (
      <div className="space-y-3 p-6">
        <h1 className="text-[17px] font-semibold">Khu vực quản trị</h1>
        <p>Tính năng này yêu cầu tài khoản quản trị viên.</p>
        <Link href={user ? "/" : "/login"} className="underline">
          {user ? "Về trang chủ" : "Đăng nhập"}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-checkout-page text-[15px] text-foreground">
      <AdminHeader />
      <main className="min-w-0 flex-1">
        <QueryProvider>{children}</QueryProvider>
      </main>
    </div>
  );
}

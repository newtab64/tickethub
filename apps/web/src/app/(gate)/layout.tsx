import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { HeaderActions } from "@/features/identity";
import { QueryProvider } from "@/shared/providers/query-provider";
import { SiteHeader } from "@/shared/ui/site-header";

export default function GateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <QueryProvider>
      <div className="min-h-screen flex flex-col bg-checkout-page text-foreground">
        <SiteHeader
          className="z-30 shrink-0 pb-3"
          leading={
            <Link
              href="/"
              aria-label="Về trang chủ"
              className="-ml-3 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-fill sm:-ml-4"
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </Link>
          }
          logoClassName="max-md:hidden"
          center={
            <div className="min-w-0 text-center leading-tight">
              <p className="truncate text-[15px] font-semibold">Cổng soát vé</p>
              <p className="truncate text-[13px] text-muted-foreground">
                Quét mã QR động và tra cứu dự phòng
              </p>
            </div>
          }
          actions={<HeaderActions ticketsClassName="max-sm:hidden" />}
        />
        <main className="mx-auto w-full max-w-[960px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </QueryProvider>
  );
}

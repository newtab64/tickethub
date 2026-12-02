"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import {
  FAQ_CATEGORIES,
  FAQ_ITEMS,
  LEGAL_TABS,
  type LegalTabKey,
} from "../data/faq-content";
import { PrivacySection, RefundSection, TermsSection } from "./legal-sections";
import { SupportHero } from "./support-hero";

function countByCategory(catId: (typeof FAQ_CATEGORIES)[number]["id"]) {
  if (catId === "all") return FAQ_ITEMS.length;
  return FAQ_ITEMS.filter((item) => item.category === catId).length;
}

// Gom hero (bao gom tim kiem + tab), danh muc chu de va noi dung tung muc tren cung trang /faq.
export function FaqExplorer({ activeTab }: { activeTab: LegalTabKey }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] =
    useState<(typeof FAQ_CATEGORIES)[number]["id"]>("all");

  const trimmed = query.trim().toLowerCase();
  const shownTab: LegalTabKey = trimmed ? "faq" : activeTab;

  const items = useMemo(() => {
    return FAQ_ITEMS.filter(
      (item) =>
        (category === "all" || item.category === category) &&
        (!trimmed ||
          `${item.question} ${item.answer}`.toLowerCase().includes(trimmed)),
    );
  }, [trimmed, category]);

  const clearFilters = () => {
    setQuery("");
    setCategory("all");
  };

  return (
    <>
      <SupportHero
        title="Câu hỏi thường gặp và chính sách"
        description="Giải đáp về đặt vé, thanh toán, vào cổng và chính sách hoàn vé."
        tabs={LEGAL_TABS}
        activeKey={shownTab}
        basePath="/faq"
        param="tab"
        onTabSelect={() => setQuery("")}
        rightSlot={
          <div className="relative w-full lg:w-[380px] lg:shrink-0">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="faq-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm câu hỏi, ví dụ: hoàn tiền, mã QR"
              aria-label="Tìm câu hỏi"
              className="border-0 bg-background pr-12 pl-11 text-foreground shadow-sheet focus-visible:border-transparent focus-visible:ring-ring"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute top-1/2 right-0.5 inline-flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-fill hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid motion-reduce:transition-none"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        }
        tabsRightSlot={
          <Link
            href="/guide"
            className="hidden min-h-11 shrink-0 items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap text-background/80 underline-offset-4 transition-colors duration-200 hover:text-background hover:underline focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid motion-reduce:transition-none md:inline-flex"
          >
            <span>Hướng dẫn sử dụng</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <div className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-6">
        {shownTab === "faq" && (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
            <aside
              role="group"
              aria-label="Chủ đề câu hỏi"
              className="hidden lg:sticky lg:top-24 lg:flex lg:flex-col lg:gap-1"
            >
              {FAQ_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    aria-pressed={active}
                    className={cn(
                      "flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-full px-4 text-left text-[15px] leading-[normal] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid motion-reduce:transition-none",
                      active
                        ? "bg-foreground font-semibold text-background"
                        : "text-muted-foreground hover:bg-foreground/6 hover:text-foreground",
                    )}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={cn(
                        "text-[13px] font-semibold tabular-nums",
                        active ? "text-background/85" : "text-muted-foreground",
                      )}
                    >
                      {countByCategory(cat.id)}
                    </span>
                  </button>
                );
              })}
            </aside>

            <div className="min-w-0 space-y-4">
              <div
                role="group"
                aria-label="Chủ đề câu hỏi"
                className="flex flex-wrap gap-2 lg:hidden"
              >
                {FAQ_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      aria-pressed={active}
                      className={cn(
                        "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-4 text-[13px] leading-[normal] font-semibold whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid motion-reduce:transition-none",
                        active
                          ? "bg-foreground text-background"
                          : "bg-background text-muted-foreground shadow-sm ring-1 ring-control-border ring-inset hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              {items.length === 0 ? (
                <Card className="items-center gap-2 px-6 py-12 text-center">
                  <p className="text-[17px] font-semibold text-foreground">
                    Không tìm thấy câu hỏi phù hợp.
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    Thử từ khóa khác hoặc chọn tất cả chủ đề.
                  </p>
                  <Button
                    variant="secondary"
                    className="mt-4"
                    onClick={clearFilters}
                  >
                    Xóa bộ lọc
                  </Button>
                </Card>
              ) : (
                <Card className="gap-0 px-5 py-2 sm:px-8">
                  <div className="divide-y divide-border">
                    {items.map((item, index) => (
                      <details
                        key={item.id}
                        open={index === 0 && !trimmed && category === "all"}
                        className="group"
                      >
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-foreground focus-visible:rounded-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid [&::-webkit-details-marker]:hidden">
                          <h3 className="text-[15px] leading-snug font-semibold text-foreground">
                            {item.question}
                          </h3>
                          <ChevronDown
                            aria-hidden="true"
                            className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 group-open:text-foreground motion-reduce:transition-none"
                          />
                        </summary>
                        <p className="max-w-3xl pb-4 text-[15px] leading-relaxed text-muted-foreground sm:pr-7">
                          {item.answer}
                        </p>
                      </details>
                    ))}
                  </div>
                </Card>
              )}

              <p className="flex flex-wrap items-baseline gap-1.5 pt-1 text-[15px] text-muted-foreground md:hidden">
                <span>Cần hướng dẫn từng bước?</span>
                <Link
                  href="/guide"
                  className="inline-flex min-h-11 items-center font-semibold text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid"
                >
                  Xem hướng dẫn sử dụng
                </Link>
              </p>
            </div>
          </div>
        )}

        {shownTab === "refund" && <RefundSection />}
        {shownTab === "terms" && <TermsSection />}
        {shownTab === "privacy" && <PrivacySection />}
      </div>
    </>
  );
}

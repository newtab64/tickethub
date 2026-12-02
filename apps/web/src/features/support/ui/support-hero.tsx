import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/shared/lib/utils";

export interface HeroTab {
  key: string;
  label: string;
}

// Dai dau trang toi mau dung chung cho /faq va /guide, dong bo chieu rong 1200px voi SiteHeader.
export function SupportHero({
  title,
  description,
  tabs,
  activeKey,
  basePath,
  param,
  rightSlot,
  tabsRightSlot,
  headClassName,
  onTabSelect,
}: {
  title: string;
  description: string;
  tabs: HeroTab[];
  activeKey: string;
  basePath: string;
  param: string;
  rightSlot?: ReactNode;
  tabsRightSlot?: ReactNode;
  headClassName?: string;
  onTabSelect?: (key: string) => void;
}) {
  return (
    <section className="bg-surface-dark pt-24 pb-0 text-background sm:pt-26">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div
          className={cn(
            "flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-8",
            headClassName,
          )}
        >
          <div className="min-w-0 space-y-1.5">
            <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-background">
              {title}
            </h1>
            <p className="text-[15px] leading-relaxed text-background/75">
              {description}
            </p>
          </div>
          {rightSlot}
        </div>

        <div className="mt-5 flex items-center justify-between gap-6 border-t border-background/12">
          <nav
            aria-label={title}
            className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto sm:gap-8"
          >
            {tabs.map(({ key, label }) => {
              const current = key === activeKey;
              return (
                <Link
                  key={key}
                  href={`${basePath}?${param}=${key}`}
                  prefetch={false}
                  scroll={false}
                  onClick={onTabSelect ? () => onTabSelect(key) : undefined}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-12 shrink-0 items-center border-b-2 text-[15px] whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid motion-reduce:transition-none",
                    current
                      ? "border-background font-semibold text-background"
                      : "border-transparent text-background/65 hover:text-background",
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </nav>
          {tabsRightSlot}
        </div>
      </div>
    </section>
  );
}

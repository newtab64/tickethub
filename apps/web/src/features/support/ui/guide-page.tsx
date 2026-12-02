import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import {
  GUIDE_BY_ROLE,
  GUIDE_ROLES,
  GUIDE_TIP,
  parseGuideRole,
} from "../data/guide-content";
import { SupportHero } from "./support-hero";

// Trang render tren may chu, khong anh minh hoa va khong can JavaScript o trinh duyet.
export function SystemGuidePage({ role }: { role?: string | undefined }) {
  const active = parseGuideRole(role);
  const guide = GUIDE_BY_ROLE[active];
  return (
    <div className="min-h-screen pb-16">
      <SupportHero
        title="Hướng dẫn sử dụng"
        description="Các bước thao tác cho người mua vé, ban tổ chức và nhân viên soát vé."
        tabs={GUIDE_ROLES}
        activeKey={active}
        basePath="/guide"
        param="role"
        headClassName="gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-6"
        rightSlot={
          <Link
            href="/faq"
            className="inline-flex min-h-11 w-fit shrink-0 items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap text-background/80 underline-offset-4 transition-colors duration-200 hover:text-background hover:underline focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid motion-reduce:transition-none"
          >
            <span>Câu hỏi thường gặp</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <div className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="gap-0 p-6 sm:p-8">
            <ol className="divide-y divide-border">
              {guide.steps.map((step, index) => (
                <li
                  key={step.title}
                  className="flex items-start gap-4 py-6 first:pt-0 last:pb-0"
                >
                  <span
                    aria-hidden="true"
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-fill text-[13px] font-semibold text-foreground tabular-nums"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <h2 className="text-[17px] leading-snug font-semibold text-foreground">
                      {step.title}
                    </h2>
                    <p className="text-[15px] leading-relaxed text-foreground">
                      {step.description}
                    </p>
                    <ul className="list-disc space-y-1.5 pl-5 text-[13px] leading-relaxed text-muted-foreground">
                      {step.tips.map((tip) => (
                        <li key={tip}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <aside aria-label="Tóm tắt và mẹo ngày sự kiện">
            <Card className="gap-5 p-6">
              <div className="space-y-3.5">
                <p className="text-[15px] leading-relaxed text-muted-foreground">
                  {guide.summary}
                </p>
                <Button asChild className="w-full">
                  <Link href={guide.ctaHref}>{guide.ctaLabel}</Link>
                </Button>
              </div>
              <section className="space-y-2 border-t border-border pt-5">
                <h2 className="text-[15px] font-semibold text-foreground">
                  {GUIDE_TIP.title}
                </h2>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  {GUIDE_TIP.body}
                </p>
              </section>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}

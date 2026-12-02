import { cn } from "@/shared/lib/utils";
import { Card } from "@/shared/ui/card";
import {
  PRIVACY_BLOCKS,
  REFUND_NOTES,
  REFUND_POLICIES,
  TERMS_SECTIONS,
  type RefundTone,
} from "../data/faq-content";

const TONE_TEXT: Record<RefundTone, string> = {
  success: "text-success",
  warning: "text-warning",
  neutral: "text-muted-foreground",
};

function EditorialBlocks({
  blocks,
}: {
  blocks: { title: string; body: string }[];
}) {
  return (
    <Card className="gap-0 p-6 sm:p-8">
      <div className="divide-y divide-border">
        {blocks.map((block) => (
          <section
            key={block.title}
            className="grid grid-cols-1 gap-2 py-6 first:pt-0 last:pb-0 md:grid-cols-[280px_minmax(0,1fr)] md:items-baseline md:gap-8"
          >
            <h2 className="text-[17px] leading-snug font-semibold text-foreground">
              {block.title}
            </h2>
            <p className="text-[15px] leading-relaxed text-muted-foreground">
              {block.body}
            </p>
          </section>
        ))}
      </div>
    </Card>
  );
}

export function TermsSection() {
  return <EditorialBlocks blocks={TERMS_SECTIONS} />;
}

export function PrivacySection() {
  return <EditorialBlocks blocks={PRIVACY_BLOCKS} />;
}

export function RefundSection() {
  return (
    <Card className="gap-0 p-6 sm:p-8">
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-3 lg:gap-0 lg:divide-x lg:divide-border">
        {REFUND_POLICIES.map((policy) => (
          <section
            key={policy.name}
            className="border-t border-border pt-6 first:border-t-0 first:pt-0 lg:border-t-0 lg:px-7 lg:pt-0 lg:first:pl-0 lg:last:pr-0"
          >
            <h2 className="text-[17px] font-semibold text-foreground">
              {policy.name}
            </h2>
            <ul className="mt-3 divide-y divide-border">
              {policy.rows.map((row) => (
                <li
                  key={row.when}
                  className="space-y-1 py-3 first:pt-1 last:pb-0"
                >
                  <p className="text-[15px] leading-relaxed text-muted-foreground">
                    {row.when}
                  </p>
                  <p
                    className={cn(
                      "text-[15px] font-semibold whitespace-nowrap tabular-nums",
                      TONE_TEXT[row.tone],
                    )}
                  >
                    {row.result}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-7 space-y-3 border-t border-border pt-6">
        <h2 className="text-[15px] font-semibold text-foreground">
          Lưu ý chung
        </h2>
        <ul className="grid list-disc grid-cols-1 gap-x-8 gap-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground md:grid-cols-2">
          {REFUND_NOTES.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

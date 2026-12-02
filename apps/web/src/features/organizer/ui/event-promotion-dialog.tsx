"use client";

import { useState } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  PromotionPlacement,
  PromotionStatus,
  type PromotionCampaign,
  type PromotionDurationDays,
} from "@tickethub/shared";
import { ChevronDown, X } from "lucide-react";
import {
  formatDateTimeVi,
  formatNumberVi,
  formatVnd,
} from "@/shared/lib/format-vi";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { cn } from "@/shared/lib/utils";
import {
  boostEventPromotion,
  createEventPromotion,
  fetchOrganizerPromotions,
  fetchPromotionQuote,
} from "../api/event-promotions";
import type { OrganizerEventItem } from "../domain/organizer.types";
import {
  durationDiscountLabel,
  evaluatePromotionOrder,
  formatBidInput,
  parseBidDigits,
  togglePinTopBid,
} from "../domain/promotion-dialog-rules";

const PLACEMENTS: {
  id: PromotionPlacement;
  title: string;
  hint: string;
}[] = [
  {
    id: PromotionPlacement.SPOTLIGHT_HERO,
    title: "Spotlight đầu trang",
    hint: "Slide lớn đầu trang chủ",
  },
  {
    id: PromotionPlacement.HOMEPAGE_FEATURED,
    title: "Nổi bật trang đầu",
    hint: "Hàng đầu mục Thịnh hành",
  },
];

const DURATIONS: PromotionDurationDays[] = [3, 7, 14];

function statusView(status: PromotionStatus): {
  label: string;
  variant: "default" | "success" | "warning" | "destructive" | "neutral";
} {
  switch (status) {
    case PromotionStatus.ACTIVE:
      return { label: "Đang chạy", variant: "success" };
    case PromotionStatus.SCHEDULED:
      return { label: "Đã lên lịch", variant: "default" };
    case PromotionStatus.PENDING_PAYMENT:
      return { label: "Chờ thanh toán", variant: "warning" };
    case PromotionStatus.SUSPENDED:
      return { label: "Tạm đình chỉ", variant: "destructive" };
    case PromotionStatus.EXPIRED:
      return { label: "Đã kết thúc", variant: "neutral" };
    case PromotionStatus.CANCELLED:
      return { label: "Đã hủy", variant: "neutral" };
  }
}

function CampaignRow({
  campaign,
  onBoostRedirect,
}: {
  campaign: PromotionCampaign;
  onBoostRedirect: (url: string) => void;
}) {
  const [openBoost, setOpenBoost] = useState(false);
  const [boosting, setBoosting] = useState(false);
  const [boostBid, setBoostBid] = useState<number | null>(
    () => campaign.bidPerDayVnd + 20_000,
  );
  const [boostError, setBoostError] = useState<string | null>(null);
  const st = statusView(campaign.status);
  const canBoost =
    campaign.status === PromotionStatus.ACTIVE ||
    campaign.status === PromotionStatus.SCHEDULED;

  const submitBoost = async () => {
    setBoostError(null);
    if (boostBid === null || boostBid < campaign.bidPerDayVnd + 20_000) {
      setBoostError(
        `Giá thầu mới phải từ ${formatVnd(campaign.bidPerDayVnd + 20_000)}/ngày`,
      );
      return;
    }
    setBoosting(true);
    try {
      const payment = await boostEventPromotion(campaign.id, {
        newBidPerDayVnd: Math.round(boostBid),
      });
      onBoostRedirect(payment.paymentUrl);
    } catch (err) {
      setBoostError(
        err instanceof Error
          ? err.message
          : "Không thể tạo thanh toán nâng giá",
      );
      setBoosting(false);
    }
  };

  return (
    <div className="py-3.5 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-foreground">
            {campaign.placement === PromotionPlacement.SPOTLIGHT_HERO
              ? "Spotlight đầu trang"
              : "Nổi bật trang đầu"}
          </span>
          <Badge variant={st.variant}>{st.label}</Badge>
          {campaign.isPinnedTop && <Badge variant="default">Khóa #1</Badge>}
        </div>
        <span className="shrink-0 font-semibold whitespace-nowrap text-foreground tabular-nums">
          {formatVnd(campaign.bidPerDayVnd)}/ngày
        </span>
      </div>

      <p className="mt-1 text-[13px] text-muted-foreground tabular-nums">
        {formatDateTimeVi(campaign.startsAt)} -{" "}
        {formatDateTimeVi(campaign.endsAt)} ({campaign.durationDays} ngày, tổng{" "}
        {formatVnd(campaign.totalAmountVnd)})
      </p>

      <p className="mt-1 text-[13px] text-foreground tabular-nums">
        {formatNumberVi(campaign.impressions)} hiển thị ·{" "}
        {formatNumberVi(campaign.clicks)} nhấp ({campaign.ctrPercent.toFixed(2)}
        %) · Hạng {campaign.currentRank ? `#${campaign.currentRank}` : "-"} (
        {campaign.estimatedSharePercent.toFixed(0)}%)
        {campaign.effectiveCpcVnd !== null
          ? ` · ${formatVnd(campaign.effectiveCpcVnd)}/nhấp`
          : ""}
      </p>

      {canBoost && (
        <div className="mt-2">
          {openBoost ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  inputMode="numeric"
                  value={formatBidInput(boostBid)}
                  onChange={(e) => {
                    setBoostError(null);
                    setBoostBid(parseBidDigits(e.target.value));
                  }}
                  aria-label="Giá thầu mới mỗi ngày"
                  className="h-11 font-semibold tabular-nums"
                />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={boosting}
                  onClick={() => void submitBoost()}
                >
                  {boosting ? "Đang chuyển..." : "Xác nhận"}
                </Button>
              </div>
              {boostError && (
                <p role="alert" className="text-[13px] text-destructive">
                  {boostError}
                </p>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setOpenBoost(true)}
              className="cursor-pointer text-[13px] font-semibold text-foreground underline underline-offset-4 hover:text-muted-foreground"
            >
              Nâng giá thầu
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Hop thoai tao chien dich quang ba su kien va theo doi lich su da chay. */
export function EventPromotionDialog({
  event,
  onClose,
}: {
  event: OrganizerEventItem | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"create" | "history">("create");
  const [placement, setPlacement] = useState<PromotionPlacement>(
    PromotionPlacement.SPOTLIGHT_HERO,
  );
  const [durationDays, setDurationDays] = useState<PromotionDurationDays>(7);
  const [customBid, setCustomBid] = useState<number | null>(null);
  const [bidBeforePin, setBidBeforePin] = useState<number | null>(null);
  const [pinTop, setPinTop] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const eventId = event?.id ?? "";

  const spotlightQuoteQuery = useQuery({
    queryKey: [
      "organizer-promotion-quote",
      eventId,
      PromotionPlacement.SPOTLIGHT_HERO,
      durationDays,
    ],
    queryFn: ({ signal }) =>
      fetchPromotionQuote(
        {
          eventId,
          placement: PromotionPlacement.SPOTLIGHT_HERO,
          durationDays,
        },
        signal,
      ),
    enabled: Boolean(eventId),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const featuredQuoteQuery = useQuery({
    queryKey: [
      "organizer-promotion-quote",
      eventId,
      PromotionPlacement.HOMEPAGE_FEATURED,
      durationDays,
    ],
    queryFn: ({ signal }) =>
      fetchPromotionQuote(
        {
          eventId,
          placement: PromotionPlacement.HOMEPAGE_FEATURED,
          durationDays,
        },
        signal,
      ),
    enabled: Boolean(eventId),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const campaignsQuery = useQuery({
    queryKey: ["organizer-promotions", eventId],
    queryFn: ({ signal }) => fetchOrganizerPromotions(eventId, signal),
    enabled: Boolean(eventId),
    retry: false,
  });

  const activeQuoteQuery =
    placement === PromotionPlacement.SPOTLIGHT_HERO
      ? spotlightQuoteQuery
      : featuredQuoteQuery;
  const quote = activeQuoteQuery.data;

  const { effectiveMinBid, effectiveBid, validBid, canPay, totalVnd } =
    evaluatePromotionOrder({
      quote,
      durationDays,
      customBid,
      pinTop,
    });

  const selectPlacement = (next: PromotionPlacement) => {
    setPlacement(next);
    setCustomBid(null);
    setBidBeforePin(null);
    setPinTop(false);
    setSubmitError(null);
  };

  const selectDuration = (days: PromotionDurationDays) => {
    setDurationDays(days);
    setCustomBid(null);
    setBidBeforePin(null);
    setPinTop(false);
    setSubmitError(null);
  };

  const redirectToVnpay = (url: string) => {
    void queryClient.invalidateQueries({ queryKey: ["organizer-promotions"] });
    window.location.assign(url);
  };

  const handleSubmit = async () => {
    if (!event || !quote || !canPay || submitting) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await createEventPromotion({
        eventId: event.id,
        placement,
        durationDays,
        bidPerDayVnd: effectiveBid,
        pinTop,
        quoteToken: quote.quoteToken,
      });
      redirectToVnpay(res.paymentUrl);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Không thể khởi tạo thanh toán quảng bá",
      );
      setSubmitting(false);
    }
  };

  const campaigns = campaignsQuery.data ?? [];
  const hasCampaigns = campaigns.length > 0;
  const discountNote = durationDiscountLabel(durationDays);

  const placementPrice = (id: PromotionPlacement) => {
    const q =
      id === PromotionPlacement.SPOTLIGHT_HERO
        ? spotlightQuoteQuery.data
        : featuredQuoteQuery.data;
    return q ? `${formatVnd(q.dynamicFloorPerDayVnd)}/ngày` : "-";
  };

  return (
    <Dialog open={Boolean(event)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto overscroll-contain rounded-3xl p-6 text-[15px] max-[359px]:p-4 sm:max-w-[460px]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle>Quảng bá sự kiện</DialogTitle>
            <DialogDescription className="mt-0.5 break-words">
              {event?.title}
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label="Đóng"
            >
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </div>

        {hasCampaigns && (
          <div role="tablist" className="flex gap-5 border-b border-border">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "create"}
              onClick={() => setTab("create")}
              className={cn(
                "-mb-px h-10 cursor-pointer border-b-2 text-[15px] transition-colors motion-reduce:transition-none",
                tab === "create"
                  ? "border-foreground font-semibold text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              Tạo mới
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "history"}
              onClick={() => setTab("history")}
              className={cn(
                "-mb-px h-10 cursor-pointer border-b-2 text-[15px] transition-colors motion-reduce:transition-none",
                tab === "history"
                  ? "border-foreground font-semibold text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              Đã chạy ({campaigns.length})
            </button>
          </div>
        )}

        {hasCampaigns && tab === "history" ? (
          <div className="divide-y divide-border">
            {campaigns.map((campaign) => (
              <CampaignRow
                key={campaign.id}
                campaign={campaign}
                onBoostRedirect={redirectToVnpay}
              />
            ))}
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}
            className="flex flex-col gap-4"
          >
            <fieldset disabled={submitting} className="min-w-0">
              <legend className="mb-2 text-[13px] font-semibold text-foreground">
                Vị trí hiển thị
              </legend>
              <div className="flex flex-col gap-1">
                {PLACEMENTS.map((opt) => {
                  const selected = placement === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={cn(
                        "flex min-h-[52px] cursor-pointer items-start justify-between gap-3 rounded-2xl px-3.5 py-2.5 transition-colors hover:bg-muted motion-reduce:transition-none",
                        selected && "bg-muted",
                      )}
                    >
                      <input
                        type="radio"
                        name="promotion-placement"
                        value={opt.id}
                        checked={selected}
                        onChange={() => selectPlacement(opt.id)}
                        className="sr-only"
                      />
                      <span className="flex min-w-0 items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "mt-0.5 size-4 shrink-0 rounded-full",
                            selected
                              ? "border-[5px] border-foreground"
                              : "border border-muted-foreground",
                          )}
                        />
                        <span className="min-w-0">
                          <span className="block text-[15px] font-semibold text-foreground">
                            {opt.title}
                          </span>
                          <span className="block text-[13px] text-muted-foreground">
                            {opt.hint}
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 text-[15px] font-semibold whitespace-nowrap text-foreground tabular-nums">
                        {placementPrice(opt.id)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset disabled={submitting} className="min-w-0">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <legend className="text-[13px] font-semibold text-foreground">
                  Thời lượng
                </legend>
                {discountNote && (
                  <span className="text-[13px] text-muted-foreground">
                    {discountNote}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {DURATIONS.map((days) => {
                  const selected = durationDays === days;
                  return (
                    <label key={days} className="cursor-pointer">
                      <input
                        type="radio"
                        name="promotion-duration"
                        value={days}
                        checked={selected}
                        onChange={() => selectDuration(days)}
                        className="peer sr-only"
                      />
                      <span
                        className={cn(
                          "inline-flex min-h-11 items-center justify-center rounded-full border px-4 text-[13px] font-semibold whitespace-nowrap transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring motion-reduce:transition-none max-[359px]:px-3.5",
                          selected
                            ? "border-foreground bg-foreground text-background"
                            : "border-border bg-background text-foreground hover:border-muted-foreground",
                        )}
                      >
                        {days} ngày
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {activeQuoteQuery.isPending && !quote && (
              <p role="status" className="text-[13px] text-muted-foreground">
                Đang tính báo giá...
              </p>
            )}

            {activeQuoteQuery.isError && !quote && (
              <div className="space-y-2">
                <p role="alert" className="text-[13px] text-destructive">
                  {activeQuoteQuery.error instanceof Error
                    ? activeQuoteQuery.error.message
                    : "Không thể lấy báo giá lúc này."}
                </p>
                <button
                  type="button"
                  onClick={() => void activeQuoteQuery.refetch()}
                  disabled={activeQuoteQuery.isFetching}
                  className="cursor-pointer text-[13px] font-semibold text-foreground underline underline-offset-4 hover:text-muted-foreground disabled:opacity-50"
                >
                  Tải lại báo giá
                </button>
              </div>
            )}

            {quote && (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  aria-expanded={showCustomize}
                  onClick={() => setShowCustomize((v) => !v)}
                  className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 text-left text-[13px] font-semibold text-foreground hover:text-muted-foreground"
                >
                  <span>Tùy chỉnh giá thầu và giữ vị trí #1</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
                      showCustomize && "rotate-180",
                    )}
                  />
                </button>

                {showCustomize && (
                  <div className="flex flex-col gap-3 pt-1">
                    <div>
                      <label
                        htmlFor="promotion-bid-input"
                        className="mb-1.5 block text-[13px] font-semibold text-foreground"
                      >
                        Giá thầu mỗi ngày
                      </label>
                      <div className="relative flex items-center">
                        <Input
                          id="promotion-bid-input"
                          type="text"
                          inputMode="numeric"
                          value={formatBidInput(
                            customBid === null ? effectiveMinBid : customBid,
                          )}
                          onChange={(e) => {
                            setSubmitError(null);
                            setCustomBid(parseBidDigits(e.target.value));
                          }}
                          aria-describedby="promotion-bid-minimum"
                          aria-invalid={!validBid}
                          disabled={submitting}
                          className="pr-20 font-semibold tabular-nums"
                        />
                        <span className="pointer-events-none absolute right-5 text-[13px] text-muted-foreground">
                          đ/ngày
                        </span>
                      </div>
                      <p
                        id="promotion-bid-minimum"
                        className={cn(
                          "mt-1.5 text-[13px] tabular-nums",
                          validBid
                            ? "text-muted-foreground"
                            : "text-destructive",
                        )}
                      >
                        {validBid
                          ? `Tối thiểu ${formatVnd(effectiveMinBid)}/ngày`
                          : `Giá thầu tối thiểu hiện là ${formatVnd(effectiveMinBid)}/ngày`}
                      </p>
                    </div>

                    <label
                      className={cn(
                        "flex items-start gap-2.5 text-[13px]",
                        quote.canPinTop || pinTop
                          ? "cursor-pointer"
                          : "cursor-not-allowed opacity-60",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={pinTop}
                        disabled={submitting || (!quote.canPinTop && !pinTop)}
                        onChange={(e) => {
                          const next = togglePinTopBid({
                            nextPinTop: e.target.checked,
                            currentCustomBid: customBid,
                            bidBeforePin,
                            currentEffectiveBid: effectiveBid,
                            pinTopPricePerDayVnd: quote.pinTopPricePerDayVnd,
                          });
                          setPinTop(next.pinTop);
                          setBidBeforePin(next.bidBeforePin);
                          setCustomBid(next.customBid);
                          setSubmitError(null);
                        }}
                        className="mt-0.5 size-4 shrink-0 accent-foreground"
                      />
                      <span>
                        <span className="block font-semibold text-foreground">
                          Giữ vị trí đầu tiên
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          {quote.canPinTop
                            ? `Tối thiểu ${formatVnd(quote.pinTopPricePerDayVnd)}/ngày`
                            : "Đã có chiến dịch giữ chỗ trong kỳ này"}
                        </span>
                      </span>
                    </label>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-1.5 border-t border-border pt-4">
              <div
                aria-live="polite"
                aria-atomic="true"
                className="flex items-baseline justify-between gap-3"
              >
                <span className="text-[17px] font-semibold whitespace-nowrap text-foreground">
                  Tổng cộng
                </span>
                <span className="text-[28px] leading-tight font-semibold whitespace-nowrap text-foreground tabular-nums max-[359px]:text-[17px]">
                  {totalVnd === null ? "-" : formatVnd(totalVnd)}
                </span>
              </div>

              {quote && (
                <div className="flex items-center justify-between gap-2 text-[13px] text-muted-foreground tabular-nums">
                  <span>
                    {formatVnd(effectiveBid)}/ngày × {durationDays} ngày
                    {pinTop ? ", khóa #1" : ""}
                  </span>
                  <button
                    type="button"
                    aria-expanded={showBreakdown}
                    onClick={() => setShowBreakdown((v) => !v)}
                    className="shrink-0 cursor-pointer underline underline-offset-4 hover:text-foreground"
                  >
                    {showBreakdown ? "Ẩn chi tiết" : "Cách tính giá"}
                  </button>
                </div>
              )}

              {quote && showBreakdown && (
                <dl className="mt-2 grid gap-1.5 border-t border-border pt-2.5 text-[13px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Giá gốc vị trí</dt>
                    <dd className="font-semibold tabular-nums">
                      {formatVnd(quote.basePricePerDayVnd)}/ngày
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">
                      Nhu cầu và cuối tuần ({quote.weekendDaysCount} ngày)
                    </dt>
                    <dd className="font-semibold tabular-nums">
                      ×{quote.surgeMultiplier.toFixed(2)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">
                      Cạnh tranh cùng thành phố
                    </dt>
                    <dd className="font-semibold tabular-nums">
                      {quote.cityCompetingEventsCount} sự kiện · ×
                      {quote.cityCompetitionFactor.toFixed(2)}
                    </dd>
                  </div>
                  {quote.highestActiveBidPerDayVnd !== null && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">
                        Giá thầu cao nhất đang chạy
                      </dt>
                      <dd className="font-semibold tabular-nums">
                        {formatVnd(quote.highestActiveBidPerDayVnd)}/ngày
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">
                      Vị trí ưu tiên đang dùng
                    </dt>
                    <dd className="font-semibold tabular-nums">
                      {quote.activeSlotCount}/{quote.maxSlotCount}
                    </dd>
                  </div>
                </dl>
              )}
            </div>

            {submitError && (
              <p role="alert" className="text-[13px] text-destructive">
                {submitError}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={!canPay || submitting}
              className="w-full"
            >
              {submitting
                ? "Đang chuyển sang VNPay..."
                : "Thanh toán qua VNPay"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

import type { PromotionDurationDays } from "@tickethub/shared";

export interface PromotionOrderEvalInput {
  quote:
    | {
        dynamicFloorPerDayVnd: number;
        pinTopPricePerDayVnd: number;
        canPinTop: boolean;
      }
    | undefined;
  durationDays: PromotionDurationDays;
  customBid: number | null;
  pinTop: boolean;
}

export interface PromotionOrderEval {
  effectiveMinBid: number;
  effectiveBid: number;
  validBid: boolean;
  canPay: boolean;
  totalVnd: number | null;
}

export interface PinTopToggleInput {
  nextPinTop: boolean;
  currentCustomBid: number | null;
  bidBeforePin: number | null;
  currentEffectiveBid: number;
  pinTopPricePerDayVnd: number;
}

export interface PinTopToggleResult {
  pinTop: boolean;
  customBid: number | null;
  bidBeforePin: number | null;
}

/** Boc tach chuoi nhap gia thau thanh so nguyen duong, tra null neu rong. */
export function parseBidDigits(raw: string): number | null {
  const digits = raw.replace(/\D+/g, "");
  if (!digits) return null;
  const parsed = Number(digits);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/** Dinh dang gia thau theo chuan vi-VN de hien thi trong o nhap. */
export function formatBidInput(value: number | null): string {
  if (value === null || !Number.isFinite(value) || value < 0) return "";
  return new Intl.NumberFormat("vi-VN").format(Math.round(value));
}

/** Nhan giam gia nhe cho muc Thoi luong. */
export function durationDiscountLabel(days: PromotionDurationDays): string {
  if (days === 7) return "Giảm 10%";
  if (days === 14) return "Giảm 20%";
  return "";
}

/** Cap nhat trang thai giu vi tri dau va khoi phuc gia cu khi bo chon. */
export function togglePinTopBid(input: PinTopToggleInput): PinTopToggleResult {
  if (input.nextPinTop) {
    return {
      pinTop: true,
      bidBeforePin: input.currentCustomBid,
      customBid: Math.max(
        Number.isFinite(input.currentEffectiveBid)
          ? input.currentEffectiveBid
          : 0,
        input.pinTopPricePerDayVnd,
      ),
    };
  }
  return {
    pinTop: false,
    customBid: input.bidBeforePin,
    bidBeforePin: null,
  };
}

/** Tinh gia toi thieu, gia hieu luc va tong thanh toan an toan cho goi quang ba. */
export function evaluatePromotionOrder(
  input: PromotionOrderEvalInput,
): PromotionOrderEval {
  if (!input.quote) {
    return {
      effectiveMinBid: 0,
      effectiveBid: 0,
      validBid: false,
      canPay: false,
      totalVnd: null,
    };
  }

  const effectiveMinBid = input.pinTop
    ? input.quote.pinTopPricePerDayVnd
    : input.quote.dynamicFloorPerDayVnd;
  const effectiveBid =
    input.customBid === null ? effectiveMinBid : input.customBid;
  const validBid =
    Number.isSafeInteger(effectiveBid) &&
    Number.isSafeInteger(effectiveBid * input.durationDays) &&
    effectiveBid >= effectiveMinBid;
  const canPay = validBid && (!input.pinTop || input.quote.canPinTop);
  const totalVnd = canPay ? effectiveBid * input.durationDays : null;

  return {
    effectiveMinBid,
    effectiveBid,
    validBid,
    canPay,
    totalVnd,
  };
}

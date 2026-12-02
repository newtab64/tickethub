import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  durationDiscountLabel,
  evaluatePromotionOrder,
  formatBidInput,
  parseBidDigits,
  togglePinTopBid,
} from "../src/features/organizer/domain/promotion-dialog-rules.ts";

describe("Hop thoai quang ba su kien", () => {
  test("boc tach va dinh dang gia thau hop le", () => {
    assert.equal(parseBidDigits("180.000"), 180_000);
    assert.equal(parseBidDigits("  290,000 đ "), 290_000);
    assert.equal(parseBidDigits(""), null);
    assert.equal(formatBidInput(180_000), "180.000");
    assert.equal(formatBidInput(null), "");
  });

  test("nhan giam gia thoi luong dung theo quy dinh", () => {
    assert.equal(durationDiscountLabel(3), "");
    assert.equal(durationDiscountLabel(7), "Giảm 10%");
    assert.equal(durationDiscountLabel(14), "Giảm 20%");
  });

  test("bat roi bo chon Giu vi tri dau tien khoi phuc dung gia truoc do", () => {
    const pinnedFromFloor = togglePinTopBid({
      nextPinTop: true,
      currentCustomBid: null,
      bidBeforePin: null,
      currentEffectiveBid: 180_000,
      pinTopPricePerDayVnd: 290_000,
    });
    assert.deepEqual(pinnedFromFloor, {
      pinTop: true,
      customBid: 290_000,
      bidBeforePin: null,
    });

    const unpinnedToFloor = togglePinTopBid({
      nextPinTop: false,
      currentCustomBid: pinnedFromFloor.customBid,
      bidBeforePin: pinnedFromFloor.bidBeforePin,
      currentEffectiveBid: 290_000,
      pinTopPricePerDayVnd: 290_000,
    });
    assert.deepEqual(unpinnedToFloor, {
      pinTop: false,
      customBid: null,
      bidBeforePin: null,
    });

    const pinnedFromCustom = togglePinTopBid({
      nextPinTop: true,
      currentCustomBid: 220_000,
      bidBeforePin: null,
      currentEffectiveBid: 220_000,
      pinTopPricePerDayVnd: 290_000,
    });
    assert.equal(pinnedFromCustom.customBid, 290_000);

    const restoredCustom = togglePinTopBid({
      nextPinTop: false,
      currentCustomBid: pinnedFromCustom.customBid,
      bidBeforePin: pinnedFromCustom.bidBeforePin,
      currentEffectiveBid: 290_000,
      pinTopPricePerDayVnd: 290_000,
    });
    assert.equal(restoredCustom.customBid, 220_000);
    assert.equal(restoredCustom.pinTop, false);
  });

  test("tinh tong tien va chan gia thau duoi san hoac het cho khoa dau", () => {
    const quote = {
      dynamicFloorPerDayVnd: 180_000,
      pinTopPricePerDayVnd: 290_000,
      canPinTop: true,
    };

    assert.deepEqual(
      evaluatePromotionOrder({
        quote,
        durationDays: 7,
        customBid: null,
        pinTop: false,
      }),
      {
        effectiveMinBid: 180_000,
        effectiveBid: 180_000,
        validBid: true,
        canPay: true,
        totalVnd: 1_260_000,
      },
    );

    const belowFloor = evaluatePromotionOrder({
      quote,
      durationDays: 7,
      customBid: 120_000,
      pinTop: false,
    });
    assert.equal(belowFloor.validBid, false);
    assert.equal(belowFloor.canPay, false);
    assert.equal(belowFloor.totalVnd, null);

    const pinnedUnavailable = evaluatePromotionOrder({
      quote: { ...quote, canPinTop: false },
      durationDays: 3,
      customBid: 290_000,
      pinTop: true,
    });
    assert.equal(pinnedUnavailable.validBid, true);
    assert.equal(pinnedUnavailable.canPay, false);
    assert.equal(pinnedUnavailable.totalVnd, null);
  });
});

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_POLLING_INTERVAL_MS,
  applyInventoryOverrides,
  applySeatStatusEvent,
  buildSeatInventoryUrl,
  buildSeatStreamUrl,
  parseInventorySnapshot,
  parseSeatStreamPayload,
} from "../src/features/booking/domain/seat-stream.ts";
import {
  formatVndEmail,
  renderTicketEmailHtml,
  type TicketEmailData,
} from "../src/features/booking/domain/ticket-email.ts";

describe("W04-FE2: Dong bo ghe thoi gian thuc (SSE + Polling) va Email HTML (UC04, UC05)", () => {
  describe("1. Luong SSE va Polling ton kho du phong", () => {
    test("Tao dung duong dan luong SSE va du phong inventory", () => {
      assert.ok(
        buildSeatStreamUrl("evt-123").endsWith("/events/evt-123/seats/stream"),
      );
      assert.ok(
        buildSeatInventoryUrl("evt-123").endsWith("/events/evt-123/inventory"),
      );
      assert.equal(DEFAULT_POLLING_INTERVAL_MS, 10_000);
    });

    test("Phan tich hop le du lieu seat_status_changed (ca khi backend khong gui zoneId) va bo qua du lieu hong", () => {
      const fromBackend = parseSeatStreamPayload(
        JSON.stringify({
          seatIds: ["s-1", "s-2"],
          status: "HELD",
          expiresAt: "2026-11-29T10:05:00.000Z",
        }),
      );
      assert.deepEqual(fromBackend, {
        seatIds: ["s-1", "s-2"],
        status: "HELD",
        expiresAt: "2026-11-29T10:05:00.000Z",
      });

      assert.equal(parseSeatStreamPayload("not-json"), null);
      assert.equal(
        parseSeatStreamPayload(
          JSON.stringify({ seatIds: ["s-1"], status: "INVALID" }),
        ),
        null,
      );
    });

    test("Cap nhat ban do trang thai ghe cho tung seatId khi nhan su kien SSE", () => {
      const held = applySeatStatusEvent(
        {},
        { seatIds: ["s-1", "s-2"], status: "HELD", expiresAt: null },
      );
      assert.deepEqual(held, { "s-1": "HELD", "s-2": "HELD" });

      const released = applySeatStatusEvent(held, {
        seatIds: ["s-1"],
        status: "AVAILABLE",
        expiresAt: null,
      });
      assert.deepEqual(released, { "s-1": "AVAILABLE", "s-2": "HELD" });
    });

    test("Phan tich dung phan hoi GET /events/:id/inventory theo cau truc data.items cua backend", () => {
      const snapshot = parseInventorySnapshot({
        success: true,
        data: {
          eventId: "11111111-1111-4111-8111-111111111111",
          items: [
            {
              ticketTypeId: "tt-vip",
              name: "VIP",
              price: "1500000.00",
              isSeated: true,
              capacity: 30,
              available: 12,
              held: 2,
              sold: 16,
              blocked: 0,
            },
            {
              ticketTypeId: "tt-ga",
              name: "GA",
              price: "600000.00",
              isSeated: false,
              capacity: 100,
              available: 0,
              held: 0,
              sold: 100,
              blocked: 0,
            },
          ],
          refreshedAt: "2026-11-29T10:00:00.000Z",
        },
      });
      assert.deepEqual(snapshot, { "tt-vip": 12, "tt-ga": 0 });
      assert.equal(parseInventorySnapshot({ data: { zones: [] } }), null);
    });

    test("Polling fallback dong bo so ve con lai truc tiep len danh sach hang ve", () => {
      const baseListings = [
        { id: "tt-vip", availableTickets: 20 },
        { id: "tt-ga", availableTickets: 15 },
      ];
      const synced = applyInventoryOverrides(baseListings, {
        "tt-vip": 12,
        "tt-ga": 0,
      });
      assert.deepEqual(synced, [
        { id: "tt-vip", availableTickets: 12 },
        { id: "tt-ga", availableTickets: 0 },
      ]);
      assert.equal(applyInventoryOverrides(baseListings, null), baseListings);
    });
  });

  describe("2. Mau Email ve HTML (ticket-email) theo giao dien Indigo moi", () => {
    const sampleData: TicketEmailData = {
      recipientName: "Tran Phu An",
      recipientEmail: "tranphuan686868@gmail.com",
      orderCode: "ORD-88412",
      ticketCode: "TH-88412-01",
      eventName: "Liveshow Am Nhac Mua Thu 2026",
      eventImage: "https://tickethub.vn/images/event.jpg",
      eventDate: "20/12/2026",
      eventTime: "20:00",
      eventVenue: "Nha hat Lon",
      eventAddress: "Ha Noi",
      zoneName: "VIP Bac",
      rowLabel: "Hang A",
      seatNumbers: "A-01, A-02",
      quantity: 2,
      totalPrice: 3600000,
      paymentMethod: "VNPay",
      paymentTime: "10:30 15/11/2026",
    };

    test("Dinh dang tien te VND trong email chuan xac", () => {
      const formatted = formatVndEmail(3600000);
      assert.ok(formatted.includes("3.600.000"));
    });

    test("Email HTML dung cau truc bang, MSO comments, mau Indigo va escape XSS", () => {
      const html = renderTicketEmailHtml({
        ...sampleData,
        recipientName: '<script>alert("x")</script>',
      });
      assert.ok(html.includes("<table"));
      assert.ok(html.includes("<!--[if mso]>"));
      assert.ok(html.includes("rgb(67, 56, 202)"));
      assert.ok(html.includes("/buyer/orders?order=ORD-88412"));
      assert.ok(html.includes(sampleData.orderCode));
      assert.ok(html.includes(sampleData.eventName));
      assert.equal(html.includes("<script"), false);
    });
  });
});

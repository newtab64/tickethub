import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { eq, and } from "drizzle-orm";
import { db } from "../src/database/db";
import { auditLog, tickets } from "../src/database/schema";
import { Ed25519QrTokenService } from "../src/contexts/ticketing/infrastructure/ed25519-qr-token.service";
import { events, eventStaff } from "../src/database/schema";

const API = process.env.UC08_API_URL ?? "http://127.0.0.1:4000";
const buyerToken = process.env.UC08_BUYER_TOKEN ?? "";
const staffToken = process.env.UC08_STAFF_TOKEN ?? "";
const load = (p: string) =>
  JSON.parse(readFileSync(resolve(__dirname, p), "utf8"));
type Fixture = {
  eventId: string;
  staffId: string;
  gateIds: string[];
  tickets: Record<string, string>;
};

let fixture: Fixture;
type PreparedData = {
  qrToken: string;
  qrExpiresAt: string;
  mismatchEventId: string;
  otherStaffToken: string;
  manualTicketCode: string;
  manualLast4: string;
};

let prepared: PreparedData;
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

test.beforeAll(() => {
  if (!buyerToken || !staffToken) {
    throw new Error("Set UC08_BUYER_TOKEN and UC08_STAFF_TOKEN");
  }

  if (!process.env.DATABASE_URL?.includes("/tickethub_uc08_test")) {
    throw new Error(
      "Set DATABASE_URL to tickethub_uc08_test for audit assertions",
    );
  }

  fixture = load("uc08-fixture.json") as Fixture;

  prepared = load(".uc08-final-data.json") as PreparedData;
});

test("TC04 - valid Ed25519 signature but mismatched event must be rejected", async ({
  request,
}) => {
  const ticketId = fixture.tickets.wrong_event;

  const [ticket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId))
    .limit(1);

  expect(ticket, "TC04 ticket must exist").toBeDefined();
  expect(ticket!.status, "TC04 requires a SOLD ticket").toBe("SOLD");

  const mismatchEventId = prepared.mismatchEventId;

  const [otherEvent] = await db
    .select()
    .from(events)
    .where(eq(events.id, mismatchEventId))
    .limit(1);

  expect(otherEvent?.status, "Mismatch event must be PUBLISHED").toBe(
    "PUBLISHED",
  );

  expect(mismatchEventId).not.toBe(ticket!.eventId);

  const [assignment] = await db
    .select()
    .from(eventStaff)
    .where(
      and(
        eq(eventStaff.eventId, mismatchEventId),
        eq(eventStaff.userId, fixture.staffId),
      ),
    )
    .limit(1);

  expect(assignment, "Staff must be assigned to mismatch event").toBeDefined();

  const qr = new Ed25519QrTokenService().sign({
    sub: ticket!.id,
    eventId: mismatchEventId,
    orderId: ticket!.orderId,
    userId: ticket!.userId,
  });

  expect(qr.expiresAt.getTime()).toBeGreaterThan(Date.now());

  const response = await request.post(`${API}/api/v1/gate/scan`, {
    headers: auth(staffToken),
    data: { qrToken: qr.token },
  });

  const body = await response.text();

  console.log("TC04 HTTP:", response.status());
  console.log("TC04 response:", body);

  expect(body).not.toContain("INVALID_QR_SIGNATURE");
  expect(body).not.toContain("STAFF_NOT_ASSIGNED_TO_EVENT");
  expect(body).not.toContain("EVENT_NOT_ACTIVE");

  expect(response.status(), body).toBe(404);
  expect(body).toContain("TICKET_NOT_FOUND");

  const [after] = await db
    .select({ status: tickets.status })
    .from(tickets)
    .where(eq(tickets.id, ticketId));

  expect(after?.status).toBe("SOLD");
});

test("TC16 - manual check-in succeeds and writes audit log", async ({
  request,
}) => {
  const response = await request.post(`${API}/api/v1/gate/lookup`, {
    headers: auth(staffToken),
    data: {
      eventId: fixture.eventId,
      ticketCode: prepared.manualTicketCode,
      phoneOrEmailLast4: prepared.manualLast4,
      reason: "UC08 QA automated manual check-in",
      gateId: fixture.gateIds[0],
    },
  });
  const body = await response.text();
  expect(response.status(), body).toBe(200);
  const data = JSON.parse(body);
  expect(data.status).toBe("CHECKED_IN");
  expect(data.method).toBe("MANUAL_LOOKUP");
  const auditRows = await db
    .select()
    .from(auditLog)
    .where(
      and(
        eq(auditLog.targetId, fixture.tickets.manual),
        eq(auditLog.action, "MANUAL_TICKET_CHECK_IN"),
      ),
    );
  expect(auditRows.length).toBeGreaterThan(0);
});

test("TC17 - unassigned GATE_STAFF denied", async ({ request }) => {
  const qr = await request.get(
    `${API}/api/v1/tickets/${fixture.tickets.ineligible}/qr`,
    {
      headers: auth(buyerToken),
    },
  );
  expect(qr.status(), await qr.text()).toBe(200);
  const { qrToken } = await qr.json();
  const response = await request.post(`${API}/api/v1/gate/scan`, {
    headers: auth(prepared.otherStaffToken),
    data: { qrToken, gateId: fixture.gateIds[0] },
  });
  expect(response.status(), await response.text()).toBe(403);
});

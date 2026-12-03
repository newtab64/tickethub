import { expiredQrToken } from "./helpers/qr-token";
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { JwtService } from "@nestjs/jwt";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { and, eq, inArray } from "drizzle-orm";
import type Redis from "ioredis";
import {
  EventStatus,
  OrderStatus,
  RefundPolicyType,
  TicketStatus,
  UserRole,
  UserStatus,
} from "@tickethub/shared";
import { AppModule } from "../src/app.module";
import { env } from "../src/config/env.config";
import { Ed25519QrTokenService } from "../src/contexts/ticketing/infrastructure/ed25519-qr-token.service";
import { db, sqlClient } from "../src/database/db";
import { REDIS_CLIENT } from "../src/database/redis.module";
import {
  auditLog,
  eventStaff,
  events,
  gates,
  orders,
  organizerProfiles,
  ticketTypes,
  tickets,
  users,
} from "../src/database/schema";

interface Actor {
  userId: string;
  email: string;
  role: UserRole;
}

describe("UC08: Gate Check-in & Dynamic QR API (HTTP)", () => {
  let app: NestFastifyApplication;
  let base = "";
  const jwt = new JwtService({ secret: env.JWT_SECRET });
  const qrSigner = new Ed25519QrTokenService();
  const stamp = `${Date.now()}-${randomUUID().slice(0, 6)}`;

  const createdUserIds: string[] = [];
  const createdProfileIds: string[] = [];
  const createdEventIds: string[] = [];
  const createdTicketTypeIds: string[] = [];
  const createdGateIds: string[] = [];
  const createdOrderIds: string[] = [];
  const createdTicketIds: string[] = [];

  let buyer!: Actor;
  let staff1!: Actor;
  let staff2!: Actor;
  let staff3!: Actor;
  let unassignedStaff!: Actor;
  let admin!: Actor;

  let eventAId = "";
  let eventBId = "";
  let gate1Id = "";
  let gate2Id = "";
  let gate3Id = "";

  let ticketValidId = "";
  let ticketDuplicateId = "";
  let ticketRace3Id = "";
  let ticketManualId = "";
  let ticketManualCode = "";
  let ticketMismatchId = "";
  let ticketSecurityId = "";
  let orderAId = "";

  async function requestHttp(
    path: string,
    method: "GET" | "POST",
    options?: {
      actor?: Actor;
      body?: Record<string, unknown>;
    },
  ) {
    const headers: Record<string, string> = {};
    if (options?.actor) {
      const token = await jwt.signAsync({
        sub: options.actor.userId,
        email: options.actor.email,
        role: options.actor.role,
        tokenType: "access",
      });
      headers.authorization = `Bearer ${token}`;
    }
    if (options?.body !== undefined) {
      headers["content-type"] = "application/json";
    }

    const res = await fetch(`${base}${path}`, {
      method,
      headers,
      body:
        options?.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(10_000),
    });
    const text = await res.text();
    let json: Record<string, unknown> | null;
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      json = null;
    }
    return { status: res.status, text, json };
  }

  async function fetchBuyerQr(ticketId: string): Promise<string> {
    const res = await requestHttp(`/tickets/${ticketId}/qr`, "GET", {
      actor: buyer,
    });
    assert.equal(res.status, 200, res.text);
    assert.equal(typeof res.json?.qrToken, "string");
    return res.json!.qrToken as string;
  }

  async function insertSoldTicket(
    ticketCode: string,
    ticketTypeId: string,
  ): Promise<string> {
    const [row] = await db
      .insert(tickets)
      .values({
        orderId: orderAId,
        userId: buyer.userId,
        eventId: eventAId,
        ticketTypeId,
        seatId: null,
        ticketCode,
        status: TicketStatus.SOLD,
      })
      .returning({ id: tickets.id });
    createdTicketIds.push(row!.id);
    return row!.id;
  }

  before(async () => {
    app = await NestFactory.create<NestFastifyApplication>(
      AppModule,
      new FastifyAdapter(),
      { logger: false },
    );
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;

    const insertedUsers = await db
      .insert(users)
      .values([
        {
          email: `uc08-http-org-${stamp}@tickethub.test`,
          fullName: "UC08 HTTP Organizer",
          passwordHash: "$argon2id$dummy",
          role: UserRole.ORGANIZER,
          status: UserStatus.ACTIVE,
        },
        {
          email: `uc08-http-buyer-${stamp}@tickethub.test`,
          phone: "0901236868",
          fullName: "UC08 HTTP Buyer",
          passwordHash: "$argon2id$dummy",
          role: UserRole.BUYER,
          status: UserStatus.ACTIVE,
        },
        {
          email: `uc08-http-staff1-${stamp}@tickethub.test`,
          fullName: "UC08 HTTP Staff 1",
          passwordHash: "$argon2id$dummy",
          role: UserRole.GATE_STAFF,
          status: UserStatus.ACTIVE,
        },
        {
          email: `uc08-http-staff2-${stamp}@tickethub.test`,
          fullName: "UC08 HTTP Staff 2",
          passwordHash: "$argon2id$dummy",
          role: UserRole.GATE_STAFF,
          status: UserStatus.ACTIVE,
        },
        {
          email: `uc08-http-staff3-${stamp}@tickethub.test`,
          fullName: "UC08 HTTP Staff 3",
          passwordHash: "$argon2id$dummy",
          role: UserRole.GATE_STAFF,
          status: UserStatus.ACTIVE,
        },
        {
          email: `uc08-http-unassigned-${stamp}@tickethub.test`,
          fullName: "UC08 HTTP Unassigned Staff",
          passwordHash: "$argon2id$dummy",
          role: UserRole.GATE_STAFF,
          status: UserStatus.ACTIVE,
        },
        {
          email: `uc08-http-admin-${stamp}@tickethub.test`,
          fullName: "UC08 HTTP Admin",
          passwordHash: "$argon2id$dummy",
          role: UserRole.ADMIN,
          status: UserStatus.ACTIVE,
        },
      ])
      .returning();

    for (const row of insertedUsers) createdUserIds.push(row.id);

    const orgRow = insertedUsers[0]!;
    const buyerRow = insertedUsers[1]!;
    const s1Row = insertedUsers[2]!;
    const s2Row = insertedUsers[3]!;
    const s3Row = insertedUsers[4]!;
    const sUnRow = insertedUsers[5]!;
    const admRow = insertedUsers[6]!;

    buyer = {
      userId: buyerRow.id,
      email: buyerRow.email,
      role: UserRole.BUYER,
    };
    staff1 = {
      userId: s1Row.id,
      email: s1Row.email,
      role: UserRole.GATE_STAFF,
    };
    staff2 = {
      userId: s2Row.id,
      email: s2Row.email,
      role: UserRole.GATE_STAFF,
    };
    staff3 = {
      userId: s3Row.id,
      email: s3Row.email,
      role: UserRole.GATE_STAFF,
    };
    unassignedStaff = {
      userId: sUnRow.id,
      email: sUnRow.email,
      role: UserRole.GATE_STAFF,
    };
    admin = { userId: admRow.id, email: admRow.email, role: UserRole.ADMIN };

    const [profile] = await db
      .insert(organizerProfiles)
      .values({
        userId: orgRow.id,
        organizationName: "UC08 HTTP Test Org",
        taxCode: `U8${String(Date.now()).slice(-8)}`,
        businessLicenseUrl: "https://cdn.tickethub.vn/license.pdf",
        representativeName: "Dai Dien UC08",
      })
      .returning({ id: organizerProfiles.id });
    createdProfileIds.push(profile!.id);

    const now = Date.now();
    const startTime = new Date(now + 30 * 60_000);
    const endTime = new Date(now + 4 * 3600_000);
    const gateOpeningTime = new Date(now - 2 * 3600_000);

    const insertedEvents = await db
      .insert(events)
      .values([
        {
          organizerId: profile!.id,
          title: `UC08 HTTP Event A ${stamp}`,
          slug: `uc08-http-a-${stamp}`,
          description: "Su kien A kiem thu HTTP cong soat ve",
          category: "CONCERT",
          bannerUrl: "https://cdn.tickethub.vn/banner-a.webp",
          venueName: "San Van Dong My Dinh",
          venueAddress: "Ha Noi",
          city: "Ha Noi",
          startTime,
          endTime,
          gateOpeningTime,
          status: EventStatus.PUBLISHED,
          refundPolicyType: RefundPolicyType.FLEXIBLE,
        },
        {
          organizerId: profile!.id,
          title: `UC08 HTTP Event B ${stamp}`,
          slug: `uc08-http-b-${stamp}`,
          description: "Su kien B kiem thu sai su kien",
          category: "CONCERT",
          bannerUrl: "https://cdn.tickethub.vn/banner-b.webp",
          venueName: "Nha Thi Dau Phu Tho",
          venueAddress: "TP.HCM",
          city: "TP. Ho Chi Minh",
          startTime,
          endTime,
          gateOpeningTime,
          status: EventStatus.PUBLISHED,
          refundPolicyType: RefundPolicyType.FLEXIBLE,
        },
      ])
      .returning({ id: events.id });

    eventAId = insertedEvents[0]!.id;
    eventBId = insertedEvents[1]!.id;
    createdEventIds.push(eventAId, eventBId);

    const insertedGates = await db
      .insert(gates)
      .values([
        { eventId: eventAId, gateCode: `G1-${stamp}`, name: "Cong 1" },
        { eventId: eventAId, gateCode: `G2-${stamp}`, name: "Cong 2" },
        { eventId: eventAId, gateCode: `G3-${stamp}`, name: "Cong 3" },
      ])
      .returning({ id: gates.id });

    gate1Id = insertedGates[0]!.id;
    gate2Id = insertedGates[1]!.id;
    gate3Id = insertedGates[2]!.id;
    createdGateIds.push(gate1Id, gate2Id, gate3Id);

    await db.insert(eventStaff).values([
      {
        eventId: eventAId,
        userId: staff1.userId,
        gateId: gate1Id,
        staffRole: "GATE_SCANNER",
      },
      {
        eventId: eventAId,
        userId: staff2.userId,
        gateId: gate2Id,
        staffRole: "GATE_SCANNER",
      },
      {
        eventId: eventAId,
        userId: staff3.userId,
        gateId: gate3Id,
        staffRole: "GATE_SCANNER",
      },
      {
        eventId: eventBId,
        userId: staff1.userId,
        gateId: null,
        staffRole: "GATE_SCANNER",
      },
    ]);

    const [ttA] = await db
      .insert(ticketTypes)
      .values({
        eventId: eventAId,
        name: "GA Fanzone",
        price: "500000.00",
        capacity: 100,
        isSeated: false,
        saleStartTime: gateOpeningTime,
        saleEndTime: endTime,
      })
      .returning({ id: ticketTypes.id });
    createdTicketTypeIds.push(ttA!.id);

    const [orderA] = await db
      .insert(orders)
      .values({
        orderCode: `U8H${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`,
        userId: buyer.userId,
        eventId: eventAId,
        totalAmount: "3000000.00",
        discountAmount: "0.00",
        finalAmount: "3000000.00",
        status: OrderStatus.PAID,
        paidAt: new Date(now),
        expiresAt: new Date(now + 60 * 60_000),
      })
      .returning({ id: orders.id });
    orderAId = orderA!.id;
    createdOrderIds.push(orderAId);

    const codePrefix = randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
    ticketValidId = await insertSoldTicket(`U8V${codePrefix}`, ttA!.id);
    ticketDuplicateId = await insertSoldTicket(`U8D${codePrefix}`, ttA!.id);
    ticketRace3Id = await insertSoldTicket(`U8R${codePrefix}`, ttA!.id);
    ticketManualCode = `U8M${codePrefix}`;
    ticketManualId = await insertSoldTicket(ticketManualCode, ttA!.id);
    ticketMismatchId = await insertSoldTicket(`U8X${codePrefix}`, ttA!.id);
    ticketSecurityId = await insertSoldTicket(`U8S${codePrefix}`, ttA!.id);
  });

  after(async () => {
    try {
      // audit_log va gate_checkin_logs deu bat bien (append-only, khong co FK) nen khong xoa.
      if (createdTicketIds.length > 0) {
        await db.delete(tickets).where(inArray(tickets.id, createdTicketIds));
      }
      if (createdOrderIds.length > 0) {
        await db.delete(orders).where(inArray(orders.id, createdOrderIds));
      }
      if (createdTicketTypeIds.length > 0) {
        await db
          .delete(ticketTypes)
          .where(inArray(ticketTypes.id, createdTicketTypeIds));
      }
      if (createdEventIds.length > 0) {
        await db
          .delete(eventStaff)
          .where(inArray(eventStaff.eventId, createdEventIds));
        await db.delete(gates).where(inArray(gates.eventId, createdEventIds));
        await db.delete(events).where(inArray(events.id, createdEventIds));
      }
      if (createdProfileIds.length > 0) {
        await db
          .delete(organizerProfiles)
          .where(inArray(organizerProfiles.id, createdProfileIds));
      }
      if (createdUserIds.length > 0) {
        await db.delete(users).where(inArray(users.id, createdUserIds));
      }
    } finally {
      const redis = app.get<Redis>(REDIS_CLIENT);
      await app.close();
      await redis.quit();
      await sqlClient.end();
    }
  });

  it("enforces authentication and role-based access over HTTP", async () => {
    const qrToken = await fetchBuyerQr(ticketSecurityId);

    const anonScan = await requestHttp("/gate/scan", "POST", {
      body: { qrToken, gateId: gate1Id },
    });
    assert.equal(anonScan.status, 401);

    const buyerScan = await requestHttp("/gate/scan", "POST", {
      actor: buyer,
      body: { qrToken, gateId: gate1Id },
    });
    assert.equal(buyerScan.status, 403);

    const staffQr = await requestHttp(
      `/tickets/${ticketSecurityId}/qr`,
      "GET",
      {
        actor: staff1,
      },
    );
    assert.equal(staffQr.status, 403);

    const unassignedScan = await requestHttp("/gate/scan", "POST", {
      actor: unassignedStaff,
      body: { qrToken, gateId: gate1Id },
    });
    assert.equal(unassignedScan.status, 403);
  });

  it("rejects malformed payloads and unknown gateId over HTTP", async () => {
    const qrToken = await fetchBuyerQr(ticketSecurityId);

    const badGateFormat = await requestHttp("/gate/scan", "POST", {
      actor: staff1,
      body: { qrToken, gateId: "not-a-uuid" },
    });
    assert.equal(badGateFormat.status, 400);

    const missingToken = await requestHttp("/gate/scan", "POST", {
      actor: staff1,
      body: { gateId: gate1Id },
    });
    assert.equal(missingToken.status, 400);

    // ADMIN khong bi gioi han cong cu the, giup kiem tra validation gateId khong ton tai
    const unknownGate = await requestHttp("/gate/scan", "POST", {
      actor: admin,
      body: { qrToken, gateId: randomUUID() },
    });
    assert.equal(unknownGate.status, 400);
    assert.match(unknownGate.text, /INVALID_GATE_ID/);

    const badLookup = await requestHttp("/gate/lookup", "POST", {
      actor: staff1,
      body: {
        eventId: "invalid-event-id",
        ticketCode: "",
        phoneOrEmailLast4: "12",
        reason: "",
      },
    });
    assert.equal(badLookup.status, 400);
  });

  it("checks in valid QR, rejects duplicate, forged signature, expired QR, and event mismatch", async () => {
    const validQr = await fetchBuyerQr(ticketValidId);
    const validRes = await requestHttp("/gate/scan", "POST", {
      actor: staff1,
      body: { qrToken: validQr, gateId: gate1Id },
    });
    assert.equal(validRes.status, 200, validRes.text);
    assert.equal(validRes.json?.status, TicketStatus.CHECKED_IN);
    assert.equal(validRes.json?.ticketId, ticketValidId);
    assert.equal(validRes.json?.gateId, gate1Id);

    const dupQr = await fetchBuyerQr(ticketDuplicateId);
    const firstUse = await requestHttp("/gate/scan", "POST", {
      actor: staff1,
      body: { qrToken: dupQr, gateId: gate1Id },
    });
    assert.equal(firstUse.status, 200, firstUse.text);

    const secondUse = await requestHttp("/gate/scan", "POST", {
      actor: staff1,
      body: { qrToken: dupQr, gateId: gate1Id },
    });
    assert.equal(secondUse.status, 409, secondUse.text);
    assert.match(secondUse.text, /TICKET_ALREADY_USED/);

    const parts = (await fetchBuyerQr(ticketSecurityId)).split(".");
    assert.equal(parts.length, 3);
    const sig = parts[2]!;
    parts[2] = (sig[0] === "A" ? "B" : "A") + sig.slice(1);
    const forgedRes = await requestHttp("/gate/scan", "POST", {
      actor: staff1,
      body: { qrToken: parts.join("."), gateId: gate1Id },
    });
    assert.equal(forgedRes.status, 400, forgedRes.text);

    const expiredToken = expiredQrToken(qrSigner, {
      sub: ticketSecurityId,
      eventId: eventAId,
      orderId: orderAId,
      userId: buyer.userId,
      issuedAtSecondsAgo: 45,
    });
    const expiredRes = await requestHttp("/gate/scan", "POST", {
      actor: staff1,
      body: { qrToken: expiredToken, gateId: gate1Id },
    });
    assert.equal(expiredRes.status, 400, expiredRes.text);
    assert.match(expiredRes.text, /QR_TOKEN_EXPIRED/);

    const mismatchToken = qrSigner.sign({
      sub: ticketMismatchId,
      eventId: eventBId,
      orderId: orderAId,
      userId: buyer.userId,
    }).token;
    const mismatchRes = await requestHttp("/gate/scan", "POST", {
      actor: staff1,
      body: { qrToken: mismatchToken },
    });
    assert.equal(mismatchRes.status, 404, mismatchRes.text);
    assert.match(mismatchRes.text, /TICKET_NOT_FOUND/);

    const [afterMismatch] = await db
      .select({ status: tickets.status })
      .from(tickets)
      .where(eq(tickets.id, ticketMismatchId));
    assert.equal(afterMismatch?.status, TicketStatus.SOLD);
  });

  it("allows only one winner when 3 gates scan the same ticket concurrently over HTTP", async () => {
    const raceQr = await fetchBuyerQr(ticketRace3Id);
    const results = await Promise.all([
      requestHttp("/gate/scan", "POST", {
        actor: staff1,
        body: { qrToken: raceQr, gateId: gate1Id },
      }),
      requestHttp("/gate/scan", "POST", {
        actor: staff2,
        body: { qrToken: raceQr, gateId: gate2Id },
      }),
      requestHttp("/gate/scan", "POST", {
        actor: staff3,
        body: { qrToken: raceQr, gateId: gate3Id },
      }),
    ]);

    const statuses = results.map((r) => r.status);
    assert.equal(
      statuses.filter((s) => s === 200).length,
      1,
      `Expected 1 winner, got ${statuses.join(",")}`,
    );
    assert.equal(
      statuses.filter((s) => s === 409).length,
      2,
      `Expected 2 conflicts, got ${statuses.join(",")}`,
    );
  });

  it("checks in via manual lookup fallback and persists audit log", async () => {
    const res = await requestHttp("/gate/lookup", "POST", {
      actor: staff1,
      body: {
        eventId: eventAId,
        ticketCode: ticketManualCode,
        phoneOrEmailLast4: "6868",
        reason: "Khach het pin dien thoai tai cong",
        gateId: gate1Id,
      },
    });
    assert.equal(res.status, 200, res.text);
    assert.equal(res.json?.status, TicketStatus.CHECKED_IN);
    assert.equal(res.json?.method, "MANUAL_LOOKUP");

    const audits = await db
      .select()
      .from(auditLog)
      .where(
        and(
          eq(auditLog.targetId, ticketManualId),
          eq(auditLog.action, "MANUAL_TICKET_CHECK_IN"),
        ),
      );
    assert.ok(audits.length > 0, "Manual check-in must record audit log");
  });
});

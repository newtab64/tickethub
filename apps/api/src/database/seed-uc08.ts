/**
 * UC08 local-only fixture. Run ONLY against an isolated development/test DB.
 * From apps/api: UC08_FIXTURE_CONFIRM=YES pnpm exec tsx src/database/seed-uc08.ts
 */
import { randomBytes } from "node:crypto";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { and, eq } from "drizzle-orm";
import { db, sqlClient } from "./db";
import {
  users,
  events,
  gates,
  eventStaff,
  orders,
  tickets,
  ticketTypes,
} from "./schema";
import {
  EventStatus,
  OrderStatus,
  TicketStatus,
  UserRole,
} from "@tickethub/shared";

async function main() {
  const url = process.env.DATABASE_URL;

  if (process.env.UC08_FIXTURE_CONFIRM !== "YES") {
    throw new Error("Set UC08_FIXTURE_CONFIRM=YES");
  }

  if (!url) {
    throw new Error("DATABASE_URL is required");
  }

  const target = new URL(url);

  if (
    !["localhost", "127.0.0.1"].includes(target.hostname) ||
    target.pathname !== "/tickethub_uc08_test"
  ) {
    throw new Error("UC08 fixture must use local tickethub_uc08_test only");
  }

  const out = resolve(process.cwd(), "test", "uc08-fixture.json");

  if (existsSync(out)) {
    throw new Error("UC08 fixture already exists. Refusing to seed again.");
  }
  const [buyer] = await db
    .select()
    .from(users)
    .where(eq(users.email, "buyer@tickethub.vn"))
    .limit(1);
  const [staff] = await db
    .select()
    .from(users)
    .where(eq(users.email, "staff@tickethub.vn"))
    .limit(1);
  if (
    !buyer ||
    buyer.role !== UserRole.BUYER ||
    !staff ||
    staff.role !== UserRole.GATE_STAFF
  ) {
    throw new Error(
      "Run regular seed first; Buyer and Gate Staff are required",
    );
  }

  const published = await db
    .select()
    .from(events)
    .where(eq(events.status, EventStatus.PUBLISHED));
  let fixtureEvent: (typeof published)[number] | undefined;
  let gaType: typeof ticketTypes.$inferSelect | undefined;
  for (const candidate of published) {
    const [type] = await db
      .select()
      .from(ticketTypes)
      .where(
        and(
          eq(ticketTypes.eventId, candidate.id),
          eq(ticketTypes.isSeated, false),
        ),
      )
      .limit(1);
    const [assignment] = await db
      .select()
      .from(eventStaff)
      .where(
        and(
          eq(eventStaff.eventId, candidate.id),
          eq(eventStaff.userId, staff.id),
        ),
      )
      .limit(1);
    if (type && assignment) {
      fixtureEvent = candidate;
      gaType = type;
      break;
    }
  }
  if (!fixtureEvent || !gaType) {
    throw new Error(
      "Need a PUBLISHED event with GA ticket type and staff assignment",
    );
  }
  const eventId = fixtureEvent.id;
  const existingGates = await db
    .select()
    .from(gates)
    .where(eq(gates.eventId, eventId));
  const gateIds = existingGates.map((gate) => gate.id);
  while (gateIds.length < 3) {
    const [added] = await db
      .insert(gates)
      .values({
        eventId,
        name: `UC08 Test Gate ${gateIds.length + 1}`,
        locationDesc: "Only for local UC08 testing",
      })
      .returning({ id: gates.id });
    if (!added) throw new Error("Could not insert test gate");
    gateIds.push(added.id);
  }

  const names = [
    "valid",
    "duplicate",
    "expired",
    "screenshot",
    "bad_signature",
    "wrong_event",
    "race2",
    "race3",
    "manual",
    "ineligible",
  ] as const;
  const unique = randomBytes(6).toString("hex").toUpperCase();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 60 * 60_000);
  const ticketMap: Record<string, string> = {};
  await db.transaction(async (tx) => {
    for (let i = 0; i < names.length; i++) {
      const name = names[i]!;
      const suffix = `${unique}${i.toString().padStart(2, "0")}`;
      const [order] = await tx
        .insert(orders)
        .values({
          orderCode: `UC08O${suffix}`,
          userId: buyer.id,
          eventId,
          totalAmount: gaType!.price,
          finalAmount: gaType!.price,
          status: OrderStatus.PAID,
          paidAt: now,
          expiresAt,
        })
        .returning({ id: orders.id });
      if (!order) throw new Error(`Could not create order ${name}`);
      const [ticket] = await tx
        .insert(tickets)
        .values({
          ticketCode: `UC08T${suffix}`,
          orderId: order.id,
          userId: buyer.id,
          eventId,
          ticketTypeId: gaType!.id,
          seatId: null,
          status: TicketStatus.SOLD,
        })
        .returning({ id: tickets.id });
      if (!ticket) throw new Error(`Could not create ticket ${name}`);
      ticketMap[name] = ticket.id;
    }
  });
  const fixture = {
    eventId,
    buyerId: buyer.id,
    staffId: staff.id,
    gateIds: gateIds.slice(0, 3),
    tickets: ticketMap,
  };

  mkdirSync(resolve(process.cwd(), "test"), {
    recursive: true,
  });

  writeFileSync(out, JSON.stringify(fixture, null, 2));

  process.stdout.write(`Fixture written to ${out}\n`);
}

main()
  .catch((error) => {
    process.stderr.write(`${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sqlClient.end();
  });

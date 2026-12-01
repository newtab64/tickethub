/** UC08 QA fixture. Run only against isolated local tickethub_uc08_test. */
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { eq } from "drizzle-orm";
import { JwtService } from "@nestjs/jwt";
import { EventStatus, UserRole, UserStatus } from "@tickethub/shared";
import { env } from "../src/config/env.config";
import { db, sqlClient } from "../src/database/db";
import { events, eventStaff, tickets, users } from "../src/database/schema";
import { Ed25519QrTokenService } from "../src/contexts/ticketing/infrastructure/ed25519-qr-token.service";
import { readFileSync } from "node:fs";

type Fixture = {
  eventId: string;
  buyerId: string;
  staffId: string;
  gateIds: string[];
  tickets: Record<string, string>;
};

async function main() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl || process.env.UC08_FIXTURE_CONFIRM !== "YES")
    throw new Error("Set DATABASE_URL and UC08_FIXTURE_CONFIRM=YES");
  const url = new URL(dbUrl);
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.pathname !== "/tickethub_uc08_test"
  ) {
    throw new Error(
      "Refusing to alter anything outside local tickethub_uc08_test",
    );
  }
  const output = resolve(process.cwd(), "test", ".uc08-final-data.json");

  if (existsSync(output)) {
    throw new Error(
      "UC08 final data already exists. Refusing to prepare again.",
    );
  }

  const fixture = JSON.parse(
    readFileSync(resolve(process.cwd(), "test", "uc08-fixture.json"), "utf8"),
  ) as Fixture;

  const wrongEventTicketId = fixture.tickets.wrong_event;
  const manualTicketId = fixture.tickets.manual;

  if (!wrongEventTicketId || !manualTicketId) {
    throw new Error("Missing wrong_event or manual ticket in UC08 fixture");
  }

  const [sourceEvent] = await db
    .select()
    .from(events)
    .where(eq(events.id, fixture.eventId))
    .limit(1);

  const [wrongEventTicket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, wrongEventTicketId))
    .limit(1);

  const [manualTicket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, manualTicketId))
    .limit(1);

  const [buyer] = await db
    .select()
    .from(users)
    .where(eq(users.id, fixture.buyerId))
    .limit(1);

  const [staff] = await db
    .select()
    .from(users)
    .where(eq(users.id, fixture.staffId))
    .limit(1);

  if (
    !sourceEvent ||
    sourceEvent.status !== EventStatus.PUBLISHED ||
    !wrongEventTicket ||
    !manualTicket ||
    !buyer ||
    !staff
  ) {
    throw new Error("Fixture missing event, ticket or user");
  }
  if (wrongEventTicket.status !== "SOLD" || manualTicket.status !== "SOLD") {
    throw new Error(
      "wrong_event and manual must still be SOLD; create fresh fixture before rerunning",
    );
  }

  const eventId = randomUUID();
  const suffix = eventId.slice(0, 8);
  await db.insert(events).values({
    ...sourceEvent,
    id: eventId,
    slug: `uc08-qa-mismatch-${suffix}`,
    title: `${sourceEvent.title} [UC08 QA ${suffix}]`,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  await db
    .insert(eventStaff)
    .values({ eventId, userId: staff.id, staffRole: "GATE_SCANNER" });

  const qr = new Ed25519QrTokenService().sign({
    sub: wrongEventTicket.id,
    eventId,
    orderId: wrongEventTicket.orderId,
    userId: wrongEventTicket.userId,
  });

  // A real GATE_STAFF identity without eventStaff assignment, using the seed password hash.
  const otherStaffEmail = `uc08-unassigned-${suffix}@tickethub.test`;
  const [otherStaff] = await db
    .insert(users)
    .values({
      email: otherStaffEmail,
      passwordHash: staff.passwordHash,
      fullName: "UC08 Unassigned Gate Staff",
      role: UserRole.GATE_STAFF,
      status: UserStatus.ACTIVE,
      failedLoginAttempts: 0,
    })
    .returning({ id: users.id });
  if (!otherStaff) throw new Error("Could not insert unassigned Gate Staff");
  const otherStaffToken = await new JwtService().signAsync(
    {
      sub: otherStaff.id,
      email: otherStaffEmail,
      role: UserRole.GATE_STAFF,
      tokenType: "access",
    },
    { secret: env.JWT_SECRET, expiresIn: 900 },
  );

  const email = buyer.email.toLowerCase();
  const local = email.split("@")[0] ?? "";
  const phoneLast4 = buyer.phone?.replace(/\D/g, "").slice(-4);
  const last4 = phoneLast4?.length === 4 ? phoneLast4 : local.slice(-4);
  if (last4.length !== 4)
    throw new Error("No valid 4-character buyer verification suffix");

  mkdirSync(resolve(process.cwd(), "test"), { recursive: true });
  writeFileSync(
    output,
    JSON.stringify(
      {
        qrToken: qr.token,
        qrExpiresAt: qr.expiresAt.toISOString(),
        mismatchEventId: eventId,
        otherStaffToken,
        manualTicketCode: manualTicket.ticketCode,
        manualLast4: last4,
      },
      null,
      2,
    ),
  );
  console.log(`Prepared TC04, TC16, TC17 test data: ${output}`);
  console.log(
    "Run tests immediately; QR and JWT expire. Do not commit .uc08-final-data.json.",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sqlClient.end();
  });

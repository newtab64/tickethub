import { expect, test, type APIRequestContext } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const baseURL = process.env.UC08_API_URL ?? "http://127.0.0.1:4000";
const buyerToken = process.env.UC08_BUYER_TOKEN;
const staffToken = process.env.UC08_STAFF_TOKEN ?? "";
type Fixture = {
  eventId: string;
  gateIds: string[];
  tickets: Record<string, string>;
};

function loadFixture(): Fixture {
  return JSON.parse(readFileSync(resolve(__dirname, "uc08-fixture.json"), "utf8")) as Fixture;
}

async function issueQr(request: import("@playwright/test").APIRequestContext, ticketId: string) {
  const response = await request.get(`${baseURL}/api/v1/tickets/${ticketId}/qr`, {
    headers: { Authorization: `Bearer ${buyerToken}` },
  });
  expect(response.status(), await response.text()).toBe(200);
  const body = await response.json();
  expect(typeof body.qrToken).toBe("string");
  return body.qrToken as string;
}

async function scan(
  request: APIRequestContext,
  qrToken: string,
  gateId: string,
  token: string = staffToken
) {
  return request.post(`${baseURL}/api/v1/gate/scan`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    data: { qrToken, gateId },
  });
}

test.beforeAll(() => {
  if (!buyerToken || !staffToken) {
    throw new Error("Set UC08_BUYER_TOKEN and UC08_STAFF_TOKEN (JWTs) before running UC08 tests");
  }
});

test.describe.configure({ mode: "serial" });

test("TC01 valid QR checks in once", async ({ request }) => {
  const f = loadFixture();
  const qr = await issueQr(request, f.tickets.valid!);
  const response = await scan(request, qr, f.gateIds[0]!);
  expect(response.status(), await response.text()).toBe(200);
  const body = await response.json();
  expect(body.status).toBe("CHECKED_IN");
  expect(body.ticketId).toBe(f.tickets.valid);
  expect(body.gateId).toBe(f.gateIds[0]);
  expect(body.checkedInAt).toBeTruthy();
});

test("TC02 used QR is rejected", async ({ request }) => {
  const f = loadFixture();
  const qr = await issueQr(request, f.tickets.duplicate!);
  expect((await scan(request, qr, f.gateIds[0]!)).status()).toBe(200);
  const again = await scan(request, qr, f.gateIds[0]!);
  expect(again.status(), await again.text()).toBe(409);
  expect(await again.text()).toContain("TICKET_ALREADY_USED");
});


for (const gatesCount of [2, 3]) {
  test(
    `TC${gatesCount === 2 ? "09" : "10"} ${gatesCount} gates race for one ticket`,
    async ({ request }) => {
      const f = loadFixture();

      const gateTokens = [
        staffToken,
        process.env.UC08_GATE_B_TOKEN,
        process.env.UC08_GATE_C_TOKEN,
      ].slice(0, gatesCount);

      expect(
        gateTokens.every((token) => Boolean(token)),
        "Missing Gate Staff JWT for concurrency test"
      ).toBe(true);

      const ticketId = f.tickets[`race${gatesCount}`]!;
      const qr = await issueQr(request, ticketId);

      const responses = await Promise.all(
        f.gateIds.slice(0, gatesCount).map((gateId, index) =>
          scan(request, qr, gateId, gateTokens[index]!)
        )
      );

      const statuses = responses.map((response) => response.status());

      expect(statuses.filter((code) => code === 200)).toHaveLength(1);

      expect(statuses.filter((code) => code === 409)).toHaveLength(
        gatesCount - 1
      );

      const winner = responses[statuses.indexOf(200)]!;
      const data = await winner.json();

      expect(data.ticketId).toBe(ticketId);
      expect(f.gateIds.slice(0, gatesCount)).toContain(data.gateId);
    }
  );
}


test("TC05 forged QR signature rejected", async ({ request }) => {
  const f = loadFixture();
  const qr = await issueQr(request, f.tickets.bad_signature!);
  const segments = qr.split(".");
  expect(segments).toHaveLength(3);
  const signature = segments[2]!;
  segments[2] = (signature[0] === "A" ? "B" : "A") + signature.slice(1);
  const response = await scan(request, segments.join("."), f.gateIds[0]!);
  expect(response.status(), await response.text()).toBe(400);
});

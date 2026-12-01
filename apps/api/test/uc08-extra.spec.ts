
import { test, expect, type APIRequestContext } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";

const API = process.env.UC08_API_URL ?? "http://127.0.0.1:4000";
const buyerToken = process.env.UC08_BUYER_TOKEN;
const staffToken = process.env.UC08_STAFF_TOKEN;
const adminToken = process.env.UC08_ADMIN_TOKEN;

type Fixture = {
    eventId: string;
    gateIds: string[];
    tickets: Record<string, string>;
};

function loadFixture(): Fixture {
    return JSON.parse(
        readFileSync(resolve(__dirname, "uc08-fixture.json"), "utf8")
    ) as Fixture;
}

function auth(token: string) {
    return { Authorization: `Bearer ${token}` };
}

async function getAvailableQr(request: APIRequestContext) {
    const fixture = loadFixture();

    for (const ticketId of Object.values(fixture.tickets)) {
        const response = await request.get(
            `${API}/api/v1/tickets/${ticketId}/qr`,
            { headers: auth(buyerToken!) }
        );

        if (response.status() === 200) {
            const body = await response.json();

            if (typeof body.qrToken === "string") {
                return {
                    ticketId,
                    qrToken: body.qrToken as string,
                };
            }
        }
    }

    throw new Error(
        "Khong tim thay ve SOLD. Kiem tra fixture va database UC08."
    );
}

async function scan(
    request: APIRequestContext,
    token: string,
    qrToken: string,
    gateId: string
) {
    return request.post(`${API}/api/v1/gate/scan`, {
        headers: auth(token),
        data: { qrToken, gateId },
    });
}

test.beforeAll(() => {
    if (!buyerToken || !staffToken) {
        throw new Error(
            "Can UC08_BUYER_TOKEN va UC08_STAFF_TOKEN."
        );
    }
});

test.describe("UC08 - Additional API tests", () => {
    test.describe.configure({ mode: "serial" });

    test("TC03 - Expired QR must be rejected", async ({ request }) => {
        test.setTimeout(60000);

        const fixture = loadFixture();
        const { qrToken } = await getAvailableQr(request);

        await new Promise((resolve) => setTimeout(resolve, 40000));

        const response = await scan(
            request,
            staffToken!,
            qrToken,
            fixture.gateIds[0]
        );

        expect(response.status(), await response.text()).toBe(400);
    });

    test("TC06 - Scan without authentication", async ({ request }) => {
        const fixture = loadFixture();
        const { qrToken } = await getAvailableQr(request);

        const response = await request.post(`${API}/api/v1/gate/scan`, {
            data: {
                qrToken,
                gateId: fixture.gateIds[0],
            },
        });

        expect(response.status(), await response.text()).toBe(401);
    });

    test("TC07 - Buyer cannot act as Gate Staff", async ({ request }) => {
        const fixture = loadFixture();
        const { qrToken } = await getAvailableQr(request);

        const response = await scan(
            request,
            buyerToken!,
            qrToken,
            fixture.gateIds[0]
        );

        expect(response.status(), await response.text()).toBe(403);
    });

    test("TC11 - Invalid gateId format", async ({ request }) => {
        const { qrToken } = await getAvailableQr(request);

        const response = await scan(
            request,
            staffToken!,
            qrToken,
            "invalid-gate-id"
        );

        expect(response.status(), await response.text()).toBe(400);
    });

    test("TC12 - Missing qrToken", async ({ request }) => {
        const fixture = loadFixture();

        const response = await request.post(`${API}/api/v1/gate/scan`, {
            headers: auth(staffToken!),
            data: {
                gateId: fixture.gateIds[0],
            },
        });

        expect(response.status(), await response.text()).toBe(400);
    });

    test("TC13 - Gate Staff cannot issue Buyer QR", async ({ request }) => {
        const { ticketId } = await getAvailableQr(request);

        const response = await request.get(
            `${API}/api/v1/tickets/${ticketId}/qr`,
            { headers: auth(staffToken!) }
        );

        expect(response.status(), await response.text()).toBe(403);
    });


    test("TC14 - Unknown gateId must be rejected", async ({ request }) => {
        const { qrToken } = await getAvailableQr(request);

        if (!adminToken) {
            throw new Error("Missing UC08_ADMIN_TOKEN");
        }

        // ADMIN khong bi gioi han phan cong vao mot cong cu the.
        // Nho vay test se kiem tra duoc gateId khong ton tai.
        const response = await scan(
            request,
            adminToken,
            qrToken,
            randomUUID()
        );

        const body = await response.text();

        expect(response.status(), body).toBe(400);
        expect(body).toContain("INVALID_GATE_ID");
    });


    test("TC15 - Manual lookup rejects invalid body", async ({ request }) => {
        const response = await request.post(
            `${API}/api/v1/gate/lookup`,
            {
                headers: auth(staffToken!),
                data: {
                    eventId: "invalid-event-id",
                    ticketCode: "",
                    phoneOrEmailLast4: "12",
                    reason: "",
                },
            }
        );

        expect(response.status(), await response.text()).toBe(400);
    });
});

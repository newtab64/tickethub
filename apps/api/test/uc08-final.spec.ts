import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const API = process.env.UC08_API_URL ?? "http://127.0.0.1:4000";

type Fixture = {
    eventId: string;
    gateIds: string[];
    tickets: Record<string, string>;
};

function loadFixture(): Fixture {
    return JSON.parse(
        readFileSync(
            resolve(__dirname, "uc08-fixture.json"),
            "utf8"
        )
    ) as Fixture;
}

const headers = (token: string) => ({
    Authorization: `Bearer ${token}`,
});

test.describe("UC08 - Final coverage", () => {

    test("TC18 - QR rejected immediately after expiration", async ({ request }) => {
        test.setTimeout(60000);

        const buyerToken = process.env.UC08_BUYER_TOKEN;
        const staffToken = process.env.UC08_STAFF_TOKEN;

        if (!buyerToken || !staffToken) {
            throw new Error(
                "Missing UC08_BUYER_TOKEN or UC08_STAFF_TOKEN"
            );
        }

        const fixture = loadFixture();
        const ticketId = fixture.tickets.screenshot;

        if (!ticketId) {
            throw new Error("Missing screenshot ticket in fixture");
        }

        const qrResponse = await request.get(
            `${API}/api/v1/tickets/${ticketId}/qr`,
            { headers: headers(buyerToken) }
        );

        expect(
            qrResponse.status(),
            await qrResponse.text()
        ).toBe(200);

        const { qrToken, expiresAt } = await qrResponse.json();

        const delay = Math.max(
            0,
            new Date(expiresAt).getTime() - Date.now() + 10000
        );

        await new Promise((done) => setTimeout(done, delay));

        const response = await request.post(`${API}/api/v1/gate/scan`, {
            headers: headers(staffToken),
            data: {
                qrToken,
                gateId: fixture.gateIds[0],
            },
        });

        const body = await response.text();

        expect(response.status(), body).toBe(400);
        expect(body).toContain("QR_TOKEN_EXPIRED");
    });

});

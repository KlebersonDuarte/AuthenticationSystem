import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestServer } from "./helpers/server.js";

const stamp = Date.now();
let server;

before(async () => {
    server = await startTestServer({
        port: 3916,
        env: { RATE_LIMIT_EMAIL_MAX: "3", RATE_LIMIT_LOGIN_MAX: "1000", RATE_LIMIT_LOGIN_IP_MAX: "1000", RATE_LIMIT_REGISTER_MAX: "1000" }
    });
});

after(async () => {
    await server.db.end();
});

test("forgot-password is limited per address, whoever the email belongs to", async () => {
    for (let attempt = 1; attempt <= 3; attempt++) {
        const response = await server.post("/forgot-password", { email: `nobody-${attempt}-${stamp}@example.com` });
        assert.equal(response.status, 200, `attempt ${attempt}`);
    }

    const blocked = await server.post("/forgot-password", { email: `nobody-4-${stamp}@example.com` });
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).code, "RATE_LIMITED");
    assert.ok(Number(blocked.headers.get("retry-after")) > 0);
});

test("resend-verification shares the same limit, since it also sends emails", async () => {
    const response = await server.post("/resend-verification", { email: `nobody-5-${stamp}@example.com` });
    assert.equal(response.status, 429);
});

test("routes that do not send emails are not affected", async () => {
    const reset = await server.post("/reset-password", { token: "0".repeat(64), password: "Nova#Senha99" });
    assert.equal(reset.status, 400);

    const login = await server.post("/login", { email: `nobody-6-${stamp}@example.com`, password: "Errada@1234" });
    assert.equal(login.status, 401);
});

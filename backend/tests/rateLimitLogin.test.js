import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestServer } from "./helpers/server.js";

const stamp = Date.now();
const password = "Senha@1234";
const emailA = `ratelimit-a-${stamp}@example.com`;
const emailB = `ratelimit-b-${stamp}@example.com`;

let server;

const login = (email, pass) => server.post("/login", { email, password: pass });
const wrong = (email) => login(email, "Errada@1234");

before(async () => {
    server = await startTestServer({
        port: 3914,
        env: { RATE_LIMIT_LOGIN_MAX: "3", RATE_LIMIT_LOGIN_IP_MAX: "1000", RATE_LIMIT_REGISTER_MAX: "1000" }
    });

    for (const email of [emailA, emailB]) {
        assert.equal((await server.post("/register", { name: "Rate Limit", email, password })).status, 201);
        assert.equal((await server.post("/verify-email", { token: server.verificationToken(email) })).status, 200);
    }
});

after(async () => {
    await server.db.execute("DELETE FROM users WHERE email_usuario LIKE 'ratelimit-%@example.com'");
    await server.db.end();
});

test("the 4th failed login of the same account is blocked with a 429", async () => {
    for (let attempt = 1; attempt <= 3; attempt++) {
        assert.equal((await wrong(emailA)).status, 401, `attempt ${attempt}`);
    }

    const blocked = await wrong(emailA);
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).code, "RATE_LIMITED");
    assert.ok(Number(blocked.headers.get("retry-after")) > 0, "Retry-After tells how long to wait");
});

test("while blocked, even the correct password is refused", async () => {
    const response = await login(emailA, password);
    assert.equal(response.status, 429);
});

test("the block is per account: another account from the same address still works", async () => {
    assert.equal((await wrong(emailB)).status, 401);
});

test("the block uses the lowercase email, so changing the case does not bypass it", async () => {
    assert.equal((await wrong(emailA.toUpperCase())).status, 429);
});

test("a successful login clears the failed attempts", async () => {
    assert.equal((await wrong(emailB)).status, 401);
    assert.equal((await login(emailB, password)).status, 200);

    for (let attempt = 1; attempt <= 3; attempt++) {
        assert.equal((await wrong(emailB)).status, 401, `after the reset, attempt ${attempt}`);
    }
    assert.equal((await wrong(emailB)).status, 429);
});

test("an unverified account is also counted: the password was right but the login failed", async () => {
    const email = `ratelimit-c-${stamp}@example.com`;
    assert.equal((await server.post("/register", { name: "Rate Limit", email, password })).status, 201);

    for (let attempt = 1; attempt <= 3; attempt++) {
        assert.equal((await login(email, password)).status, 403, `attempt ${attempt}`);
    }
    assert.equal((await login(email, password)).status, 429);
});

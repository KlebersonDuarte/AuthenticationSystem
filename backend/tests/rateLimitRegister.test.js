import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startTestServer } from "./helpers/server.js";

const stamp = Date.now();
const password = "Senha@1234";

let server;

before(async () => {
    server = await startTestServer({
        port: 3915,
        env: { RATE_LIMIT_REGISTER_MAX: "2", RATE_LIMIT_LOGIN_MAX: "1000", RATE_LIMIT_LOGIN_IP_MAX: "4" }
    });
});

after(async () => {
    await server.db.execute("DELETE FROM users WHERE email_usuario LIKE 'ratelimit-%@example.com'");
    await server.db.end();
});

test("invalid registrations do not use up the limit", async () => {
    for (let attempt = 1; attempt <= 4; attempt++) {
        const response = await server.post("/register", { name: "Rate", email: `ratelimit-weak-${stamp}@example.com`, password: "weak" });
        assert.equal(response.status, 400, `attempt ${attempt}`);
    }
});

test("only 2 accounts can be created per address in the window", async () => {
    for (const label of ["one", "two"]) {
        const response = await server.post("/register", { name: "Rate", email: `ratelimit-${label}-${stamp}@example.com`, password });
        assert.equal(response.status, 201, label);
    }

    const blocked = await server.post("/register", { name: "Rate", email: `ratelimit-three-${stamp}@example.com`, password });
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).code, "RATE_LIMITED");
    assert.ok(Number(blocked.headers.get("retry-after")) > 0);

    const [rows] = await server.db.execute("SELECT id_usuario FROM users WHERE email_usuario = ?", [`ratelimit-three-${stamp}@example.com`]);
    assert.equal(rows.length, 0, "the blocked account was not created");
});

test("failed logins are also limited per address, across different accounts", async () => {
    for (let attempt = 1; attempt <= 4; attempt++) {
        const response = await server.post("/login", { email: `nobody-${attempt}-${stamp}@example.com`, password: "Errada@1234" });
        assert.equal(response.status, 401, `attempt ${attempt}`);
    }

    const blocked = await server.post("/login", { email: `nobody-5-${stamp}@example.com`, password: "Errada@1234" });
    assert.equal(blocked.status, 429);
    assert.equal((await blocked.json()).code, "RATE_LIMITED");
});

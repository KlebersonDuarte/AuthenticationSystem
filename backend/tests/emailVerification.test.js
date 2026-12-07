import dotenv from "dotenv";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { connectWithRetry } from "./helpers/database.js";

dotenv.config({ quiet: true });
process.env.PORT ??= "3912";
process.env.FRONTEND_URL ??= "http://localhost:5173";
process.env.JWT_SECRET ??= "test-secret";
process.env.DB_HOST ??= "127.0.0.1";
process.env.DB_USER ??= "root";
process.env.DB_NAME ??= "AuthenticationSystem";
delete process.env.SMTP_HOST;
if (process.env.DB_HOST === "localhost") process.env.DB_HOST = "127.0.0.1";

const BASE = `http://127.0.0.1:${process.env.PORT}`;
const email = `test-${Date.now()}@example.com`;
const password = "Senha@1234";

let db;
let outbox;

const post = (path, body) =>
    fetch(`${BASE}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

const lastToken = () => {
    const message = [...outbox].reverse().find((m) => m.to === email);
    return message?.text.match(/token=([a-f0-9]{64})/)?.[1];
};

before(async () => {
    const connection = await connectWithRetry({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        multipleStatements: true
    });
    await connection.query(await readFile(new URL("../config/database.sql", import.meta.url), "utf8"));
    await connection.end();

    ({ db } = await import("../config/database.js"));
    ({ outbox } = await import("../services/emailService.js"));

    await import("../index.js");
    await new Promise((resolve) => setTimeout(resolve, 300));
});

after(async () => {
    await db.execute("DELETE FROM users WHERE email_usuario LIKE 'test-%@example.com'");
    await db.end();
});

test("GET /health reports the API and the database are up", async () => {
    const res = await fetch(`${BASE}/health`);
    assert.equal(res.status, 200);
});

test("registration rejects passwords that break the rules", async () => {
    const cases = {
        "Ab1": "at least 8 characters",
        "senha1234": "one uppercase letter",
        "SENHA1234": "one lowercase letter",
        "SenhaForte@": "one number",
        "Senha1234": "one special character",
        [`Aa1${"x".repeat(70)}`]: "at most 64 characters"
    };

    for (const [weak, expectedMessage] of Object.entries(cases)) {
        const res = await post("/register", { name: "Teste", email: `weak-${Date.now()}@example.com`, password: weak });
        const body = await res.json();

        assert.equal(res.status, 400, `"${weak.slice(0, 12)}" should be rejected`);
        assert.equal(body.code, "WEAK_PASSWORD");
        assert.match(body.error, new RegExp(expectedMessage));
    }

    assert.equal((await post("/register", { name: "Teste", email: "x@example.com" })).status, 400);
});

test("registering sends a verification email with a link", async () => {
    const res = await post("/register", { name: "Teste", email, password });
    assert.equal(res.status, 201);

    assert.ok(lastToken(), "a verification link should have been emailed");
});

test("registering an existing email answers like a new sign-up and sends nothing", async () => {
    const sentToExisting = () => outbox.filter((m) => m.to === email).length;
    const before = sentToExisting();

    const newAccount = await post("/register", { name: "Outro", email: `new-${Date.now()}@example.com`, password });
    const existing = await post("/register", { name: "Outro", email, password });

    assert.equal(existing.status, newAccount.status);
    assert.deepEqual(await existing.json(), await newAccount.json());
    assert.equal(sentToExisting(), before);
});

test("the token is stored hashed, never in plain text", async () => {
    const token = lastToken();
    const [rows] = await db.execute("SELECT token_hash FROM email_verification_tokens");

    assert.ok(rows.length > 0);
    assert.ok(rows.every((row) => row.token_hash !== token));
});

test("login is blocked until the email is verified", async () => {
    const res = await post("/login", { email, password });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).code, "EMAIL_NOT_VERIFIED");
});

test("a wrong password is still a 401 (does not reveal verification status)", async () => {
    const res = await post("/login", { email, password: "errada" });
    assert.equal(res.status, 401);
});

test("an invalid token is rejected", async () => {
    assert.equal((await post("/verify-email", { token: "abc" })).status, 400);
    assert.equal((await post("/verify-email", { token: "0".repeat(64) })).status, 400);
    assert.equal((await post("/verify-email", {})).status, 400);
});

test("resending right after registering respects the cooldown", async () => {
    const before = outbox.length;
    const res = await post("/resend-verification", { email });

    assert.equal(res.status, 200);
    assert.equal(outbox.length, before, "no new email inside the cooldown window");
});

test("resending after the cooldown sends a new link and replaces the old one", async () => {
    const oldToken = lastToken();
    await db.execute("UPDATE email_verification_tokens SET created_at = DATE_SUB(NOW(), INTERVAL 5 MINUTE)");

    const before = outbox.length;
    assert.equal((await post("/resend-verification", { email })).status, 200);
    assert.equal(outbox.length, before + 1);

    assert.notEqual(lastToken(), oldToken);
    assert.equal((await post("/verify-email", { token: oldToken })).status, 400, "old link must stop working");
});

test("resend answers the same way for unknown emails (no user enumeration)", async () => {
    const before = outbox.length;
    const res = await post("/resend-verification", { email: "nobody@example.com" });

    assert.equal(res.status, 200);
    assert.equal(outbox.length, before);
});

test("an expired link is rejected with a clear message", async () => {
    const token = lastToken();
    await db.execute("UPDATE email_verification_tokens SET expires_at = DATE_SUB(NOW(), INTERVAL 1 HOUR)");

    const res = await post("/verify-email", { token });
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /expired/i);

    await db.execute("UPDATE email_verification_tokens SET expires_at = DATE_ADD(NOW(), INTERVAL 1 HOUR)");
});

let autoLoginCookie;

test("the first valid link verifies the email AND signs the user in", async () => {
    const res = await post("/verify-email", { token: lastToken() });
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.equal(body.loggedIn, true);

    const cookie = res.headers.get("set-cookie");
    assert.match(cookie, /access_token=/);
    assert.match(cookie, /HttpOnly/i);
    autoLoginCookie = cookie.split(";")[0];

    const dashboard = await fetch(`${BASE}/dashboard`, { headers: { Cookie: autoLoginCookie } });
    assert.equal(dashboard.status, 200);
    assert.equal((await dashboard.json()).user.email, email);
});

test("opening the same link again is fine but does NOT sign anyone in", async () => {
    const res = await post("/verify-email", { token: lastToken() });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).loggedIn, false);
    assert.equal(res.headers.get("set-cookie"), null);
});

test("after verification the user can log in and open the dashboard", async () => {
    const res = await post("/login", { email, password });
    assert.equal(res.status, 200);

    const cookie = res.headers.get("set-cookie");
    assert.match(cookie, /access_token=/);
    assert.match(cookie, /HttpOnly/i);

    const dashboard = await fetch(`${BASE}/dashboard`, { headers: { Cookie: cookie.split(";")[0] } });
    assert.equal(dashboard.status, 200);
    assert.equal((await dashboard.json()).user.email, email);
});

test("resend does nothing for an already verified account", async () => {
    const before = outbox.length;
    assert.equal((await post("/resend-verification", { email })).status, 200);
    assert.equal(outbox.length, before);
});

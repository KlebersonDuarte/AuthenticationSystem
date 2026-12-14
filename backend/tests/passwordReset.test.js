import dotenv from "dotenv";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { connectWithRetry } from "./helpers/database.js";

dotenv.config({ quiet: true });
process.env.PORT ??= "3913";
process.env.FRONTEND_URL ??= "http://localhost:5173";
process.env.JWT_SECRET ??= "test-secret";
process.env.DB_HOST ??= "127.0.0.1";
process.env.DB_USER ??= "root";
process.env.DB_NAME ??= "AuthenticationSystem";
delete process.env.SMTP_HOST;
if (process.env.DB_HOST === "localhost") process.env.DB_HOST = "127.0.0.1";

const BASE = `http://127.0.0.1:${process.env.PORT}`;
const email = `reset-${Date.now()}@example.com`;
const oldPassword = "Senha@1234";
const newPassword = "Nova#Senha99";

let db;
let outbox;

const post = (path, body) =>
    fetch(`${BASE}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

const resetMessages = (to = email) => outbox.filter((m) => m.to === to && /reset-password\?token=/.test(m.text));

const lastToken = () => resetMessages().at(-1)?.text.match(/reset-password\?token=([a-f0-9]{64})/)?.[1];

const waitFor = async (condition, timeoutMs = 3000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        if (condition()) return true;
        await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return false;
};

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
    await pause(400);

    const response = await post("/register", { name: "Teste Reset", email, password: oldPassword });
    assert.equal(response.status, 201);
});

after(async () => {
    await db.execute("DELETE FROM users WHERE email_usuario LIKE 'reset-%@example.com'");
    await db.end();
});

test("an unknown email gets the same answer, and no email is sent", async () => {
    const before = outbox.length;
    const unknown = await post("/forgot-password", { email: "nobody-here@example.com" });
    assert.equal(unknown.status, 200);
    const unknownBody = await unknown.json();

    await pause(400);
    assert.equal(outbox.length, before);

    const known = await post("/forgot-password", { email });
    assert.equal(known.status, 200);
    assert.deepEqual(await known.json(), unknownBody, "known and unknown accounts must be indistinguishable");
});

test("the email with the reset link arrives, and the token is stored hashed", async () => {
    assert.ok(await waitFor(() => resetMessages().length === 1), "the reset email should have been sent");

    const token = lastToken();
    assert.ok(token, "the email contains a link with a 64-character token");

    const [rows] = await db.execute("SELECT token_hash FROM password_reset_tokens");
    assert.ok(rows.length > 0);
    assert.ok(rows.every((row) => row.token_hash !== token), "the plain token is never stored");
});

test("asking again right away is limited to one email per minute", async () => {
    const before = resetMessages().length;
    assert.equal((await post("/forgot-password", { email })).status, 200);

    await pause(400);
    assert.equal(resetMessages().length, before);
});

test("a missing email is a 400", async () => {
    assert.equal((await post("/forgot-password", {})).status, 400);
    assert.equal((await post("/forgot-password", { email: "   " })).status, 400);
});

test("a new link replaces the old one", async () => {
    const oldToken = lastToken();
    await db.execute("UPDATE password_reset_tokens SET created_at = DATE_SUB(NOW(), INTERVAL 5 MINUTE)");

    assert.equal((await post("/forgot-password", { email })).status, 200);
    assert.ok(await waitFor(() => resetMessages().length === 2));

    assert.notEqual(lastToken(), oldToken);
    const stale = await post("/reset-password", { token: oldToken, password: newPassword });
    assert.equal(stale.status, 400);
    assert.equal((await stale.json()).code, "INVALID_RESET_LINK");
});

test("the new password must follow the password rules", async () => {
    for (const weak of ["short", "Senha1234", "senha@1234", "SENHA@1234", "Senha@abcd"]) {
        const response = await post("/reset-password", { token: lastToken(), password: weak });
        assert.equal(response.status, 400, weak);
        assert.equal((await response.json()).code, "WEAK_PASSWORD", weak);
    }
});

test("invalid tokens are rejected", async () => {
    for (const token of ["abc", "0".repeat(64), undefined]) {
        const response = await post("/reset-password", { token, password: newPassword });
        assert.equal(response.status, 400);
        assert.equal((await response.json()).code, "INVALID_RESET_LINK");
    }
});

test("an expired link is rejected with a clear message", async () => {
    const token = lastToken();
    await db.execute("UPDATE password_reset_tokens SET expires_at = DATE_SUB(NOW(), INTERVAL 1 MINUTE)");

    const response = await post("/reset-password", { token, password: newPassword });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.code, "RESET_LINK_EXPIRED");
    assert.match(body.error, /expired/i);

    await db.execute("UPDATE password_reset_tokens SET created_at = DATE_SUB(NOW(), INTERVAL 5 MINUTE)");
    assert.equal((await post("/forgot-password", { email })).status, 200);
    assert.ok(await waitFor(() => resetMessages().length === 3));
});

test("a valid link changes the password, and the old one stops working", async () => {
    const token = lastToken();

    const response = await post("/reset-password", { token, password: newPassword });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).success, true);

    assert.equal((await post("/login", { email, password: oldPassword })).status, 401);
    assert.equal((await post("/login", { email, password: newPassword })).status, 200);
});

test("opening the link proves the inbox, so an unverified email becomes verified", async () => {
    const [rows] = await db.execute("SELECT email_verified FROM users WHERE email_usuario = ?", [email]);
    assert.equal(rows[0].email_verified, 1);
});

test("a link works only once", async () => {
    const reused = await post("/reset-password", { token: lastToken(), password: "Outra#Senha77" });
    assert.equal(reused.status, 400);
    assert.equal((await reused.json()).code, "INVALID_RESET_LINK");

    assert.equal((await post("/login", { email, password: newPassword })).status, 200);
});

test("a password reset signs out every session that existed before it", async () => {
    const login = await post("/login", { email, password: newPassword });
    assert.equal(login.status, 200);
    const oldSession = login.headers.get("set-cookie").split(";")[0];
    assert.equal((await fetch(`${BASE}/dashboard`, { headers: { Cookie: oldSession } })).status, 200);

    await db.execute("UPDATE password_reset_tokens SET created_at = DATE_SUB(NOW(), INTERVAL 5 MINUTE)");
    const sent = resetMessages().length;
    assert.equal((await post("/forgot-password", { email })).status, 200);
    assert.ok(await waitFor(() => resetMessages().length === sent + 1));
    assert.equal((await post("/reset-password", { token: lastToken(), password: newPassword + "x" })).status, 200);

    assert.equal((await fetch(`${BASE}/dashboard`, { headers: { Cookie: oldSession } })).status, 401);

    const fresh = await post("/login", { email, password: newPassword + "x" });
    const newSession = fresh.headers.get("set-cookie").split(";")[0];
    assert.equal((await fetch(`${BASE}/dashboard`, { headers: { Cookie: newSession } })).status, 200);
});

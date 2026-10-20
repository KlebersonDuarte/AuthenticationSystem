import "dotenv/config"; // same .env the app reads (real environment variables win)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import mysql from "mysql2/promise";

// Integration tests: they need a running MySQL. The values below are only
// defaults for local runs; CI passes its own through the environment.
process.env.PORT ??= "3913";
process.env.FRONTEND_URL ??= "http://localhost:5173";
process.env.JWT_SECRET ??= "test-secret";
process.env.DB_HOST ??= "127.0.0.1";
process.env.DB_USER ??= "root";
process.env.DB_NAME ??= "AuthenticationSystem";
delete process.env.SMTP_HOST; // use the in-memory outbox instead of a real mail server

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

// The API answers first and sends the email afterwards, so wait for it to show up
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
    const connection = await mysql.createConnection({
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

    await import("../index.js"); // starts the server
    await pause(400);

    // The account used by the tests. Its email is NOT verified yet (on purpose, see the last test).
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

    await pause(400); // give a (wrong) email the time to appear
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

    // The expired link is gone: ask for a fresh one for the next tests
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
    // The account was never verified through the verification link, yet the login above worked.
    const [rows] = await db.execute("SELECT email_verified FROM users WHERE email_usuario = ?", [email]);
    assert.equal(rows[0].email_verified, 1);
});

test("a link works only once", async () => {
    const reused = await post("/reset-password", { token: lastToken(), password: "Outra#Senha77" });
    assert.equal(reused.status, 400);
    assert.equal((await reused.json()).code, "INVALID_RESET_LINK");

    // ...and the password did not change to the second value
    assert.equal((await post("/login", { email, password: newPassword })).status, 200);
});

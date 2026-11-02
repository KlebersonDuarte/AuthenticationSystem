import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { connectWithRetry } from "./database.js";

export async function startTestServer({ port, env = {} }) {
    dotenv.config({ quiet: true });

    process.env.PORT = String(port);
    process.env.FRONTEND_URL ??= "http://localhost:5173";
    process.env.JWT_SECRET ??= "test-secret";
    process.env.DB_HOST ??= "127.0.0.1";
    process.env.DB_USER ??= "root";
    process.env.DB_NAME ??= "AuthenticationSystem";
    delete process.env.SMTP_HOST;
    if (process.env.DB_HOST === "localhost") process.env.DB_HOST = "127.0.0.1";
    Object.assign(process.env, env);

    const connection = await connectWithRetry({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        multipleStatements: true
    });
    await connection.query(await readFile(new URL("../../config/database.sql", import.meta.url), "utf8"));
    await connection.end();

    const { db } = await import("../../config/database.js");
    const { outbox } = await import("../../services/emailService.js");

    await import("../../index.js");
    await new Promise((resolve) => setTimeout(resolve, 400));

    const base = `http://127.0.0.1:${port}`;

    return {
        db,
        outbox,
        base,
        post: (path, body) =>
            fetch(`${base}${path}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body)
            }),
        verificationToken: (email) =>
            [...outbox].reverse().find((m) => m.to === email)?.text.match(/token=([a-f0-9]{64})/)?.[1]
    };
}

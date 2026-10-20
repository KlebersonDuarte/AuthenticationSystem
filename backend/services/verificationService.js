import crypto from "node:crypto";
import { db } from "../config/database.js";
import { sendVerificationEmail } from "./emailService.js";

const TOKEN_TTL_HOURS = 24;
const RESEND_COOLDOWN_SECONDS = 60;

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// Creates a new link for the user (replacing any previous one) and emails it.
export const issueVerification = async ({ id, name, email }) => {
    const token = crypto.randomBytes(32).toString("hex");

    await db.execute("DELETE FROM email_verification_tokens WHERE user_id = ?", [id]);
    await db.execute(
        `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ${TOKEN_TTL_HOURS} HOUR))`,
        [id, hashToken(token)]
    );

    await sendVerificationEmail({ name, email, token });
};

// Returns { status, user } where status is "verified", "already-verified", "expired"
// or "invalid". `user` is only present for "verified" (the first successful confirmation).
export const confirmToken = async (token) => {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return { status: "invalid" };

    const [rows] = await db.execute(
        `SELECT t.user_id, t.expires_at > NOW() AS still_valid, u.email_verified,
                u.nome_usuario, u.email_usuario
         FROM email_verification_tokens t
         JOIN users u ON u.id_usuario = t.user_id
         WHERE t.token_hash = ?`,
        [hashToken(token)]
    );

    if (rows.length === 0) return { status: "invalid" };

    const row = rows[0];

    // Opening the same link twice (double click, email scanners) is not an error
    if (row.email_verified) return { status: "already-verified" };
    if (!row.still_valid) return { status: "expired" };

    // Atomic: if two requests arrive together, only one of them "wins" and gets the session
    const [result] = await db.execute(
        "UPDATE users SET email_verified = TRUE WHERE id_usuario = ? AND email_verified = FALSE",
        [row.user_id]
    );

    if (result.affectedRows === 0) return { status: "already-verified" };

    return {
        status: "verified",
        user: { id: row.user_id, name: row.nome_usuario, email: row.email_usuario }
    };
};

// Sends a new link when the account exists and is not verified yet.
// Never tells the caller whether the account exists (avoids user enumeration).
export const resendVerification = async (email) => {
    const [users] = await db.execute(
        "SELECT id_usuario, nome_usuario, email_usuario, email_verified FROM users WHERE email_usuario = ?",
        [email]
    );

    if (users.length === 0 || users[0].email_verified) return;

    const user = users[0];

    const [recent] = await db.execute(
        `SELECT id FROM email_verification_tokens
         WHERE user_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL ${RESEND_COOLDOWN_SECONDS} SECOND)`,
        [user.id_usuario]
    );

    if (recent.length > 0) return;

    await issueVerification({
        id: user.id_usuario,
        name: user.nome_usuario,
        email: user.email_usuario
    });
};

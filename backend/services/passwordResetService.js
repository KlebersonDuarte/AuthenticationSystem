import crypto from "node:crypto";
import bcrypt from "bcrypt";
import { db } from "../config/database.js";
import { sendPasswordResetEmail } from "./emailService.js";

const TOKEN_TTL_MINUTES = 60;
const REQUEST_COOLDOWN_SECONDS = 60;

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export const requestPasswordReset = async (email) => {
    const [users] = await db.execute(
        "SELECT id_usuario, nome_usuario, email_usuario FROM users WHERE email_usuario = ?",
        [email]
    );

    if (users.length === 0) return;

    const user = users[0];

    const [recent] = await db.execute(
        `SELECT id FROM password_reset_tokens
         WHERE user_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL ${REQUEST_COOLDOWN_SECONDS} SECOND)`,
        [user.id_usuario]
    );

    if (recent.length > 0) return;

    const token = crypto.randomBytes(32).toString("hex");

    await db.execute("DELETE FROM password_reset_tokens WHERE user_id = ?", [user.id_usuario]);
    await db.execute(
        `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ${TOKEN_TTL_MINUTES} MINUTE))`,
        [user.id_usuario, hashToken(token)]
    );

    await sendPasswordResetEmail({ name: user.nome_usuario, email: user.email_usuario, token });
};

export const resetPassword = async (token, newPassword) => {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return "invalid";

    const tokenHash = hashToken(token);

    const [rows] = await db.execute(
        "SELECT user_id, expires_at > NOW() AS still_valid FROM password_reset_tokens WHERE token_hash = ?",
        [tokenHash]
    );

    if (rows.length === 0) return "invalid";

    if (!rows[0].still_valid) {
        await db.execute("DELETE FROM password_reset_tokens WHERE token_hash = ?", [tokenHash]);
        return "expired";
    }

    const userId = rows[0].user_id;
    const passwordHash = await bcrypt.hash(newPassword, 10);

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [deleted] = await connection.execute(
            "DELETE FROM password_reset_tokens WHERE token_hash = ? AND expires_at > NOW()",
            [tokenHash]
        );

        if (deleted.affectedRows === 0) {
            await connection.rollback();
            return "invalid";
        }

        await connection.execute(
            "UPDATE users SET senha_usuario = ?, email_verified = TRUE, token_version = token_version + 1 WHERE id_usuario = ?",
            [passwordHash, userId]
        );

        await connection.commit();
        return "reset";
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

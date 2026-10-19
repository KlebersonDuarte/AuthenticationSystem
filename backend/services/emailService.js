import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

// Messages "sent" without SMTP (development/tests only). Never filled in production.
export const outbox = [];

let transporter;

function getTransporter() {
    if (!process.env.SMTP_HOST) return null;

    if (!transporter) {
        const port = Number(process.env.SMTP_PORT) || 587;

        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port,
            secure: port === 465,
            auth: process.env.SMTP_USER
                ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
                : undefined
        });
    }

    return transporter;
}

export const sendMail = async ({ to, subject, text, html }) => {
    const smtp = getTransporter();

    if (smtp) {
        await smtp.sendMail({
            from: process.env.MAIL_FROM || "AuthenticationSystem <no-reply@localhost>",
            to,
            subject,
            text,
            html
        });
        return;
    }

    // No SMTP configured: in production that is a configuration error. Elsewhere
    // we print the email so the flow can be tested without a mail server.
    if (process.env.NODE_ENV === "production") {
        throw new Error("SMTP is not configured (set SMTP_HOST)");
    }

    outbox.push({ to, subject, text });
    if (outbox.length > 20) outbox.shift();

    console.log(`[mail:dev] To: ${to}\n[mail:dev] Subject: ${subject}\n[mail:dev] ${text}`);
};

export const sendVerificationEmail = async ({ name, email, token }) => {
    const link = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;

    await sendMail({
        to: email,
        subject: "Verify your email address",
        text: `Hi ${name},\n\nConfirm your email address by opening this link (valid for 24 hours):\n${link}\n\nIf you did not create an account, you can ignore this message.`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; color: #111827;">
                <h2>Verify your email address</h2>
                <p>Hi ${escapeHtml(name)},</p>
                <p>Confirm your email address to activate your account. The link is valid for 24 hours.</p>
                <p>
                    <a href="${link}"
                       style="display: inline-block; padding: 12px 20px; background: #2563eb; color: #ffffff; border-radius: 8px; text-decoration: none; font-weight: bold;">
                        Verify email
                    </a>
                </p>
                <p style="font-size: 13px; color: #6b7280;">
                    If the button does not work, copy this link into your browser:<br>${link}
                </p>
                <p style="font-size: 13px; color: #6b7280;">If you did not create an account, you can ignore this message.</p>
            </div>`
    });
};

export const sendPasswordResetEmail = async ({ name, email, token }) => {
    const link = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;

    await sendMail({
        to: email,
        subject: "Reset your password",
        text: `Hi ${name},\n\nSomeone asked to reset the password of your account. To choose a new one, open this link (valid for 1 hour):\n${link}\n\nIf it was not you, ignore this message: your password stays the same.`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; color: #111827;">
                <h2>Reset your password</h2>
                <p>Hi ${escapeHtml(name)},</p>
                <p>Someone asked to reset the password of your account. The link is valid for 1 hour.</p>
                <p>
                    <a href="${link}"
                       style="display: inline-block; padding: 12px 20px; background: #2563eb; color: #ffffff; border-radius: 8px; text-decoration: none; font-weight: bold;">
                        Choose a new password
                    </a>
                </p>
                <p style="font-size: 13px; color: #6b7280;">
                    If the button does not work, copy this link into your browser:<br>${link}
                </p>
                <p style="font-size: 13px; color: #6b7280;">If it was not you, ignore this message: your password stays the same.</p>
            </div>`
    });
};

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}

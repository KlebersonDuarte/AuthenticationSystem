import { db } from "../config/database.js";
import bcrypt from "bcrypt";
import { createToken } from "../middleware/authentication.js";
import { issueVerification } from "../services/verificationService.js";
import { cookieSecure } from "../config/cookie.js";

export const postUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const hash = await bcrypt.hash(password, 10);
        const sql = "INSERT INTO users (nome_usuario, email_usuario, senha_usuario) VALUES (?, ?, ?)";


        const [result] = await db.execute(sql, [name, email, hash]);

        // Email verification: the account exists even if the email fails to send
        // (the user can ask for a new link through /resend-verification).
        try {
            await issueVerification({ id: result.insertId, name, email });
        } catch (mailError) {
            console.error("Could not send verification email:", mailError.message);
        }

        console.log("User registered successfully");
        return res.status(201).json({ success: true, message: "User registered successfully", userId: result.insertId });

    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
}

export const getUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        const [rows] = await db.execute("SELECT * FROM users WHERE email_usuario = ?", [email]);

        if (rows.length === 0) {
            return res.status(401).json({ error: "Email or password is incorrect" });
        }

        const user = rows[0];


        const passwordCorrect = await bcrypt.compare(
            password,
            user.senha_usuario
        );

        if (!passwordCorrect) {
            return res.status(401).json({
                error: "Email or password is incorrect"
            });
        }

        if (!user.email_verified) {
            return res.status(403).json({
                error: `Email not verified. Check your inbox or request a new link at ${process.env.FRONTEND_URL}/resend-verification`,
                code: "EMAIL_NOT_VERIFIED"
            });
        }

        const token = createToken({ id: user.id_usuario, name: user.nome_usuario, email: user.email_usuario });

        res.cookie("access_token", token, {
            httpOnly: true,
            secure: cookieSecure(),
            sameSite: "lax",
            maxAge: 60 * 60 * 1000,
            path: "/"
        });

        return res.status(200).json({ success: true, message: "User logged in successfully" });
    } catch (error) {
        return res.status(500).json({ error: error.message });
    }
}

export const logout = (req, res) => {
    res.clearCookie("access_token", {
        httpOnly: true,
        secure: cookieSecure(),
        sameSite: "lax",
        "path": "/"
    });
    return res.status(200).json({ success: true, message: "User logged out successfully" });
}
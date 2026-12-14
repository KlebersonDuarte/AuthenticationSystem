import { db } from "../config/database.js";
import bcrypt from "bcrypt";
import { createToken } from "../middleware/authentication.js";
import { issueVerification } from "../services/verificationService.js";
import { cookieSecure } from "../config/cookie.js";

// An existing email gets the same answer as a new one, so sign-up cannot be used to find accounts.
const registered = (res) => res.status(201).json({ success: true, message: "User registered successfully" });

export const postUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const hash = await bcrypt.hash(password, 10);
        const sql = "INSERT INTO users (nome_usuario, email_usuario, senha_usuario) VALUES (?, ?, ?)";

        let result;
        try {
            [result] = await db.execute(sql, [name, email, hash]);
        } catch (error) {
            if (error.code === "ER_DUP_ENTRY") return registered(res);
            throw error;
        }

        try {
            await issueVerification({ id: result.insertId, name, email });
        } catch (mailError) {
            console.error("Could not send verification email:", mailError.message);
        }

        return registered(res);
    } catch (error) {
        console.error("Could not register user:", error.message);
        return res.status(500).json({ error: "Could not create the account" });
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

        const token = createToken({
            id: user.id_usuario,
            name: user.nome_usuario,
            email: user.email_usuario,
            tv: user.token_version
        });

        res.cookie("access_token", token, {
            httpOnly: true,
            secure: cookieSecure(),
            sameSite: "lax",
            maxAge: 60 * 60 * 1000,
            path: "/"
        });

        return res.status(200).json({ success: true, message: "User logged in successfully" });
    } catch (error) {
        console.error("Could not log in:", error.message);
        return res.status(500).json({ error: "Could not log in" });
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
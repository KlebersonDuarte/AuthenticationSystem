import jwt from "jsonwebtoken";
import env from "dotenv";
import { db } from "../config/database.js";

env.config({ quiet: true });

export const createToken = (payload) => {

    const token = jwt.sign(
        payload, 
        process.env.JWT_SECRET, 
        { expiresIn: "1h" });
    return token;
}

// The JWT carries the user's token_version ("tv"). A password reset increments the column,
// so every session issued before it is rejected here, even if the JWT has not expired yet.
export const verifyToken = async (req, res, next) => {
    const token = req.cookies.access_token;

    if (!token) {
        return res.status(401).json({
            error: "Token não fornecido"
        });
    }

    try {

        const user = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const [rows] = await db.execute("SELECT token_version FROM users WHERE id_usuario = ?", [user.id]);
        if (rows.length === 0 || rows[0].token_version !== user.tv) {
            return res.status(401).json({ error: "Sessão encerrada. Faça login novamente." });
        }

        req.user = user;

        next();

    } catch (error) {
        if (!(error instanceof jwt.JsonWebTokenError)) {
            console.error("Could not check the session:", error.message);
            return res.status(500).json({ error: "Não foi possível validar a sessão" });
        }

        return res.status(401).json({
            error: "Token inválido ou expirado"
        });
    }
};
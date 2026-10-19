import express from "express";
import userRoutes from "./routes/cadastro.js";
import loginRoutes from "./routes/login.js";
import dashboardRoutes from "./routes/dashboard.js";
import logoutRoutes from "./routes/logout.js";
import verifyEmailRoutes from "./routes/verifyEmail.js";
import resendVerificationRoutes from "./routes/resendVerification.js";
import forgotPasswordRoutes from "./routes/forgotPassword.js";
import resetPasswordRoutes from "./routes/resetPassword.js";
import { ensureSchema } from "./config/ensureSchema.js";
import { db } from "./config/database.js";
import cors from "cors";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";

const app = express();
dotenv.config();
app.use(express.json());
app.use(cors({
    origin: process.env.FRONTEND_URL,
    credentials: true
}));
app.use(cookieParser());

app.use("/register",userRoutes);
app.use("/login",loginRoutes);
app.use("/dashboard",dashboardRoutes);
app.use("/logout", logoutRoutes);
app.use("/verify-email", verifyEmailRoutes);
app.use("/resend-verification", resendVerificationRoutes);
app.use("/forgot-password", forgotPasswordRoutes);
app.use("/reset-password", resetPasswordRoutes);

// Health check used by Docker and CI
app.get("/health", async (req, res) => {
    try {
        await db.query("SELECT 1");
        res.json({ status: "ok" });
    } catch {
        res.status(503).json({ status: "database unavailable" });
    }
});

// Make sure the tables newer features need exist before accepting requests
try {
    await ensureSchema();
} catch (error) {
    console.error("Database check failed:", error.message);
    process.exit(1);
}

app.listen(process.env.PORT || 3000);
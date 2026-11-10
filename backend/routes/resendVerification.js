import express from "express";
import { resendVerificationEmail } from "../controllers/emailVerification.js";
import { emailRequestRateLimit } from "../middleware/rateLimits.js";

const router = express.Router();

router.post("/", emailRequestRateLimit, resendVerificationEmail);

export default router;

import express from "express";
import { forgotPassword } from "../controllers/passwordReset.js";
import { emailRequestRateLimit } from "../middleware/rateLimits.js";

const router = express.Router();

router.post("/", emailRequestRateLimit, forgotPassword);

export default router;

import express from "express";
import { resendVerificationEmail } from "../controllers/emailVerification.js";

const router = express.Router();

router.post("/", resendVerificationEmail);

export default router;

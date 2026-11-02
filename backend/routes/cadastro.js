import express from "express";
import { postUser } from "../controllers/user.js";
import { validateRegistration } from "../middleware/validateRegistration.js";
import { registerRateLimit } from "../middleware/rateLimits.js";
const router = express.Router();

router.post("/", registerRateLimit, validateRegistration, postUser);

export default router;
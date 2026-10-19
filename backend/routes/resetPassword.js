import express from "express";
import { resetPasswordWithToken } from "../controllers/passwordReset.js";
import { validateRegistration } from "../middleware/validateRegistration.js";

const router = express.Router();

// The new password must follow the same rules as a new account's password
router.post("/", validateRegistration, resetPasswordWithToken);

export default router;

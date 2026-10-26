import express from "express";
import { resetPasswordWithToken } from "../controllers/passwordReset.js";
import { validateRegistration } from "../middleware/validateRegistration.js";

const router = express.Router();

router.post("/", validateRegistration, resetPasswordWithToken);

export default router;

import express from "express";
import { postUser } from "../controllers/user.js";
import { validateRegistration } from "../middleware/validateRegistration.js";
const router = express.Router();

router.post("/", validateRegistration, postUser);

export default router;
import express from "express";
import {getUser} from "../controllers/user.js";
import { loginRateLimit } from "../middleware/rateLimits.js";

const router = express.Router();

router.post("/", ...loginRateLimit, getUser);


export default router;
import { rateLimit, ipKeyGenerator } from "express-rate-limit";

const MINUTE = 60 * 1000;

const positiveInt = (name, fallback) => {
    const value = Number.parseInt(process.env[name], 10);
    return Number.isInteger(value) && value > 0 ? value : fallback;
};

const blocked = (message) => (req, res) => {
    const resetTime = req.rateLimit?.resetTime?.getTime() ?? Date.now() + MINUTE;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetTime - Date.now()) / 1000));

    res.set("Retry-After", String(retryAfterSeconds));
    res.status(429).json({ error: message, code: "RATE_LIMITED", retryAfterSeconds });
};

const failedLogin = (res) => res.statusCode === 401 || res.statusCode === 403;
const emailOf = (req) => String(req.body?.email ?? "").trim().toLowerCase();
const accountKey = (req) => `${ipKeyGenerator(req.ip)}|${emailOf(req)}`;

const loginByAccount = rateLimit({
    windowMs: 15 * MINUTE,
    limit: positiveInt("RATE_LIMIT_LOGIN_MAX", 5),
    keyGenerator: accountKey,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => !failedLogin(res),
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: blocked("Too many failed login attempts. Try again later.")
});

const loginByAddress = rateLimit({
    windowMs: 15 * MINUTE,
    limit: positiveInt("RATE_LIMIT_LOGIN_IP_MAX", 20),
    keyGenerator: (req) => ipKeyGenerator(req.ip),
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => !failedLogin(res),
    standardHeaders: false,
    legacyHeaders: false,
    handler: blocked("Too many failed login attempts from this address. Try again later.")
});

const forgiveSuccessfulLogin = (req, res, next) => {
    res.on("finish", () => {
        if (res.statusCode === 200) loginByAccount.resetKey(accountKey(req));
    });
    next();
};

export const loginRateLimit = [loginByAddress, loginByAccount, forgiveSuccessfulLogin];

export const registerRateLimit = rateLimit({
    windowMs: 60 * MINUTE,
    limit: positiveInt("RATE_LIMIT_REGISTER_MAX", 10),
    keyGenerator: (req) => ipKeyGenerator(req.ip),
    skipFailedRequests: true,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: blocked("Too many accounts created from this address. Try again later.")
});

export const emailRequestRateLimit = rateLimit({
    windowMs: 60 * MINUTE,
    limit: positiveInt("RATE_LIMIT_EMAIL_MAX", 20),
    keyGenerator: (req) => ipKeyGenerator(req.ip),
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: blocked("Too many email requests from this address. Try again later.")
});

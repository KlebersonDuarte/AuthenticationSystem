import { failedPasswordRules } from "../services/passwordPolicy.js";

// Runs before postUser on POST /register. Only new accounts are checked:
// POST /login never applies these rules, so older (weaker) passwords keep working.
export const validateRegistration = (req, res, next) => {
    const { password } = req.body ?? {};

    if (typeof password !== "string" || password.length === 0) {
        return res.status(400).json({ error: "Password is required" });
    }

    const failed = failedPasswordRules(password);

    if (failed.length > 0) {
        return res.status(400).json({
            error: `Password must have: ${failed.join(", ")}`,
            code: "WEAK_PASSWORD",
            requirements: failed
        });
    }

    next();
};

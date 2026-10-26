import { failedPasswordRules } from "../services/passwordPolicy.js";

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

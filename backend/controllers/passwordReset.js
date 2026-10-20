import { requestPasswordReset, resetPassword } from "../services/passwordResetService.js";

export const forgotPassword = async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";

    if (!email) {
        return res.status(400).json({ error: "Email is required" });
    }

    // The answer is the same whether or not the account exists, and it is sent BEFORE the work
    // is done, so the response time does not reveal it either.
    res.status(200).json({
        success: true,
        message: "If an account exists for this email, a password reset link has been sent."
    });

    try {
        await requestPasswordReset(email);
    } catch (error) {
        console.error("Error requesting a password reset:", error.message);
    }
};

export const resetPasswordWithToken = async (req, res) => {
    try {
        const { token, password } = req.body;
        const result = await resetPassword(token, password);

        if (result === "reset") {
            return res.status(200).json({
                success: true,
                message: "Password updated. You can sign in with the new password."
            });
        }

        return res.status(400).json(
            result === "expired"
                ? { error: "This reset link has expired. Please request a new one.", code: "RESET_LINK_EXPIRED" }
                : { error: "Invalid reset link", code: "INVALID_RESET_LINK" }
        );
    } catch (error) {
        console.error("Error resetting the password:", error.message);
        return res.status(500).json({ error: "Could not reset the password" });
    }
};

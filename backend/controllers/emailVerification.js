import { confirmToken, resendVerification } from "../services/verificationService.js";

export const verifyEmail = async (req, res) => {
    try {
        const { token } = req.body;
        const result = await confirmToken(token);

        if (result === "verified" || result === "already-verified") {
            return res.status(200).json({
                success: true,
                message: result === "verified"
                    ? "Email verified successfully"
                    : "Email was already verified"
            });
        }

        return res.status(400).json({
            error: result === "expired"
                ? "This verification link has expired. Please request a new one."
                : "Invalid verification link"
        });
    } catch (error) {
        console.error("Error verifying email:", error.message);
        return res.status(500).json({ error: "Could not verify the email" });
    }
};

export const resendVerificationEmail = async (req, res) => {
    const genericResponse = {
        success: true,
        message: "If an unverified account exists for this email, a new verification link has been sent."
    };

    try {
        const { email } = req.body;

        if (!email || typeof email !== "string") {
            return res.status(400).json({ error: "Email is required" });
        }

        await resendVerification(email);
    } catch (error) {
        // Same answer even on failure, so the endpoint reveals nothing
        console.error("Error resending verification email:", error.message);
    }

    return res.status(200).json(genericResponse);
};

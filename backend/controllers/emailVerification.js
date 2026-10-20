import { confirmToken, resendVerification } from "../services/verificationService.js";
import { startSession } from "../services/sessionService.js";

export const verifyEmail = async (req, res) => {
    try {
        const { token } = req.body;
        const { status, user } = await confirmToken(token);

        if (status === "verified") {
            // Proving access to the inbox is enough to sign in, but only the first time:
            // reopening the link later verifies nothing and logs nobody in.
            startSession(res, user);

            return res.status(200).json({
                success: true,
                loggedIn: true,
                message: "Email verified successfully"
            });
        }

        if (status === "already-verified") {
            return res.status(200).json({
                success: true,
                loggedIn: false,
                message: "Email was already verified"
            });
        }

        return res.status(400).json({
            error: status === "expired"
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

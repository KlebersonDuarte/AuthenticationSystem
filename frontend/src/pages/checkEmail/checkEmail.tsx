import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { resendVerification } from "../../services/api";

// Same as the backend cooldown between two emails
const RESEND_COOLDOWN_SECONDS = 60;

function CheckEmail() {
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;

  // The first email has just been sent, so the cooldown starts now
  const [secondsLeft, setSecondsLeft] = useState(RESEND_COOLDOWN_SECONDS);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (secondsLeft <= 0) return;

    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const handleResend = async () => {
    if (!email) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      await resendVerification(email);
      setMessage("A new verification link is on its way.");
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send the email.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-2xl">
            ✉️
          </div>

          <h1 className="text-2xl font-bold text-gray-900">Check your email</h1>

          {email ? (
            <p className="mt-2 text-gray-500">
              We sent a verification link to{" "}
              <span className="font-semibold text-gray-900 break-all">
                {email}
              </span>
              .
            </p>
          ) : (
            <p className="mt-2 text-gray-500">
              We sent you a verification link. Open it to activate your
              account.
            </p>
          )}

          <ol className="mt-6 space-y-2 rounded-lg bg-gray-50 px-5 py-4 text-left text-sm text-gray-600 list-decimal list-inside">
            <li>Open the email we just sent you</li>
            <li>Click the verification button</li>
            <li>You will be signed in automatically</li>
          </ol>

          <p className="mt-4 text-xs text-gray-400">
            The link is valid for 24 hours. Can&apos;t find it? Check your spam
            folder.
          </p>

          {message && (
            <p className="mt-5 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
              {message}
            </p>
          )}

          {error && (
            <p className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {email ? (
            <button
              type="button"
              onClick={handleResend}
              disabled={loading || secondsLeft > 0}
              className="mt-6 w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md active:scale-[0.98] focus:outline-none focus:ring-4 focus:ring-blue-500/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? "Sending..."
                : secondsLeft > 0
                  ? `Resend email in ${secondsLeft}s`
                  : "Resend email"}
            </button>
          ) : (
            <Link
              to="/resend-verification"
              className="mt-6 block w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md"
            >
              Request a new link
            </Link>
          )}

          <div className="mt-5 flex justify-center gap-5 text-sm">
            <Link
              to="/register"
              className="text-blue-600 hover:text-blue-700 hover:underline"
            >
              Use a different email
            </Link>
            <Link
              to="/login"
              className="text-blue-600 hover:text-blue-700 hover:underline"
            >
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default CheckEmail;

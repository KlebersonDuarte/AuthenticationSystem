import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { verifyEmail } from "../../services/api";

type Status = "loading" | "success" | "error";

// Time the success message stays on screen before going to the dashboard
const REDIRECT_DELAY_MS = 1800;

function VerifyEmail() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<Status>(token ? "loading" : "error");
  const [message, setMessage] = useState(
    token ? "" : "This verification link is invalid.",
  );
  // true when the API also signed the user in (first time the link is opened)
  const [loggedIn, setLoggedIn] = useState(false);

  // In development React runs effects twice, but the link must only be sent once.
  const requested = useRef(false);
  const redirectTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!token || requested.current) return;
    requested.current = true;

    const confirmEmail = async () => {
      try {
        const data = await verifyEmail(token);
        setMessage(data.message);
        setLoggedIn(Boolean(data.loggedIn));
        setStatus("success");

        if (data.loggedIn) {
          redirectTimer.current = setTimeout(
            () => navigate("/dashboard"),
            REDIRECT_DELAY_MS,
          );
        }
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "Could not verify your email.",
        );
        setStatus("error");
      }
    };

    confirmEmail();
  }, [token, navigate]);

  // Do not navigate after the user already left this page
  useEffect(() => () => clearTimeout(redirectTimer.current), []);

  return (
    <main className="min-h-screen bg-gray-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
          {status === "loading" && (
            <>
              <div className="mx-auto mb-5 h-12 w-12 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600" />
              <h1 className="text-2xl font-bold text-gray-900">
                Verifying your email...
              </h1>
              <p className="mt-2 text-gray-500">This will only take a moment.</p>
            </>
          )}

          {status === "success" && (
            <>
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl text-green-600">
                ✓
              </div>
              <h1 className="text-2xl font-bold text-gray-900">
                Email verified
              </h1>
              <p className="mt-2 text-gray-500">
                {loggedIn
                  ? "You are all set. Signing you in..."
                  : message}
              </p>

              {loggedIn ? (
                <Link
                  to="/dashboard"
                  className="mt-8 block w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md"
                >
                  Go to Dashboard
                </Link>
              ) : (
                <Link
                  to="/login"
                  className="mt-8 block w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md"
                >
                  Go to Sign In
                </Link>
              )}
            </>
          )}

          {status === "error" && (
            <>
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-2xl text-red-600">
                ✕
              </div>
              <h1 className="text-2xl font-bold text-gray-900">
                Verification failed
              </h1>
              <p className="mt-2 text-gray-500">{message}</p>

              <Link
                to="/resend-verification"
                className="mt-8 block w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md"
              >
                Request a new link
              </Link>

              <Link
                to="/login"
                className="mt-4 inline-block text-sm text-blue-600 hover:text-blue-700 hover:underline"
              >
                Back to Sign In
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default VerifyEmail;

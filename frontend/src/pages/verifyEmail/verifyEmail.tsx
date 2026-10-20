import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { verifyEmail } from "../../services/api";

type Status = "loading" | "success" | "error";

function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<Status>(token ? "loading" : "error");
  const [message, setMessage] = useState(
    token ? "" : "This verification link is invalid.",
  );

  // In development React runs effects twice; the link is single-use friendly
  // on the backend, but there is no reason to call the API two times.
  const requested = useRef(false);

  useEffect(() => {
    if (!token || requested.current) return;
    requested.current = true;

    const confirmEmail = async () => {
      try {
        const data = await verifyEmail(token);
        setMessage(data.message);
        setStatus("success");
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
  }, [token]);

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
              <p className="mt-2 text-gray-500">{message}</p>

              <Link
                to="/login"
                className="mt-8 block w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md"
              >
                Go to Sign In
              </Link>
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

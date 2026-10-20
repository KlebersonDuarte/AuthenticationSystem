import { useState } from "react";
import { Link } from "react-router-dom";
import { forgotPassword } from "../../services/api";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const data = await forgotPassword(email);
      setMessage(data.message);
      setSent(true);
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
        <div className="bg-white rounded-2xl shadow-xl p-8">
          {sent ? (
            <div className="text-center">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-2xl">
                ✉️
              </div>
              <h1 className="text-2xl font-bold text-gray-900">
                Check your email
              </h1>
              <p className="mt-2 text-gray-500">{message}</p>
              <p className="mt-4 text-xs text-gray-400">
                The link is valid for 1 hour. Can&apos;t find it? Check your
                spam folder.
              </p>

              <Link
                to="/login"
                className="mt-8 block w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md"
              >
                Back to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-gray-900">
                  Forgot your password?
                </h1>

                <p className="mt-2 text-gray-500">
                  Enter your email and we will send you a link to choose a new
                  one
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    Email
                  </label>

                  <input
                    type="email"
                    id="email"
                    name="email"
                    placeholder="Enter your email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 outline-none transition focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>

                {error && (
                  <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md active:scale-[0.98] focus:outline-none focus:ring-4 focus:ring-blue-500/30 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Sending..." : "Send reset link"}
                </button>
              </form>

              <p className="mt-7 text-center text-sm text-gray-500">
                Remembered it?{" "}
                <Link
                  to="/login"
                  className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  Sign In
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default ForgotPassword;

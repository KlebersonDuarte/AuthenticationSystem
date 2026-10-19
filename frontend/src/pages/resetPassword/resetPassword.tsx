import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import PasswordRequirements from "../../components/PasswordRequirements";
import { resetPassword } from "../../services/api";
import { isPasswordValid } from "../../utils/password";

// Time the success message stays on screen before going to the login page
const REDIRECT_DELAY_MS = 2500;

function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(token ? "" : "This reset link is invalid.");
  // true when the link itself is the problem (invalid, expired, already used)
  const [linkProblem, setLinkProblem] = useState(!token);

  const redirectTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Do not navigate after the user already left this page
  useEffect(() => () => clearTimeout(redirectTimer.current), []);

  const passwordsMatch = password === confirmation;
  const canSubmit = isPasswordValid(password) && passwordsMatch && !loading;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token || !canSubmit) return;

    setLoading(true);
    setError("");

    try {
      await resetPassword(token, password);
      setDone(true);
      redirectTimer.current = setTimeout(
        () => navigate("/login"),
        REDIRECT_DELAY_MS,
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not reset the password.";
      setError(message);
      // Weak password errors can be fixed in the form; anything else needs a new link
      setLinkProblem(!/password must have/i.test(message));
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-2xl text-green-600">
            ✓
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Password updated</h1>
          <p className="mt-2 text-gray-500">
            You can now sign in with your new password.
          </p>

          <Link
            to="/login"
            className="mt-8 block w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md"
          >
            Go to Sign In
          </Link>
        </div>
      </main>
    );
  }

  if (!token) {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-2xl text-red-600">
            ✕
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Invalid link</h1>
          <p className="mt-2 text-gray-500">{error}</p>

          <Link
            to="/forgot-password"
            className="mt-8 block w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md"
          >
            Request a new link
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900">
              Choose a new password
            </h1>

            <p className="mt-2 text-gray-500">
              Pick a strong password you have not used before
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                New password
              </label>

              <input
                type="password"
                id="password"
                name="password"
                placeholder="Enter a new password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 outline-none transition focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />

              <PasswordRequirements password={password} />
            </div>

            <div>
              <label
                htmlFor="confirmation"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Confirm the new password
              </label>

              <input
                type="password"
                id="confirmation"
                name="confirmation"
                placeholder="Repeat the new password"
                required
                autoComplete="new-password"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 outline-none transition focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />

              {confirmation.length > 0 && !passwordsMatch && (
                <p className="mt-2 text-sm text-red-600">
                  The passwords do not match
                </p>
              )}
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                <p>{error}</p>
                {linkProblem && (
                  <Link
                    to="/forgot-password"
                    className="mt-2 inline-block font-semibold underline"
                  >
                    Request a new link
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-semibold shadow-sm transition hover:bg-blue-700 hover:shadow-md active:scale-[0.98] focus:outline-none focus:ring-4 focus:ring-blue-500/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Saving..." : "Update password"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}

export default ResetPassword;

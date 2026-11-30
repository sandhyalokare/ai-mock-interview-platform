import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

export default function Forgot() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setError("");
    setMessage("");

    const cleanEmail = email.trim();

    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    try {
      setLoading(true);

      await api.post("/auth/forgot-password", {
        email: cleanEmail,
      });

      /*
       * Keep the OTP out of the frontend response.
       * The backend should send the OTP to the user's email.
       */
      setMessage(
        "If an account exists for this email, a password reset OTP has been sent."
      );

      /*
       * Give the user a moment to see the success message,
       * then move to the reset page with the email.
       */
      setTimeout(() => {
        navigate(
          `/reset?email=${encodeURIComponent(cleanEmail)}`
        );
      }, 1200);
    } catch (err: any) {
      const detail = err.response?.data?.detail;

      if (typeof detail === "string") {
        setError(detail);
      } else if (Array.isArray(detail)) {
        setError(
          detail
            .map(
              (item: any) =>
                item.msg || "Invalid input"
            )
            .join(", ")
        );
      } else {
        setError(
          "Unable to process your request. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-8">
      <div className="w-full max-w-md">

        {/* Header */}
        <div className="mb-6 text-center text-white">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500 text-2xl font-black">
            AI
          </div>

          <h1 className="text-3xl font-bold">
            AI Mock Interview
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Recover access to your account
          </p>
        </div>

        {/* Card */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl bg-white p-8 shadow-2xl"
        >
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Forgot password?
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Enter your registered email address. If an account
              exists, we'll send you a secure 6-digit OTP to reset
              your password.
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Success */}
          {message && (
            <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
              {message}
            </div>
          )}

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-sm font-semibold text-slate-700"
            >
              Email address
            </label>

            <input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              placeholder="you@example.com"
              autoComplete="email"
              disabled={loading}
              required
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 disabled:bg-slate-100"
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-slate-950 px-4 py-3 font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? "Sending OTP..."
              : "Send Reset OTP"}
          </button>

          {/* Back to Login */}
          <p className="text-center text-sm text-slate-600">
            Remember your password?{" "}
            <Link
              to="/login"
              className="font-semibold text-cyan-700 hover:text-cyan-900"
            >
              Back to login
            </Link>
          </p>
        </form>

        {/* Security Information */}
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-4 text-center">
          <p className="text-xs leading-5 text-slate-400">
            For security, password reset OTPs expire after a
            limited time and can only be used within the allowed
            verification attempts.
          </p>
        </div>
      </div>
    </main>
  );
}
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "../services/api";

export default function Verify() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const emailFromUrl = searchParams.get("email") || "";

  const [email, setEmail] = useState(emailFromUrl);
  const [otp, setOtp] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleVerify(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setError("");
    setMessage("");

    const cleanEmail = email.trim();
    const cleanOtp = otp.trim();

    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (!cleanOtp) {
      setError("Please enter the OTP.");
      return;
    }

    if (!/^\d{6}$/.test(cleanOtp)) {
      setError("OTP must be exactly 6 digits.");
      return;
    }

    try {
      setLoading(true);

      await api.post("/auth/verify-otp", {
        email: cleanEmail,
        otp: cleanOtp,
      });

      setMessage(
        "Email verified successfully. Redirecting to login..."
      );

      setOtp("");

      setTimeout(() => {
        navigate("/login");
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
          "Unable to verify your email. Please check the OTP and try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError("");
    setMessage("");

    const cleanEmail = email.trim();

    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        cleanEmail
      )
    ) {
      setError("Please enter a valid email address.");
      return;
    }

    try {
      setResending(true);

      await api.post("/auth/resend-otp", {
        email: cleanEmail,
      });

      setMessage(
        "A new verification OTP has been sent to your email."
      );

      setOtp("");
    } catch (err: any) {
      const detail = err.response?.data?.detail;

      if (typeof detail === "string") {
        setError(detail);
      } else {
        setError(
          "Unable to resend the OTP. Please try again later."
        );
      }
    } finally {
      setResending(false);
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
            Verify Your Email
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Verify your email before signing in
          </p>
        </div>

        {/* Verification Card */}
        <form
          onSubmit={handleVerify}
          className="space-y-5 rounded-2xl bg-white p-8 shadow-2xl"
        >
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Email verification
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Enter the 6-digit OTP sent to your email address.
              The OTP is valid only for a limited time.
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
              disabled={loading || resending}
              required
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 disabled:bg-slate-100"
            />
          </div>

          {/* OTP */}
          <div>
            <label
              htmlFor="otp"
              className="mb-1 block text-sm font-semibold text-slate-700"
            >
              Verification OTP
            </label>

            <input
              id="otp"
              name="otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => {
                const value =
                  e.target.value.replace(
                    /\D/g,
                    ""
                  );

                setOtp(value);
              }}
              placeholder="000000"
              autoComplete="one-time-code"
              disabled={loading || resending}
              required
              className="w-full rounded-xl border border-slate-300 px-4 py-4 text-center text-2xl font-bold tracking-[0.5em] outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 disabled:bg-slate-100"
            />

            <p className="mt-2 text-center text-xs text-slate-500">
              Enter exactly 6 digits.
            </p>
          </div>

          {/* Verify */}
          <button
            type="submit"
            disabled={
              loading ||
              resending ||
              otp.length !== 6
            }
            className="w-full rounded-xl bg-slate-950 px-4 py-3 font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading
              ? "Verifying..."
              : "Verify Email"}
          </button>

          {/* Resend */}
          <div className="text-center">
            <p className="text-sm text-slate-500">
              Didn't receive the OTP?
            </p>

            <button
              type="button"
              onClick={handleResend}
              disabled={
                loading || resending
              }
              className="mt-2 font-semibold text-cyan-700 hover:text-cyan-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {resending
                ? "Sending..."
                : "Resend OTP"}
            </button>
          </div>

          {/* Login */}
          <div className="border-t border-slate-100 pt-5 text-center">
            <p className="text-sm text-slate-600">
              Already verified?{" "}
              <Link
                to="/login"
                className="font-semibold text-cyan-700 hover:text-cyan-900"
              >
                Login
              </Link>
            </p>
          </div>
        </form>

        {/* Security Note */}
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-4 text-center">
          <p className="text-xs leading-5 text-slate-400">
            Never share your verification OTP with anyone.
            Verification codes expire automatically.
          </p>
        </div>
      </div>
    </main>
  );
}

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

type LoginRole = "candidate" | "admin";

export default function Login() {
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] =
    useState<LoginRole>("candidate");

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setError("");

    if (!form.email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!form.password) {
      setError("Please enter your password.");
      return;
    }

    try {
      setLoading(true);

      const response = await api.post("/auth/login", {
        email: form.email.trim(),
        password: form.password,
      });

      const accessToken =
        response.data?.access_token ||
        response.data?.token;

      if (!accessToken) {
        setError("No access token was received.");
        return;
      }

      localStorage.setItem("access_token", accessToken);

      if (response.data?.refresh_token) {
        localStorage.setItem(
          "refresh_token",
          response.data.refresh_token
        );
      }

      // Get the authenticated user's actual role.
      let authenticatedUser =
        response.data?.user || null;

      if (!authenticatedUser?.role) {
        const profileResponse = await api.get("/profile");

        authenticatedUser =
          profileResponse.data?.user ||
          profileResponse.data;
      }

      const actualRole = String(
        authenticatedUser?.role || ""
      ).toLowerCase();

      // Do not allow a candidate to enter the admin dashboard.
      if (actualRole !== selectedRole) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        localStorage.removeItem("user");

        setError(
          selectedRole === "admin"
            ? "This account does not have administrator access. Please select Candidate Login or use an admin account."
            : "This is an administrator account. Please select Admin Login."
        );

        return;
      }

      localStorage.setItem(
        "user",
        JSON.stringify(authenticatedUser)
      );

      // Redirect according to the verified account role.
      if (actualRole === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (err: any) {
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      localStorage.removeItem("user");

      const detail = err.response?.data?.detail;

      if (typeof detail === "string") {
        setError(detail);
      } else if (Array.isArray(detail)) {
        setError(
          detail
            .map((item: any) => item.msg || "Invalid input")
            .join(", ")
        );
      } else {
        setError(
          "Login failed. Please check your email and password."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-8">
      <div className="w-full max-w-md">

        {/* Logo and Heading */}
        <div className="mb-6 text-center text-white">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500 text-2xl font-black">
            AI
          </div>

          <h1 className="text-3xl font-bold">
            AI Mock Interview
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Sign in to continue
          </p>
        </div>

        {/* Login Card */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl bg-white p-8 shadow-2xl"
        >
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Welcome back
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Select your account type to sign in.
            </p>
          </div>

          {/* Account Type Selection */}
          <div>
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Login as
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setSelectedRole("candidate");
                  setError("");
                }}
                className={`rounded-xl border-2 px-3 py-3 text-sm font-bold transition ${
                  selectedRole === "candidate"
                    ? "border-cyan-600 bg-cyan-50 text-cyan-800"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                }`}
              >
                <span className="block text-lg">👤</span>
                Candidate
                {selectedRole === "candidate" && (
                  <span className="mt-1 block text-xs">
                    Selected
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setSelectedRole("admin");
                  setError("");
                }}
                className={`rounded-xl border-2 px-3 py-3 text-sm font-bold transition ${
                  selectedRole === "admin"
                    ? "border-cyan-600 bg-cyan-50 text-cyan-800"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                }`}
              >
                <span className="block text-lg">🛡️</span>
                Admin
                {selectedRole === "admin" && (
                  <span className="mt-1 block text-xs">
                    Selected
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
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
              value={form.email}
              onChange={handleChange}
              placeholder="you@example.com"
              autoComplete="email"
              disabled={loading}
              required
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 disabled:bg-slate-100"
            />
          </div>

          {/* Password */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-sm font-semibold text-slate-700"
              >
                Password
              </label>

              <Link
                to="/forgot-password"
                className="text-sm font-medium text-cyan-700 hover:text-cyan-900"
              >
                Forgot password?
              </Link>
            </div>

            <input
              id="password"
              name="password"
              type="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Enter your password"
              autoComplete="current-password"
              disabled={loading}
              required
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 disabled:bg-slate-100"
            />
          </div>

          {/* Login Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-slate-950 px-4 py-3 font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? "Signing in..."
              : selectedRole === "admin"
                ? "Login as Admin"
                : "Login as Candidate"}
          </button>

          {/* Registration */}
          {selectedRole === "candidate" && (
            <p className="text-center text-sm text-slate-600">
              Don't have an account?{" "}
              <Link
                to="/register"
                className="font-semibold text-cyan-700 hover:text-cyan-900"
              >
                Create account
              </Link>
            </p>
          )}

          {selectedRole === "admin" && (
            <p className="text-center text-xs text-slate-500">
              Administrator access is restricted to authorized accounts.
            </p>
          )}
        </form>

        {/* Footer */}
        <p className="mt-6 text-center text-xs text-slate-500">
          Secure authentication • AI-powered interview practice
        </p>
      </div>
    </main>
  );
}

import { useState } from "react";
import {
  Link,
  useNavigate,
} from "react-router-dom";
import api from "../services/api";

interface RegisterForm {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
}

export default function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState<RegisterForm>({
    full_name: "",
    email: "",
    password: "",
    confirm_password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  }

  async function submit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    setError("");

    // Basic validation
    if (!form.full_name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    if (!form.email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (form.password.length < 8) {
      setError(
        "Password must contain at least 8 characters."
      );
      return;
    }

    if (form.password !== form.confirm_password) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      await api.post("/auth/register", {
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        confirm_password: form.confirm_password,
      });

      navigate(
        "/verify?email=" +
          encodeURIComponent(
            form.email.trim().toLowerCase()
          )
      );
    } catch (err: any) {
      console.error("Registration error:", err);

      setError(
        err?.response?.data?.detail ||
          "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Auth
      title="Create your account"
      subtitle="Start practicing with AI-powered mock interviews."
      onSubmit={submit}
      error={error}
    >
      <Input
        label="Full name"
        name="full_name"
        type="text"
        value={form.full_name}
        onChange={handleChange}
        placeholder="Enter your full name"
      />

      <Input
        label="Email address"
        name="email"
        type="email"
        value={form.email}
        onChange={handleChange}
        placeholder="Enter your email"
      />

      <Input
        label="Password"
        name="password"
        type="password"
        value={form.password}
        onChange={handleChange}
        placeholder="Minimum 8 characters"
      />

      <Input
        label="Confirm password"
        name="confirm_password"
        type="password"
        value={form.confirm_password}
        onChange={handleChange}
        placeholder="Enter your password again"
      />

      <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
        Your email will need to be verified using a
        verification OTP after registration.
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-xl bg-slate-950 py-3 font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Creating account..." : "Create account"}
      </button>

      <p className="text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          className="font-semibold text-cyan-700 hover:text-cyan-800"
          to="/login"
        >
          Login
        </Link>
      </p>
    </Auth>
  );
}

interface AuthProps {
  title: string;
  subtitle?: string;
  onSubmit: (
    e: React.FormEvent<HTMLFormElement>
  ) => void;
  error: string;
  children: React.ReactNode;
}

export function Auth({
  title,
  subtitle,
  onSubmit,
  error,
  children,
}: AuthProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md">
        <form
          onSubmit={onSubmit}
          className="space-y-5 rounded-2xl bg-white p-8 shadow-2xl"
        >
          {/* Logo */}
          <div className="mb-2 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500 text-2xl font-black text-white">
              AI
            </div>
          </div>

          <div className="text-center">
            <h1 className="text-3xl font-bold text-slate-900">
              {title}
            </h1>

            {subtitle && (
              <p className="mt-2 text-sm text-slate-500">
                {subtitle}
              </p>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3">
              <p className="text-sm font-medium text-red-700">
                {error}
              </p>
            </div>
          )}

          {children}
        </form>
      </div>
    </main>
  );
}

interface InputProps {
  label: string;
  name: string;
  type?: string;
  value: string;
  onChange: (
    e: React.ChangeEvent<HTMLInputElement>
  ) => void;
  placeholder?: string;
}

export function Input({
  label,
  name,
  type = "text",
  value,
  onChange,
  placeholder,
}: InputProps) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}

      <input
        required
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
      />
    </label>
  );
}

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

interface Catalog {
  roles: string[];
  types: string[];
  difficulties: string[];
}

interface InterviewForm {
  role: string;
  interview_type: string;
  difficulty: string;
  total_questions: number;
}

interface ApiValidationError {
  type?: string;
  loc?: (string | number)[];
  msg?: string;
  input?: unknown;
  ctx?: Record<string, unknown>;
}

function getErrorMessage(
  err: any,
  fallback: string
): string {
  const detail = err?.response?.data?.detail;

  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item: ApiValidationError | string) => {
        if (typeof item === "string") {
          return item;
        }

        const location = Array.isArray(item?.loc)
          ? item.loc
              .filter((part) => part !== "body")
              .join(" → ")
          : "";

        return location
          ? `${location}: ${item?.msg || "Invalid input"}`
          : item?.msg || "Invalid input";
      })
      .join("; ");
  }

  if (err?.message && !err?.response) {
    return err.message;
  }

  return fallback;
}

export default function Start() {
  const nav = useNavigate();

  const [catalog, setCatalog] = useState<Catalog>({
    roles: [],
    types: [],
    difficulties: [],
  });

  const [form, setForm] = useState<InterviewForm>({
    role: "",
    interview_type: "Technical",
    difficulty: "Intermediate",
    total_questions: 10,
  });

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCatalog() {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/catalog");
        const data = response.data || {};

        if (!active) return;

        const roles = Array.isArray(data.roles)
          ? data.roles
          : [];

        const types = Array.isArray(data.types)
          ? data.types
          : [];

        const difficulties = Array.isArray(data.difficulties)
          ? data.difficulties
          : [];

        setCatalog({
          roles,
          types,
          difficulties,
        });

        setForm((previous) => ({
          ...previous,
          role:
            roles.length > 0
              ? roles[0]
              : "",
          interview_type:
            types.includes(previous.interview_type)
              ? previous.interview_type
              : types[0] || "Technical",
          difficulty:
            difficulties.includes(previous.difficulty)
              ? previous.difficulty
              : difficulties[0] || "Intermediate",
        }));

        if (roles.length === 0) {
          setError(
            "No job roles are available. Please contact the administrator."
          );
        }
      } catch (err: any) {
        console.error("Failed to load interview catalog:", err);

        if (active) {
          setError(
            getErrorMessage(
              err,
              "Unable to load interview options. Please try again."
            )
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadCatalog();

    return () => {
      active = false;
    };
  }, []);

  async function startInterview(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");

    if (!form.role) {
      setError("Please select a job role.");
      return;
    }

    if (!form.interview_type) {
      setError("Please select an interview type.");
      return;
    }

    if (!form.difficulty) {
      setError("Please select a difficulty.");
      return;
    }

    if (
      !Number.isInteger(form.total_questions) ||
      form.total_questions < 10 ||
      form.total_questions > 20
    ) {
      setError(
        "Number of questions must be between 10 and 20."
      );
      return;
    }

    try {
      setStarting(true);

      const requestData: InterviewForm = {
        role: form.role,
        interview_type: form.interview_type,
        difficulty: form.difficulty,
        total_questions: form.total_questions,
      };

      const response = await api.post(
        "/interviews",
        requestData
      );

      const interviewId = response.data?.id;

      if (!interviewId) {
        throw new Error(
          "Interview ID was not returned by the server."
        );
      }

      nav(`/interview/${interviewId}`);
    } catch (err: any) {
      console.error("Failed to start interview:", err);

      setError(
        getErrorMessage(
          err,
          "Unable to start the interview. Please try again."
        )
      );
    } finally {
      setStarting(false);
    }
  }

  function updateForm(
    field: keyof InterviewForm,
    value: string | number
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  if (loading) {
    return (
      <div className="p-5 md:p-8">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-cyan-500" />

            <p className="mt-4 text-slate-600">
              Loading interview options...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 md:p-8">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-cyan-600">
            AI Interview
          </p>

          <h1 className="mt-1 text-3xl font-bold text-slate-950">
            Start AI Interview
          </h1>

          <p className="mt-2 max-w-2xl text-slate-600">
            Select your target role, interview type and difficulty.
            The system will generate an interview based on your
            selections and your candidate profile.
          </p>
        </div>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {/* Interview form */}
        <form
          onSubmit={startInterview}
          className="mt-8 rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <div className="grid gap-6 md:grid-cols-2">
            {/* Role */}
            <div>
              <label
                htmlFor="role"
                className="block text-sm font-semibold text-slate-700"
              >
                Job Role
              </label>

              <select
                id="role"
                required
                value={form.role}
                onChange={(event) =>
                  updateForm("role", event.target.value)
                }
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              >
                <option value="">
                  Select a role
                </option>

                {catalog.roles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>

            {/* Interview type */}
            <div>
              <label
                htmlFor="interview_type"
                className="block text-sm font-semibold text-slate-700"
              >
                Interview Type
              </label>

              <select
                id="interview_type"
                required
                value={form.interview_type}
                onChange={(event) =>
                  updateForm(
                    "interview_type",
                    event.target.value
                  )
                }
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              >
                {catalog.types.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {/* Difficulty */}
            <div>
              <label
                htmlFor="difficulty"
                className="block text-sm font-semibold text-slate-700"
              >
                Difficulty
              </label>

              <select
                id="difficulty"
                required
                value={form.difficulty}
                onChange={(event) =>
                  updateForm(
                    "difficulty",
                    event.target.value
                  )
                }
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              >
                {catalog.difficulties.map((difficulty) => (
                  <option
                    key={difficulty}
                    value={difficulty}
                  >
                    {difficulty}
                  </option>
                ))}
              </select>
            </div>

            {/* Number of questions */}
            <div>
              <label
                htmlFor="total_questions"
                className="block text-sm font-semibold text-slate-700"
              >
                Number of Questions
              </label>

              <input
                id="total_questions"
                type="number"
                min={10}
                max={20}
                step={1}
                required
                value={form.total_questions}
                onChange={(event) =>
                  updateForm(
                    "total_questions",
                    Number(event.target.value)
                  )
                }
                className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-slate-900 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              />

              <p className="mt-1 text-xs text-slate-500">
                Choose between 10 and 20 questions.
              </p>
            </div>
          </div>

          {/* Selected configuration */}
          <div className="mt-8 rounded-xl bg-slate-50 p-5">
            <h2 className="font-bold text-slate-900">
              Interview configuration
            </h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">
                  Role
                </p>

                <p className="mt-1 font-semibold text-slate-900">
                  {form.role || "Not selected"}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Type
                </p>

                <p className="mt-1 font-semibold text-slate-900">
                  {form.interview_type}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Difficulty
                </p>

                <p className="mt-1 font-semibold text-slate-900">
                  {form.difficulty}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Questions
                </p>

                <p className="mt-1 font-semibold text-slate-900">
                  {form.total_questions}
                </p>
              </div>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={
              starting ||
              !form.role ||
              !form.interview_type ||
              !form.difficulty
            }
            className="mt-8 w-full rounded-xl bg-slate-950 py-3.5 font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {starting
              ? "Creating interview..."
              : "Begin AI Interview"}
          </button>
        </form>

        {/* Information */}
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="text-2xl">🎯</div>

            <h3 className="mt-3 font-bold text-slate-900">
              Role focused
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Questions are selected according to your chosen
              career role.
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="text-2xl">🧠</div>

            <h3 className="mt-3 font-bold text-slate-900">
              AI analysis
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Your answers can be analyzed for relevance,
              completeness and technical quality.
            </p>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="text-2xl">📊</div>

            <h3 className="mt-3 font-bold text-slate-900">
              Performance report
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Complete the interview to see your performance
              report and recommendations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

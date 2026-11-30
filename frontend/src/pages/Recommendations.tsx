import { useEffect, useState } from "react";
import api from "../services/api";

interface Recommendation {
  id: number;
  skill: string;
  priority: string;
  recommendation: string;
  reason?: string;
}

export default function Recommendations() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadRecommendations() {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/recommendations");

        const result = Array.isArray(response.data)
          ? response.data
          : [];

        setRecommendations(result);
      } catch (err: any) {
        console.error("Recommendations loading error:", err);

        setError(
          err?.response?.data?.detail ||
            "Unable to load recommendations. Please try again."
        );
      } finally {
        setLoading(false);
      }
    }

    loadRecommendations();
  }, []);

  function getPriorityClass(priority: string) {
    const value = priority?.toLowerCase();

    if (value === "high") {
      return "bg-red-100 text-red-700";
    }

    if (value === "medium") {
      return "bg-amber-100 text-amber-700";
    }

    if (value === "low") {
      return "bg-emerald-100 text-emerald-700";
    }

    return "bg-slate-100 text-slate-700";
  }

  if (loading) {
    return (
      <div className="p-5 md:p-8">
        <div className="rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">
            Recommendations
          </h1>

          <p className="mt-3 text-slate-500">
            Analyzing your performance and preparing recommendations...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-5 md:p-8">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8">
          <h1 className="text-2xl font-bold text-red-700">
            Unable to load recommendations
          </h1>

          <p className="mt-3 text-red-600">{error}</p>

          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-slate-950 px-5 py-3 font-bold text-white"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-slate-50 p-5 md:p-8">
      {/* Header */}
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-cyan-600">
          AI Career Guidance
        </p>

        <h1 className="mt-1 text-3xl font-bold text-slate-900">
          Recommendations
        </h1>

        <p className="mt-2 max-w-3xl text-slate-500">
          Personalized recommendations based on your interview
          performance, skill gaps, and areas that need improvement.
        </p>
      </div>

      {/* No recommendations */}
      {recommendations.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-8 shadow-sm">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-cyan-100">
              <span className="text-2xl">💡</span>
            </div>

            <h2 className="mt-5 text-2xl font-bold text-slate-900">
              No recommendations yet
            </h2>

            <p className="mt-3 text-slate-500">
              Complete a mock interview first. After your answers are
              analyzed, the system will identify skill gaps and create
              personalized recommendations for you.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Summary */}
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Total Recommendations
              </p>

              <p className="mt-2 text-3xl font-bold text-slate-900">
                {recommendations.length}
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                High Priority
              </p>

              <p className="mt-2 text-3xl font-bold text-red-600">
                {
                  recommendations.filter(
                    (x) => x.priority?.toLowerCase() === "high"
                  ).length
                }
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Skills to Improve
              </p>

              <p className="mt-2 text-3xl font-bold text-cyan-600">
                {
                  new Set(
                    recommendations
                      .map((x) => x.skill)
                      .filter(Boolean)
                  ).size
                }
              </p>
            </div>
          </div>

          {/* Recommendation cards */}
          <div className="mt-8">
            <h2 className="text-xl font-bold text-slate-900">
              Your Personalized Recommendations
            </h2>

            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              {recommendations.map((item, index) => (
                <div
                  key={item.id ?? index}
                  className="rounded-2xl bg-white p-6 shadow-sm transition hover:shadow-md"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Skill Gap
                      </p>

                      <h3 className="mt-1 text-xl font-bold text-slate-900">
                        {item.skill || "General Interview Skills"}
                      </h3>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${getPriorityClass(
                        item.priority
                      )}`}
                    >
                      {item.priority || "Normal"}
                    </span>
                  </div>

                  <div className="mt-5 rounded-xl bg-slate-50 p-4">
                    <p className="text-sm font-semibold text-slate-700">
                      Recommended Action
                    </p>

                    <p className="mt-2 leading-7 text-slate-600">
                      {item.recommendation ||
                        "Practice this skill using additional interview questions."}
                    </p>
                  </div>

                  {item.reason && (
                    <div className="mt-4">
                      <p className="text-sm font-semibold text-slate-700">
                        Why this was recommended
                      </p>

                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        {item.reason}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Practice guidance */}
          <div className="mt-8 rounded-2xl border border-cyan-100 bg-cyan-50 p-6">
            <h2 className="text-lg font-bold text-slate-900">
              How to use these recommendations
            </h2>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <div>
                <p className="font-semibold text-slate-900">
                  1. Focus on priority
                </p>

                <p className="mt-1 text-sm text-slate-600">
                  Start with high-priority skill gaps identified from
                  your interview performance.
                </p>
              </div>

              <div>
                <p className="font-semibold text-slate-900">
                  2. Practice
                </p>

                <p className="mt-1 text-sm text-slate-600">
                  Study the recommended skill and practice related
                  interview questions.
                </p>
              </div>

              <div>
                <p className="font-semibold text-slate-900">
                  3. Re-test
                </p>

                <p className="mt-1 text-sm text-slate-600">
                  Take another mock interview and compare your
                  performance with previous attempts.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../services/api";

interface ReportData {
  overall?: number;
  technical?: number;
  relevance?: number;
  communication?: number;
  problem_solving?: number;
  behavioral?: number;
  strengths?: string | string[];
  weaknesses?: string | string[];
}

interface ResultData {
  interview?: {
    id: number;
    role?: string;
    type?: string;
    difficulty?: string;
  };
  report?: ReportData;
  skill_gaps?: any[];
  recommendations?: any[];
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
}

function toTextList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        typeof item === "string"
          ? item
          : item?.text || item?.title || item?.description || ""
      )
      .filter(Boolean);
  }

  if (typeof value === "string" && value.trim()) {
    return value
      .split(/\s*\|\s*/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

export default function Result() {
  const { id } = useParams();

  const [result, setResult] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadResult() {
      if (!id) {
        setError("Interview result ID is missing.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await api.get(`/results/${id}`);

        if (!response.data?.report) {
          setResult(null);
          setError("Performance report data is unavailable.");
          return;
        }

        setResult(response.data);
      } catch (err: any) {
        const detail = err.response?.data?.detail;

        if (typeof detail === "string") {
          setError(detail);
        } else {
          setError("Unable to load interview results.");
        }
      } finally {
        setLoading(false);
      }
    }

    loadResult();
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="rounded-2xl bg-white p-8 text-center shadow">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-cyan-600" />
          <h2 className="text-lg font-bold text-slate-900">
            Loading results...
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Please wait while we prepare your performance report.
          </p>
        </div>
      </div>
    );
  }

  if (error || !result?.report) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-xl">
            !
          </div>

          <h2 className="text-xl font-bold text-slate-900">
            Unable to load results
          </h2>

          <p className="mt-2 text-sm text-red-600">
            {error || "Performance report is not available."}
          </p>

          <Link
            to="/history"
            className="mt-6 inline-block rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Back to interview history
          </Link>
        </div>
      </div>
    );
  }

  // IMPORTANT:
  // Backend returns scores inside response.data.report.
  const report = result.report;

  const overall = toNumber(report.overall);
  const technical = toNumber(report.technical);
  const relevance = toNumber(report.relevance);
  const communication = toNumber(report.communication);
  const problemSolving = toNumber(report.problem_solving);
  const behavioral = toNumber(report.behavioral);

  // The current backend PerformanceReport model does not
  // contain a completeness field.
  const completeness: number | null = null;

  const strengths = toTextList(report.strengths);
  const weaknesses = toTextList(report.weaknesses);

  const skillGaps = Array.isArray(result.skill_gaps)
    ? result.skill_gaps
    : [];

  const recommendations = Array.isArray(result.recommendations)
    ? result.recommendations
    : [];

  function getScoreClass(score: number | null) {
    if (score === null) return "text-slate-400";
    if (score >= 80) return "text-green-600";
    if (score >= 60) return "text-amber-600";
    return "text-red-600";
  }

  function getProgressClass(score: number | null) {
    if (score === null) return "bg-slate-300";
    if (score >= 80) return "bg-green-500";
    if (score >= 60) return "bg-amber-500";
    return "bg-red-500";
  }

  function getRecommendationText(item: any) {
    if (typeof item === "string") return item;

    return (
      item?.recommendation ||
      item?.title ||
      item?.description ||
      item?.message ||
      item?.text ||
      "Practice this area regularly."
    );
  }

  function getSkillGapText(item: any) {
    if (typeof item === "string") return item;

    return (
      item?.skill ||
      item?.name ||
      item?.title ||
      item?.description ||
      "Skill improvement needed"
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
          <div>
            <p className="text-sm font-medium text-cyan-700">
              AI Mock Interview
            </p>

            <h1 className="text-2xl font-bold text-slate-900">
              Interview Performance Report
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Review your performance, strengths and areas for improvement.
            </p>

            {result.interview && (
              <p className="mt-2 text-xs text-slate-500">
                Interview #{result.interview.id}
                {result.interview.role
                  ? ` • ${result.interview.role}`
                  : ""}
              </p>
            )}
          </div>

          <Link
            to="/dashboard"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Dashboard
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">

        {/* Overall Score */}
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl bg-slate-950 p-8 text-white shadow-lg lg:col-span-1">
            <p className="text-sm font-medium text-slate-400">
              Overall Score
            </p>

            <div className="mt-4 flex items-end gap-2">
              <span className="text-6xl font-black">
                {overall === null ? "—" : Math.round(overall)}
              </span>

              <span className="mb-2 text-xl text-slate-400">
                /100
              </span>
            </div>

            <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-700">
              <div
                className="h-full rounded-full bg-cyan-400 transition-all"
                style={{
                  width: `${Math.min(
                    Math.max(overall ?? 0, 0),
                    100
                  )}%`,
                }}
              />
            </div>

            <p className="mt-4 text-sm text-slate-400">
              Your overall performance based on the interview evaluation.
            </p>
          </div>

          {/* Performance Summary */}
          <div className="rounded-2xl bg-white p-6 shadow-sm lg:col-span-2">
            <h2 className="text-xl font-bold text-slate-900">
              Performance Summary
            </h2>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <ScoreCard
                title="Technical"
                score={technical}
                getScoreClass={getScoreClass}
                getProgressClass={getProgressClass}
              />

              <ScoreCard
                title="Relevance"
                score={relevance}
                getScoreClass={getScoreClass}
                getProgressClass={getProgressClass}
              />

              <ScoreCard
                title="Completeness"
                score={completeness}
                getScoreClass={getScoreClass}
                getProgressClass={getProgressClass}
              />

              <ScoreCard
                title="Communication"
                score={communication}
                getScoreClass={getScoreClass}
                getProgressClass={getProgressClass}
              />

              <ScoreCard
                title="Problem Solving"
                score={problemSolving}
                getScoreClass={getScoreClass}
                getProgressClass={getProgressClass}
              />

              <ScoreCard
                title="Behavioral"
                score={behavioral}
                getScoreClass={getScoreClass}
                getProgressClass={getProgressClass}
              />
            </div>
          </div>
        </section>

        {/* Strengths and Weaknesses */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-700">
                ✓
              </div>

              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Strengths
                </h2>
                <p className="text-sm text-slate-500">
                  Areas where your performance was strong.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {strengths.length > 0 ? (
                strengths.map((item, index) => (
                  <div
                    key={index}
                    className="rounded-xl bg-green-50 p-4 text-sm text-green-800"
                  >
                    <span className="mr-2 font-bold">✓</span>
                    {item}
                  </div>
                ))
              ) : (
                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  No specific strengths were recorded.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-700">
                !
              </div>

              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Areas to Improve
                </h2>
                <p className="text-sm text-slate-500">
                  Topics that need additional practice.
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {weaknesses.length > 0 ? (
                weaknesses.map((item, index) => (
                  <div
                    key={index}
                    className="rounded-xl bg-red-50 p-4 text-sm text-red-800"
                  >
                    <span className="mr-2 font-bold">!</span>
                    {item}
                  </div>
                ))
              ) : (
                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  No specific weaknesses were recorded.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Skill Gaps */}
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Skill Gaps
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Skills that may require additional preparation.
            </p>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {skillGaps.length > 0 ? (
              skillGaps.map((item, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {getSkillGapText(item)}
                    </span>

                    <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-700">
                      {item?.priority || "Practice"}
                    </span>
                  </div>

                  {item?.score !== undefined && (
                    <p className="text-sm text-slate-500">
                      Current score:{" "}
                      <span className="font-semibold">
                        {Math.round(Number(item.score))}
                      </span>
                    </p>
                  )}
                </div>
              ))
            ) : (
              <div className="col-span-full rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                No skill gaps identified from this interview.
              </div>
            )}
          </div>
        </section>

        {/* Recommendations */}
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Recommendations
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Suggested actions based on your interview performance.
            </p>
          </div>

          <div className="mt-5 space-y-3">
            {recommendations.length > 0 ? (
              recommendations.map((item, index) => (
                <div
                  key={index}
                  className="flex gap-4 rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-100 font-bold text-cyan-700">
                    {index + 1}
                  </div>

                  <div>
                    <p className="font-medium text-slate-800">
                      {getRecommendationText(item)}
                    </p>

                    {item?.priority && (
                      <span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                        Priority: {item.priority}
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                No recommendations are available yet.
              </div>
            )}
          </div>
        </section>

        {/* Actions */}
        <section className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            to="/start"
            className="rounded-xl bg-slate-950 px-6 py-3 text-center text-sm font-bold text-white hover:bg-slate-800"
          >
            Take Another Interview
          </Link>

          <Link
            to="/analytics"
            className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-center text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            View Analytics
          </Link>

          <Link
            to="/history"
            className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-center text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Interview History
          </Link>
        </section>
      </div>
    </main>
  );
}

interface ScoreCardProps {
  title: string;
  score: number | null;
  getScoreClass: (score: number | null) => string;
  getProgressClass: (score: number | null) => string;
}

function ScoreCard({
  title,
  score,
  getScoreClass,
  getProgressClass,
}: ScoreCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-700">
          {title}
        </span>

        <span
          className={`text-lg font-bold ${getScoreClass(score)}`}
        >
          {score === null ? "N/A" : Math.round(score)}
        </span>
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all ${getProgressClass(
            score
          )}`}
          style={{
            width: `${Math.min(
              Math.max(score ?? 0, 0),
              100
            )}%`,
          }}
        />
      </div>
    </div>
  );
}

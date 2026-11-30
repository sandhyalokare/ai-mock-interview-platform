import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

interface Interview {
  id?: number;
  interview_id?: number;

  role?: string;
  job_role?: string;

  type?: string;
  interview_type?: string;

  difficulty?: string;

  score?: number;
  overall_score?: number;

  duration?: number;
  duration_seconds?: number;

  created_at?: string;
  completed_at?: string;
  started_at?: string;

  status?: string;

  strengths?: any[];
  weaknesses?: any[];

  [key: string]: any;
}

export default function History() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadHistory() {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/interviews");

        /*
         * Support both:
         *
         * [
         *   {...},
         *   {...}
         * ]
         *
         * and:
         *
         * {
         *   interviews: [...]
         * }
         */
        const data = response.data;

        if (Array.isArray(data)) {
          setInterviews(data);
        } else if (Array.isArray(data?.interviews)) {
          setInterviews(data.interviews);
        } else if (Array.isArray(data?.items)) {
          setInterviews(data.items);
        } else {
          setInterviews([]);
        }
      } catch (err: any) {
        const detail = err.response?.data?.detail;

        if (typeof detail === "string") {
          setError(detail);
        } else {
          setError("Unable to load interview history.");
        }
      } finally {
        setLoading(false);
      }
    }

    loadHistory();
  }, []);

  function getInterviewId(interview: Interview) {
    return interview.id || interview.interview_id;
  }

  function getScore(interview: Interview) {
    return Number(
      interview.overall_score ??
        interview.score ??
        0
    );
  }

  function getRole(interview: Interview) {
    return (
      interview.role ||
      interview.job_role ||
      "Unknown Role"
    );
  }

  function getType(interview: Interview) {
    return (
      interview.type ||
      interview.interview_type ||
      "Mixed"
    );
  }

  function getDate(interview: Interview) {
    const date =
      interview.completed_at ||
      interview.created_at ||
      interview.started_at;

    if (!date) {
      return "Date unavailable";
    }

    try {
      return new Date(date).toLocaleDateString(
        "en-IN",
        {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }
      );
    } catch {
      return "Date unavailable";
    }
  }

  function getDuration(interview: Interview) {
    const seconds =
      interview.duration_seconds;

    if (seconds !== undefined && seconds !== null) {
      const totalSeconds = Number(seconds);

      if (!Number.isNaN(totalSeconds)) {
        const minutes = Math.floor(
          totalSeconds / 60
        );

        const remainingSeconds =
          totalSeconds % 60;

        if (minutes === 0) {
          return `${remainingSeconds}s`;
        }

        return `${minutes}m ${remainingSeconds}s`;
      }
    }

    if (
      interview.duration !== undefined &&
      interview.duration !== null
    ) {
      return `${interview.duration} min`;
    }

    return "—";
  }

  function getScoreClass(score: number) {
    if (score >= 80) {
      return "bg-green-100 text-green-700";
    }

    if (score >= 60) {
      return "bg-amber-100 text-amber-700";
    }

    return "bg-red-100 text-red-700";
  }

  function getScoreTextClass(score: number) {
    if (score >= 80) {
      return "text-green-600";
    }

    if (score >= 60) {
      return "text-amber-600";
    }

    return "text-red-600";
  }

  function getStatusClass(status?: string) {
    const value = status?.toLowerCase();

    if (
      value === "completed" ||
      value === "complete"
    ) {
      return "bg-green-100 text-green-700";
    }

    if (
      value === "in_progress" ||
      value === "started"
    ) {
      return "bg-blue-100 text-blue-700";
    }

    if (
      value === "expired" ||
      value === "cancelled" ||
      value === "canceled"
    ) {
      return "bg-red-100 text-red-700";
    }

    return "bg-slate-100 text-slate-600";
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="mx-auto flex min-h-screen max-w-6xl items-center justify-center px-4">
          <div className="rounded-2xl bg-white p-8 text-center shadow">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-cyan-600" />

            <h2 className="text-lg font-bold text-slate-900">
              Loading history...
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Fetching your previous interviews.
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50">

      {/* Header */}
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
          <div>
            <p className="text-sm font-semibold text-cyan-700">
              AI Mock Interview
            </p>

            <h1 className="text-2xl font-bold text-slate-900">
              Interview History
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Review your previous interview sessions and results.
            </p>
          </div>

          <Link
            to="/start"
            className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
          >
            Start Interview
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">

        {/* Error */}
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Empty State */}
        {!error && interviews.length === 0 && (
          <div className="rounded-2xl bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-cyan-50 text-2xl">
              🎯
            </div>

            <h2 className="mt-5 text-xl font-bold text-slate-900">
              No interviews yet
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              You haven't completed any mock interviews yet.
              Start your first AI-powered interview to begin
              tracking your performance.
            </p>

            <Link
              to="/start"
              className="mt-6 inline-block rounded-xl bg-slate-950 px-6 py-3 text-sm font-bold text-white hover:bg-slate-800"
            >
              Start Your First Interview
            </Link>
          </div>
        )}

        {/* Desktop Table */}
        {interviews.length > 0 && (
          <>
            <div className="hidden overflow-hidden rounded-2xl bg-white shadow-sm md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b bg-slate-50">
                    <tr>
                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                        Date
                      </th>

                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                        Role
                      </th>

                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                        Type
                      </th>

                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                        Difficulty
                      </th>

                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                        Score
                      </th>

                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                        Duration
                      </th>

                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                        Status
                      </th>

                      <th className="px-5 py-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {interviews.map(
                      (interview, index) => {
                        const interviewId =
                          getInterviewId(interview);

                        const score =
                          getScore(interview);

                        return (
                          <tr
                            key={
                              interviewId ??
                              `interview-${index}`
                            }
                            className="transition hover:bg-slate-50"
                          >
                            {/* Date */}
                            <td className="whitespace-nowrap px-5 py-5 text-sm text-slate-600">
                              {getDate(interview)}
                            </td>

                            {/* Role */}
                            <td className="px-5 py-5">
                              <div className="font-semibold text-slate-900">
                                {getRole(interview)}
                              </div>
                            </td>

                            {/* Type */}
                            <td className="px-5 py-5 text-sm text-slate-600">
                              {getType(interview)}
                            </td>

                            {/* Difficulty */}
                            <td className="px-5 py-5">
                              <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
                                {interview.difficulty ||
                                  "—"}
                              </span>
                            </td>

                            {/* Score */}
                            <td className="px-5 py-5">
                              <span
                                className={`rounded-full px-3 py-1 text-sm font-bold ${getScoreClass(
                                  score
                                )}`}
                              >
                                {Math.round(score)}
                                /100
                              </span>
                            </td>

                            {/* Duration */}
                            <td className="px-5 py-5 text-sm text-slate-600">
                              {getDuration(interview)}
                            </td>

                            {/* Status */}
                            <td className="px-5 py-5">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusClass(
                                  interview.status
                                )}`}
                              >
                                {interview.status ||
                                  "Completed"}
                              </span>
                            </td>

                            {/* Action */}
                            <td className="px-5 py-5">
                              {interviewId ? (
                                <Link
                                  to={`/results/${interviewId}`}
                                  className="text-sm font-semibold text-cyan-700 hover:text-cyan-900 hover:underline"
                                >
                                  View Result
                                </Link>
                              ) : (
                                <span className="text-sm text-slate-400">
                                  Not available
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Cards */}
            <div className="space-y-4 md:hidden">
              {interviews.map(
                (interview, index) => {
                  const interviewId =
                    getInterviewId(interview);

                  const score =
                    getScore(interview);

                  return (
                    <div
                      key={
                        interviewId ??
                        `mobile-interview-${index}`
                      }
                      className="rounded-2xl bg-white p-5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-medium text-slate-500">
                            {getDate(interview)}
                          </p>

                          <h2 className="mt-1 text-lg font-bold text-slate-900">
                            {getRole(interview)}
                          </h2>
                        </div>

                        <span
                          className={`rounded-full px-3 py-1 text-sm font-bold ${getScoreClass(
                            score
                          )}`}
                        >
                          {Math.round(score)}
                          /100
                        </span>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-xs text-slate-500">
                            Type
                          </p>

                          <p className="mt-1 text-sm font-semibold text-slate-800">
                            {getType(interview)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-xs text-slate-500">
                            Difficulty
                          </p>

                          <p className="mt-1 text-sm font-semibold text-slate-800">
                            {interview.difficulty ||
                              "—"}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-xs text-slate-500">
                            Duration
                          </p>

                          <p className="mt-1 text-sm font-semibold text-slate-800">
                            {getDuration(interview)}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-xs text-slate-500">
                            Status
                          </p>

                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-1 text-xs font-semibold ${getStatusClass(
                              interview.status
                            )}`}
                          >
                            {interview.status ||
                              "Completed"}
                          </span>
                        </div>
                      </div>

                      {interviewId && (
                        <Link
                          to={`/results/${interviewId}`}
                          className="mt-5 block rounded-xl bg-slate-950 px-4 py-3 text-center text-sm font-bold text-white hover:bg-slate-800"
                        >
                          View Performance Report
                        </Link>
                      )}
                    </div>
                  );
                }
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
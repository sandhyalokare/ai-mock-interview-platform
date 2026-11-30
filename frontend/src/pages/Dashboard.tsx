import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

interface Profile {
  full_name?: string;
  email?: string;
  target_role?: string;
  preferred_interview_type?: string;
  skills?: string;
  experience?: string;
  [key: string]: any;
}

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
  status?: string;
  created_at?: string;
  completed_at?: string;
  [key: string]: any;
}

interface Analytics {
  overall_score?: number;
  average_score?: number;
  total_interviews?: number;
  strongest_skill?: string;
  weakest_skill?: string;
  improvement_percentage?: number;
  [key: string]: any;
}

export default function Dashboard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [analytics, setAnalytics] =
    useState<Analytics | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        setLoading(true);
        setError("");

        const [
          profileResponse,
          interviewsResponse,
          analyticsResponse,
        ] = await Promise.all([
          api.get("/profile"),
          api.get("/interviews"),
          api.get("/analytics"),
        ]);

        setProfile(profileResponse.data);

        const interviewData =
          interviewsResponse.data;

        if (Array.isArray(interviewData)) {
          setInterviews(interviewData);
        } else if (
          Array.isArray(interviewData?.interviews)
        ) {
          setInterviews(interviewData.interviews);
        } else if (
          Array.isArray(interviewData?.items)
        ) {
          setInterviews(interviewData.items);
        } else {
          setInterviews([]);
        }

        setAnalytics(
          analyticsResponse.data || {}
        );
      } catch (err: any) {
        const detail = err.response?.data?.detail;

        if (typeof detail === "string") {
          setError(detail);
        } else {
          setError(
            "Unable to load your dashboard. Please try again."
          );
        }
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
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
      "Interview"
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
    const value =
      interview.completed_at ||
      interview.created_at;

    if (!value) {
      return "Date unavailable";
    }

    try {
      return new Date(value).toLocaleDateString(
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

  function getOverallScore() {
    if (
      analytics?.overall_score !== undefined
    ) {
      return Number(analytics.overall_score);
    }

    if (
      analytics?.average_score !== undefined
    ) {
      return Number(analytics.average_score);
    }

    if (interviews.length === 0) {
      return 0;
    }

    const completed = interviews.filter(
      (item) => {
        const status =
          item.status?.toLowerCase();

        return (
          !status ||
          status === "completed" ||
          status === "complete"
        );
      }
    );

    if (completed.length === 0) {
      return 0;
    }

    const total = completed.reduce(
      (sum, item) =>
        sum + getScore(item),
      0
    );

    return total / completed.length;
  }

  function getTotalInterviews() {
    if (
      analytics?.total_interviews !== undefined
    ) {
      return Number(
        analytics.total_interviews
      );
    }

    return interviews.length;
  }

  function getScoreClass(score: number) {
    if (score >= 80) {
      return "text-green-600";
    }

    if (score >= 60) {
      return "text-amber-600";
    }

    return "text-red-600";
  }

  function getScoreBackground(score: number) {
    if (score >= 80) {
      return "bg-green-50";
    }

    if (score >= 60) {
      return "bg-amber-50";
    }

    return "bg-red-50";
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50">
        <div className="flex min-h-screen items-center justify-center px-4">
          <div className="rounded-2xl bg-white p-8 text-center shadow">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-cyan-600" />

            <h2 className="text-lg font-bold text-slate-900">
              Loading dashboard...
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Preparing your performance overview.
            </p>
          </div>
        </div>
      </main>
    );
  }

  const overallScore = getOverallScore();
  const totalInterviews = getTotalInterviews();

  const recentInterviews =
    interviews.slice(0, 5);

  return (
    <main className="min-h-screen bg-slate-50">

      {/* Header */}
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">

          <div>
            <p className="text-sm font-semibold text-cyan-700">
              AI Mock Interview
            </p>

            <h1 className="text-2xl font-bold text-slate-900">
              Dashboard
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Track your interview preparation and performance.
            </p>
          </div>

          <Link
            to="/start"
            className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800"
          >
            Start Interview
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">

        {/* Error */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Welcome */}
        <section className="rounded-2xl bg-slate-950 p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">

            <div>
              <p className="text-sm text-slate-400">
                Welcome back
              </p>

              <h2 className="mt-1 text-3xl font-black">
                {profile?.full_name ||
                  "Candidate"}
              </h2>

              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
                Keep practicing, review your previous
                performance, and improve your interview
                skills step by step.
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Target Role
              </p>

              <p className="mt-1 text-lg font-bold">
                {profile?.target_role ||
                  "Not specified"}
              </p>
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

          {/* Overall */}
          <StatCard
            title="Overall Score"
            value={`${Math.round(
              overallScore
            )}%`}
            subtitle="Average performance"
            icon="★"
            valueClass={getScoreClass(
              overallScore
            )}
          />

          {/* Interviews */}
          <StatCard
            title="Interviews"
            value={String(totalInterviews)}
            subtitle="Total sessions"
            icon="▣"
          />

          {/* Strongest */}
          <StatCard
            title="Strongest Skill"
            value={
              analytics?.strongest_skill ||
              "Not available"
            }
            subtitle="Current strength"
            icon="✓"
          />

          {/* Weakest */}
          <StatCard
            title="Weakest Skill"
            value={
              analytics?.weakest_skill ||
              "Not available"
            }
            subtitle="Focus area"
            icon="!"
          />
        </section>

        {/* Main Content */}
        <section className="grid gap-6 lg:grid-cols-3">

          {/* Recent Interviews */}
          <div className="rounded-2xl bg-white p-6 shadow-sm lg:col-span-2">

            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Recent Interviews
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Your latest mock interview sessions.
                </p>
              </div>

              <Link
                to="/history"
                className="text-sm font-semibold text-cyan-700 hover:text-cyan-900"
              >
                View all
              </Link>
            </div>

            {recentInterviews.length === 0 ? (
              <div className="mt-6 rounded-xl bg-slate-50 p-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cyan-100 text-cyan-700">
                  🎯
                </div>

                <h3 className="mt-4 font-bold text-slate-900">
                  No interviews yet
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Start your first AI mock interview
                  to begin tracking your progress.
                </p>

                <Link
                  to="/start"
                  className="mt-4 inline-block rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-bold text-white"
                >
                  Start Interview
                </Link>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {recentInterviews.map(
                  (interview, index) => {
                    const interviewId =
                      getInterviewId(
                        interview
                      );

                    const score =
                      getScore(interview);

                    return (
                      <div
                        key={
                          interviewId ??
                          `recent-${index}`
                        }
                        className="flex flex-col gap-4 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-4">

                          <div
                            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${getScoreBackground(
                              score
                            )} ${getScoreClass(
                              score
                            )}`}
                          >
                            {Math.round(
                              score
                            )}
                          </div>

                          <div>
                            <h3 className="font-bold text-slate-900">
                              {getRole(
                                interview
                              )}
                            </h3>

                            <p className="mt-1 text-xs text-slate-500">
                              {getType(
                                interview
                              )}{" "}
                              •{" "}
                              {interview.difficulty ||
                                "Standard"}{" "}
                              •{" "}
                              {getDate(
                                interview
                              )}
                            </p>
                          </div>
                        </div>

                        {interviewId && (
                          <Link
                            to={`/results/${interviewId}`}
                            className="rounded-lg border border-slate-300 px-4 py-2 text-center text-sm font-semibold text-slate-700 hover:bg-white"
                          >
                            View Result
                          </Link>
                        )}
                      </div>
                    );
                  }
                )}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="rounded-2xl bg-white p-6 shadow-sm">

            <h2 className="text-xl font-bold text-slate-900">
              Quick Actions
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Continue your preparation.
            </p>

            <div className="mt-5 space-y-3">

              <QuickAction
                to="/start"
                title="Start Interview"
                description="Practice with AI-generated questions"
                icon="▶"
              />

              <QuickAction
                to="/analytics"
                title="View Analytics"
                description="Track your performance trends"
                icon="▥"
              />

              <QuickAction
                to="/recommendations"
                title="Recommendations"
                description="See personalized improvement areas"
                icon="★"
              />

              <QuickAction
                to="/profile"
                title="Update Profile"
                description="Keep your career information updated"
                icon="◉"
              />

              <QuickAction
                to="/resume"
                title="Manage Resume"
                description="Upload or update your resume"
                icon="□"
              />

            </div>
          </div>
        </section>

        {/* Progress / Improvement */}
        <section className="grid gap-6 lg:grid-cols-2">

          {/* Improvement */}
          <div className="rounded-2xl bg-white p-6 shadow-sm">

            <h2 className="text-xl font-bold text-slate-900">
              Improvement
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Your recent performance progress.
            </p>

            <div className="mt-6 flex items-center gap-5">

              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-cyan-50">
                <span className="text-xl font-black text-cyan-700">
                  {analytics?.improvement_percentage !==
                  undefined
                    ? `${Math.round(
                        Number(
                          analytics.improvement_percentage
                        )
                      )}%`
                    : "—"}
                </span>
              </div>

              <div>
                <p className="font-bold text-slate-900">
                  Performance change
                </p>

                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Continue taking interviews regularly
                  to build a reliable performance trend.
                </p>
              </div>

            </div>
          </div>

          {/* Profile */}
          <div className="rounded-2xl bg-white p-6 shadow-sm">

            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Profile
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Your current interview preferences.
                </p>
              </div>

              <Link
                to="/profile"
                className="text-sm font-semibold text-cyan-700 hover:text-cyan-900"
              >
                Edit
              </Link>
            </div>

            <div className="mt-5 space-y-3">

              <ProfileRow
                label="Email"
                value={
                  profile?.email ||
                  "Not available"
                }
              />

              <ProfileRow
                label="Target Role"
                value={
                  profile?.target_role ||
                  "Not specified"
                }
              />

              <ProfileRow
                label="Interview Type"
                value={
                  profile?.preferred_interview_type ||
                  "Not specified"
                }
              />

              <ProfileRow
                label="Experience"
                value={
                  profile?.experience ||
                  "Not specified"
                }
              />

            </div>
          </div>
        </section>

      </div>
    </main>
  );
}

/*
 * Statistics card
 */
function StatCard({
  title,
  value,
  subtitle,
  icon,
  valueClass = "text-slate-900",
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-500">
          {title}
        </span>

        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-700">
          {icon}
        </span>
      </div>

      <p
        className={`mt-4 truncate text-2xl font-black ${valueClass}`}
      >
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-500">
        {subtitle}
      </p>
    </div>
  );
}

/*
 * Quick action
 */
function QuickAction({
  to,
  title,
  description,
  icon,
}: {
  to: string;
  title: string;
  description: string;
  icon: string;
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-cyan-200 hover:bg-cyan-50"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-bold text-slate-700">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="font-semibold text-slate-900">
          {title}
        </p>

        <p className="truncate text-xs text-slate-500">
          {description}
        </p>
      </div>
    </Link>
  );
}

/*
 * Profile row
 */
function ProfileRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-4 py-3">
      <span className="text-sm text-slate-500">
        {label}
      </span>

      <span className="max-w-[60%] truncate text-right text-sm font-semibold text-slate-800">
        {value}
      </span>
    </div>
  );
}
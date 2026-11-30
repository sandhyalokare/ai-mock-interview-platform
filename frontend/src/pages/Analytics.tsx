import { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import api from "../services/api";
import Card from "../components/Card";

interface AnalyticsData {
  count: number;
  average: number;
  strongest: string;
  weakest: string;
  trend: {
    label: string;
    score: number;
    technical?: number;
    communication?: number;
  }[];
}

export default function Analytics() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadAnalytics() {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/analytics");

        setData({
          count: response.data?.count ?? 0,
          average: response.data?.average ?? 0,
          strongest: response.data?.strongest ?? "No data",
          weakest: response.data?.weakest ?? "No data",
          trend: Array.isArray(response.data?.trend)
            ? response.data.trend
            : [],
        });
      } catch (err: any) {
        console.error("Analytics loading error:", err);

        setError(
          err?.response?.data?.detail ||
            "Unable to load analytics. Please try again."
        );
      } finally {
        setLoading(false);
      }
    }

    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="p-5 md:p-8">
        <div className="rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold">Performance Analytics</h1>
          <p className="mt-3 text-slate-500">
            Loading your performance analytics...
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
            Unable to load analytics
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

  if (!data) {
    return (
      <div className="p-5 md:p-8">
        <div className="rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold">Performance Analytics</h1>
          <p className="mt-3 text-slate-500">
            No analytics data available yet.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-slate-50 p-5 md:p-8">
      {/* Header */}
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-cyan-600">
          Performance
        </p>

        <h1 className="mt-1 text-3xl font-bold text-slate-900">
          Performance Analytics
        </h1>

        <p className="mt-2 text-slate-500">
          Track your interview performance, strengths, weaknesses, and
          improvement over time.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          title="Interviews"
          value={String(data.count)}
          note="Completed interviews"
        />

        <Card
          title="Average Score"
          value={`${Math.round(Number(data.average) || 0)}%`}
          note="Across your interviews"
        />

        <Card
          title="Strongest Skill"
          value={data.strongest || "No data"}
          note="Based on your performance"
        />

        <Card
          title="Weakest Skill"
          value={data.weakest || "No data"}
          note="Area to improve"
        />
      </div>

      {/* Score Trend */}
      <div className="mt-8 rounded-2xl bg-white p-5 shadow-sm md:p-7">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Interview Score Trend
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Your scores across completed interviews.
          </p>
        </div>

        {data.trend.length === 0 ? (
          <div className="mt-8 flex min-h-[300px] items-center justify-center rounded-xl bg-slate-50">
            <div className="text-center">
              <p className="text-lg font-semibold text-slate-700">
                No interview data yet
              </p>

              <p className="mt-2 text-sm text-slate-500">
                Complete an interview to see your performance trend.
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-6 h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data.trend}
                margin={{
                  top: 10,
                  right: 20,
                  left: 0,
                  bottom: 10,
                }}
              >
                <CartesianGrid strokeDasharray="3 3" />

                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12 }}
                />

                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 12 }}
                />

                <Tooltip />

                <Line
                  type="monotone"
                  dataKey="score"
                  name="Overall"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />

                <Line
                  type="monotone"
                  dataKey="technical"
                  name="Technical"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />

                <Line
                  type="monotone"
                  dataKey="communication"
                  name="Communication"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Analytics Explanation */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">
            Your Strength
          </h2>

          <div className="mt-5 rounded-xl bg-emerald-50 p-5">
            <p className="text-sm font-medium text-emerald-700">
              Strongest skill
            </p>

            <p className="mt-2 text-2xl font-bold text-emerald-900">
              {data.strongest || "No data available"}
            </p>

            <p className="mt-2 text-sm text-emerald-700">
              Continue practicing this skill while applying it to
              more advanced interview questions.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">
            Improvement Area
          </h2>

          <div className="mt-5 rounded-xl bg-amber-50 p-5">
            <p className="text-sm font-medium text-amber-700">
              Weakest skill
            </p>

            <p className="mt-2 text-2xl font-bold text-amber-900">
              {data.weakest || "No data available"}
            </p>

            <p className="mt-2 text-sm text-amber-700">
              Focus your next practice sessions on this skill to
              improve your interview performance.
            </p>
          </div>
        </div>
      </div>

      {/* Empty state when there are no interviews */}
      {data.count === 0 && (
        <div className="mt-8 rounded-2xl border border-cyan-100 bg-cyan-50 p-6">
          <h2 className="text-lg font-bold text-slate-900">
            Start building your analytics
          </h2>

          <p className="mt-2 text-slate-600">
            Complete your first mock interview. After your interview
            is evaluated, this page will show your scores, trends,
            strengths, weaknesses, and skill performance.
          </p>
        </div>
      )}
    </div>
  );
}
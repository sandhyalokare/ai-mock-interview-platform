
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";

type Row = Record<string, any>;

type Column = {
  key: string;
  label: string;
};

type TableSectionProps = {
  title: string;
  description: string;
  rows: Row[];
  loading: boolean;
  error: string;
  columns: Column[];
  actions?: (row: Row) => React.ReactNode;
};

function formatValue(value: any): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}

function TableSection({
  title,
  description,
  rows,
  loading,
  error,
  columns,
  actions,
}: TableSectionProps) {
  const [search, setSearch] = useState("");

  const filteredRows = rows.filter((row) =>
    Object.values(row).some((value) =>
      String(value ?? "").toLowerCase().includes(search.toLowerCase())
    )
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
      <div className="mb-5 flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
          <p className="mt-2 text-sm font-semibold text-slate-700">
            Total Records: {rows.length}
          </p>
        </div>

        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={`Search ${title.toLowerCase()}...`}
          className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm outline-none focus:border-slate-600 md:max-w-xs"
        />
      </div>

      {loading && (
        <p className="py-8 text-center text-slate-500">
          Loading {title.toLowerCase()}...
        </p>
      )}

      {!loading && error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load {title}: {error}
        </div>
      )}

      {!loading && !error && (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-100">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className="whitespace-nowrap px-4 py-3 font-semibold text-slate-700"
                  >
                    {column.label}
                  </th>
                ))}
                {actions && (
                  <th className="whitespace-nowrap px-4 py-3 font-semibold text-slate-700">
                    Actions
                  </th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {filteredRows.map((row, index) => (
                <tr key={row.id ?? index} className="hover:bg-slate-50">
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className="max-w-xs whitespace-nowrap px-4 py-3 text-slate-700"
                    >
                      <span className="block max-w-xs truncate">
                        {formatValue(row[column.key])}
                      </span>
                    </td>
                  ))}

                  {actions && (
                    <td className="whitespace-nowrap px-4 py-3">
                      {actions(row)}
                    </td>
                  )}
                </tr>
              ))}

              {filteredRows.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length + (actions ? 1 : 0)}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    {rows.length === 0
                      ? "No records found in this table."
                      : "No matching records found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function StatCard({
  title,
  value,
}: {
  title: string;
  value: number | string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{title}</p>
      <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default function Admin() {
  const [users, setUsers] = useState<Row[]>([]);
  const [resumes, setResumes] = useState<Row[]>([]);
  const [profiles, setProfiles] = useState<Row[]>([]);
  const [questions, setQuestions] = useState<Row[]>([]);
  const [reports, setReports] = useState<Row[]>([]);
  const [analytics, setAnalytics] = useState<Row | null>(null);

  const [loading, setLoading] = useState({
    users: true,
    resumes: true,
    profiles: true,
    questions: true,
    reports: true,
    analytics: true,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resumeErrors, setResumeErrors] = useState<Record<number, string>>({});
  const [openingResume, setOpeningResume] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    const requests = [
      { key: "users", url: "/admin/users", setter: setUsers },
      { key: "resumes", url: "/admin/resumes", setter: setResumes },
      { key: "profiles", url: "/admin/profiles", setter: setProfiles },
      { key: "questions", url: "/admin/questions", setter: setQuestions },
      { key: "reports", url: "/admin/reports", setter: setReports },
      { key: "analytics", url: "/admin/analytics", setter: setAnalytics },
    ];

    setLoading({
      users: true,
      resumes: true,
      profiles: true,
      questions: true,
      reports: true,
      analytics: true,
    });

    setErrors({});

    await Promise.all(
      requests.map(async (request) => {
        try {
          const response = await api.get(request.url);

          if (request.key === "analytics") {
            request.setter(response.data);
          } else {
            request.setter(
              Array.isArray(response.data) ? response.data : []
            );
          }
        } catch (error: any) {
          console.error(`Admin ${request.key} loading error:`, error);

          setErrors((previous) => ({
            ...previous,
            [request.key]:
              error.response?.data?.detail ||
              error.message ||
              "Request failed",
          }));
        } finally {
          setLoading((previous) => ({
            ...previous,
            [request.key]: false,
          }));
        }
      })
    );
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const viewResume = async (resume: Row) => {
    setOpeningResume(resume.id);
    setResumeErrors((previous) => ({
      ...previous,
      [resume.id]: "",
    }));

    try {
      const response = await api.get(
        `/admin/resumes/${resume.id}/view`,
        {
          responseType: "blob",
        }
      );

      const fileBlob = new Blob([response.data], {
        type: resume.content_type || response.headers["content-type"],
      });

      const fileUrl = window.URL.createObjectURL(fileBlob);

      if (resume.content_type === "application/pdf") {
        const newWindow = window.open(fileUrl, "_blank");

        if (!newWindow) {
          const link = document.createElement("a");
          link.href = fileUrl;
          link.download = resume.filename || "candidate-resume.pdf";
          document.body.appendChild(link);
          link.click();
          link.remove();
        }

        window.setTimeout(() => {
          window.URL.revokeObjectURL(fileUrl);
        }, 60000);
      } else {
        const link = document.createElement("a");
        link.href = fileUrl;
        link.download = resume.filename || "candidate-resume.docx";
        document.body.appendChild(link);
        link.click();
        link.remove();

        window.setTimeout(() => {
          window.URL.revokeObjectURL(fileUrl);
        }, 60000);
      }
    } catch (error: any) {
      console.error("Resume viewing error:", error);

      let message =
        error.response?.data?.detail ||
        error.message ||
        "Unable to open resume.";

      if (error.response?.data instanceof Blob) {
        try {
          const responseText = await error.response.data.text();
          const parsed = JSON.parse(responseText);
          message = parsed.detail || message;
        } catch {
          // Keep the original error message.
        }
      }

      setResumeErrors((previous) => ({
        ...previous,
        [resume.id]: message,
      }));
    } finally {
      setOpeningResume(null);
    }
  };

  const reportAverage =
    reports.length > 0
      ? (
          reports.reduce(
            (total, report) => total + Number(report.overall || 0),
            0
          ) / reports.length
        ).toFixed(1)
      : "0";

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              Admin Dashboard
            </h1>
            <p className="mt-2 text-slate-500">
              Manage and monitor platform database records.
            </p>
          </div>

          <button
            onClick={loadData}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
          >
            Refresh Data
          </button>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Users"
            value={loading.users ? "..." : errors.users ? "Error" : users.length}
          />

          <StatCard
            title="Total Resumes"
            value={loading.resumes ? "..." : errors.resumes ? "Error" : resumes.length}
          />

          <StatCard
            title="Total Interviews"
            value={
              loading.analytics
                ? "..."
                : errors.analytics
                  ? "Error"
                  : analytics?.total_interviews ?? 0
            }
          />

          <StatCard
            title="Average Performance"
            value={
              loading.reports
                ? "..."
                : errors.reports
                  ? "Error"
                  : `${reportAverage}%`
            }
          />
        </div>

        <div className="space-y-8">
          <TableSection
            title="1. Users"
            description="Registered users from the users table."
            rows={users}
            loading={loading.users}
            error={errors.users || ""}
            columns={[
              { key: "id", label: "User ID" },
              { key: "name", label: "Full Name" },
              { key: "email", label: "Email" },
              { key: "role", label: "Role" },
              { key: "active", label: "Active" },
              { key: "verified", label: "Email Verified" },
            ]}
          />

          <TableSection
            title="2. Resumes"
            description="Uploaded candidate resumes. Click View Resume to access the original file."
            rows={resumes}
            loading={loading.resumes}
            error={errors.resumes || ""}
            columns={[
              { key: "id", label: "Resume ID" },
              { key: "user_id", label: "User ID" },
              { key: "candidate_name", label: "Candidate Name" },
              { key: "candidate_email", label: "Email" },
              { key: "filename", label: "File Name" },
              { key: "content_type", label: "File Type" },
              { key: "has_extracted_text", label: "Text Extracted" },
              { key: "created_at", label: "Upload Date" },
            ]}
            actions={(row) => (
              <div>
                <button
                  onClick={() => viewResume(row)}
                  disabled={openingResume === row.id}
                  className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {openingResume === row.id
                    ? "Opening..."
                    : row.content_type === "application/pdf"
                      ? "View Resume"
                      : "Download Resume"}
                </button>

                {resumeErrors[row.id] && (
                  <p className="mt-2 max-w-xs whitespace-normal text-xs text-red-600">
                    {resumeErrors[row.id]}
                  </p>
                )}
              </div>
            )}
          />

          <TableSection
            title="3. Candidate Profiles"
            description="Candidate education, experience and skills."
            rows={profiles}
            loading={loading.profiles}
            error={errors.profiles || ""}
            columns={[
              { key: "id", label: "Profile ID" },
              { key: "user_id", label: "User ID" },
              { key: "candidate_name", label: "Candidate Name" },
              { key: "candidate_email", label: "Email" },
              { key: "phone", label: "Phone" },
              { key: "education", label: "Education" },
              { key: "experience", label: "Experience" },
              { key: "skills", label: "Skills" },
              { key: "target_role", label: "Target Role" },
              {
                key: "preferred_interview_type",
                label: "Preferred Interview",
              },
              { key: "updated_at", label: "Last Updated" },
            ]}
          />

          <TableSection
            title="4. Interview Questions"
            description="Question bank records from the questions database table."
            rows={questions}
            loading={loading.questions}
            error={errors.questions || ""}
            columns={[
              { key: "id", label: "Question ID" },
              { key: "text", label: "Question" },
              { key: "category", label: "Category" },
              { key: "difficulty", label: "Difficulty" },
              { key: "role", label: "Job Role" },
              { key: "is_active", label: "Active" },
            ]}
          />

          <TableSection
            title="5. Performance Reports"
            description="Candidate interview performance records."
            rows={reports}
            loading={loading.reports}
            error={errors.reports || ""}
            columns={[
              { key: "report_id", label: "Report ID" },
              { key: "candidate_name", label: "Candidate Name" },
              { key: "candidate_email", label: "Email" },
              { key: "role", label: "Job Role" },
              { key: "interview_type", label: "Interview Type" },
              { key: "difficulty", label: "Difficulty" },
              { key: "overall", label: "Overall Score" },
              { key: "technical", label: "Technical" },
              { key: "communication", label: "Communication" },
              { key: "relevance", label: "Relevance" },
              { key: "problem_solving", label: "Problem Solving" },
              { key: "behavioral", label: "Behavioral" },
              { key: "interview_status", label: "Interview Status" },
              { key: "report_date", label: "Report Date" },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

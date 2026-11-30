import { useEffect, useState } from "react";
import api from "../services/api";

interface ResumeItem {
  id: number;
  filename: string;
  characters_extracted?: number;
  created_at?: string;
  uploaded_at?: string;
}

export default function Resume() {
  const [file, setFile] = useState<File | null>(null);
  const [resumes, setResumes] = useState<ResumeItem[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  async function loadResumes() {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/resume");

      setResumes(Array.isArray(response.data) ? response.data : []);
    } catch (err: any) {
      console.error("Failed to load resumes:", err);

      setError(
        err.response?.data?.detail ||
          "Unable to load your resumes. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadResumes();
  }, []);

  function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const selectedFile = event.target.files?.[0] || null;

    setMessage("");
    setError("");

    if (!selectedFile) {
      setFile(null);
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    const fileName = selectedFile.name.toLowerCase();

    const validExtension =
      fileName.endsWith(".pdf") || fileName.endsWith(".docx");

    if (!validExtension && !allowedTypes.includes(selectedFile.type)) {
      setError("Only PDF and DOCX files are supported.");
      setFile(null);
      return;
    }

    const maxSize = 10 * 1024 * 1024;

    if (selectedFile.size > maxSize) {
      setError("File size must be less than 10 MB.");
      setFile(null);
      return;
    }

    setFile(selectedFile);
  }

  async function uploadResume() {
    if (!file) {
      setError("Please select a PDF or DOCX resume first.");
      return;
    }

    try {
      setUploading(true);
      setMessage("");
      setError("");

      const formData = new FormData();
      formData.append("file", file);

      const response = await api.post(
        "/resume/upload",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      const characters =
        response.data?.characters_extracted ?? 0;

      setMessage(
        `Resume uploaded successfully. ${characters} characters extracted.`
      );

      setFile(null);

      const fileInput = document.getElementById(
        "resume-file"
      ) as HTMLInputElement | null;

      if (fileInput) {
        fileInput.value = "";
      }

      await loadResumes();
    } catch (err: any) {
      console.error("Resume upload failed:", err);

      setError(
        err.response?.data?.detail ||
          "Resume upload failed. Please try again."
      );
    } finally {
      setUploading(false);
    }
  }

  function formatDate(date?: string) {
    if (!date) {
      return "—";
    }

    try {
      return new Date(date).toLocaleString();
    } catch {
      return date;
    }
  }

  function formatFileSize(bytes: number) {
    if (!bytes) {
      return "Unknown size";
    }

    if (bytes < 1024) {
      return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return (
    <div className="p-5 md:p-8">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-cyan-600">
            Candidate Profile
          </p>

          <h1 className="mt-1 text-3xl font-bold text-slate-950">
            Resume
          </h1>

          <p className="mt-2 max-w-2xl text-slate-600">
            Upload your resume so the AI interview system can use
            your skills, experience, education, projects and career
            information to personalize your interview.
          </p>
        </div>

        {/* Upload card */}
        <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm md:p-8">
          <div>
            <h2 className="text-xl font-bold text-slate-950">
              Upload your resume
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Supported formats: PDF and DOCX. Maximum size: 10 MB.
            </p>
          </div>

          {/* File selection */}
          <div className="mt-6">
            <label
              htmlFor="resume-file"
              className="block text-sm font-semibold text-slate-700"
            >
              Resume file
            </label>

            <input
              id="resume-file"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              className="mt-2 block w-full cursor-pointer rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-slate-950 file:px-4 file:py-2 file:font-semibold file:text-white"
            />
          </div>

          {/* Selected file */}
          {file && (
            <div className="mt-5 rounded-xl border border-cyan-200 bg-cyan-50 p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="font-semibold text-slate-900">
                    {file.name}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {formatFileSize(file.size)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Remove
                </button>
              </div>
            </div>
          )}

          {/* Success message */}
          {message && (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
              {message}
            </div>
          )}

          {/* Error message */}
          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {/* Upload button */}
          <div className="mt-6">
            <button
              type="button"
              onClick={uploadResume}
              disabled={!file || uploading}
              className="rounded-xl bg-slate-950 px-6 py-3 font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload Resume"}
            </button>
          </div>
        </div>

        {/* Resume list */}
        <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-950">
                Uploaded resumes
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Your uploaded resume files are listed below.
              </p>
            </div>

            <button
              type="button"
              onClick={loadResumes}
              disabled={loading}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {loading ? "Loading..." : "Refresh"}
            </button>
          </div>

          {/* Loading */}
          {loading && (
            <div className="mt-6 rounded-xl bg-slate-50 p-6 text-center text-slate-500">
              Loading resumes...
            </div>
          )}

          {/* Empty */}
          {!loading && resumes.length === 0 && !error && (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <div className="text-4xl">📄</div>

              <h3 className="mt-3 font-semibold text-slate-900">
                No resume uploaded yet
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Upload your PDF or DOCX resume above to personalize
                your AI mock interviews.
              </p>
            </div>
          )}

          {/* Resume records */}
          {!loading && resumes.length > 0 && (
            <div className="mt-6 space-y-3">
              {resumes.map((resume) => (
                <div
                  key={resume.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-xl">
                      📄
                    </div>

                    <div>
                      <p className="font-semibold text-slate-900">
                        {resume.filename}
                      </p>

                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        {resume.characters_extracted !==
                          undefined && (
                          <span>
                            {resume.characters_extracted} characters
                          </span>
                        )}

                        <span>
                          {formatDate(
                            resume.created_at ||
                              resume.uploaded_at
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    Uploaded
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* How resume is used */}
        <div className="mt-8 rounded-2xl bg-slate-950 p-6 text-white shadow-sm md:p-8">
          <h2 className="text-xl font-bold">
            How your resume is used
          </h2>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div className="rounded-xl bg-white/10 p-4">
              <div className="text-2xl">🎯</div>

              <h3 className="mt-2 font-semibold">
                Personalized questions
              </h3>

              <p className="mt-1 text-sm text-slate-300">
                Questions can be tailored to your target role,
                skills and experience.
              </p>
            </div>

            <div className="rounded-xl bg-white/10 p-4">
              <div className="text-2xl">🧠</div>

              <h3 className="mt-2 font-semibold">
                Skill analysis
              </h3>

              <p className="mt-1 text-sm text-slate-300">
                Resume information can help identify relevant
                skills and areas to practice.
              </p>
            </div>

            <div className="rounded-xl bg-white/10 p-4">
              <div className="text-2xl">📊</div>

              <h3 className="mt-2 font-semibold">
                Interview recommendations
              </h3>

              <p className="mt-1 text-sm text-slate-300">
                Your resume can contribute to more relevant
                interview preparation recommendations.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
import { useEffect, useState } from "react";
import api from "../services/api";

interface ProfileForm {
  full_name: string;
  phone: string;
  education: string;
  experience: string;
  skills: string;
  target_role: string;
  preferred_interview_type: string;
  career_objective: string;
}

const initialForm: ProfileForm = {
  full_name: "",
  phone: "",
  education: "",
  experience: "",
  skills: "",
  target_role: "",
  preferred_interview_type: "",
  career_objective: "",
};

export default function Profile() {
  const [form, setForm] = useState<ProfileForm>(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/profile");

        const user = response.data?.user || {};
        const profile = response.data?.profile || {};

        setForm({
          full_name: user.full_name || profile.full_name || "",
          phone: profile.phone || "",
          education: profile.education || "",
          experience: profile.experience || "",
          skills: profile.skills || "",
          target_role: profile.target_role || "",
          preferred_interview_type:
            profile.preferred_interview_type || "",
          career_objective: profile.career_objective || "",
        });
      } catch (err: any) {
        console.error("Profile loading error:", err);

        setError(
          err?.response?.data?.detail ||
            "Unable to load your profile."
        );
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage("");
  }

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    try {
      setSaving(true);
      setMessage("");
      setError("");

      await api.put("/profile", form);

      setMessage("Profile saved successfully.");
    } catch (err: any) {
      console.error("Profile save error:", err);

      setError(
        err?.response?.data?.detail ||
          "Unable to save your profile."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="p-5 md:p-8">
        <div className="rounded-2xl bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">
            Professional Profile
          </h1>

          <p className="mt-3 text-slate-500">
            Loading your profile...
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
          Candidate Profile
        </p>

        <h1 className="mt-1 text-3xl font-bold text-slate-900">
          Professional Profile
        </h1>

        <p className="mt-2 max-w-3xl text-slate-500">
          Keep your professional information updated so the AI
          interview system can personalize questions and
          recommendations.
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="font-medium text-red-700">{error}</p>
        </div>
      )}

      {/* Success */}
      {message && (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="font-medium text-emerald-700">
            {message}
          </p>
        </div>
      )}

      {/* Form */}
      <form
        onSubmit={saveProfile}
        className="mt-8 max-w-4xl rounded-2xl bg-white p-6 shadow-sm md:p-8"
      >
        {/* Personal Information */}
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Personal Information
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Basic information about you.
          </p>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {/* Full Name */}
          <div>
            <label
              htmlFor="full_name"
              className="block text-sm font-semibold text-slate-700"
            >
              Full Name
            </label>

            <input
              id="full_name"
              name="full_name"
              type="text"
              value={form.full_name}
              onChange={handleChange}
              placeholder="Enter your full name"
              className="mt-2 w-full rounded-xl border border-slate-300 p-3 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </div>

          {/* Phone */}
          <div>
            <label
              htmlFor="phone"
              className="block text-sm font-semibold text-slate-700"
            >
              Phone Number
            </label>

            <input
              id="phone"
              name="phone"
              type="tel"
              value={form.phone}
              onChange={handleChange}
              placeholder="Enter your phone number"
              className="mt-2 w-full rounded-xl border border-slate-300 p-3 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </div>
        </div>

        {/* Career Information */}
        <div className="mt-10 border-t pt-8">
          <h2 className="text-xl font-bold text-slate-900">
            Career Information
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Information used to personalize your mock interviews.
          </p>
        </div>

        <div className="mt-6 space-y-5">
          {/* Education */}
          <div>
            <label
              htmlFor="education"
              className="block text-sm font-semibold text-slate-700"
            >
              Education
            </label>

            <textarea
              id="education"
              name="education"
              rows={3}
              value={form.education}
              onChange={handleChange}
              placeholder="Example: MCA, BCA, B.Tech, certifications..."
              className="mt-2 w-full resize-y rounded-xl border border-slate-300 p-3 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </div>

          {/* Experience */}
          <div>
            <label
              htmlFor="experience"
              className="block text-sm font-semibold text-slate-700"
            >
              Experience
            </label>

            <textarea
              id="experience"
              name="experience"
              rows={4}
              value={form.experience}
              onChange={handleChange}
              placeholder="Describe your work experience, internships, projects, or relevant experience..."
              className="mt-2 w-full resize-y rounded-xl border border-slate-300 p-3 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </div>

          {/* Skills */}
          <div>
            <label
              htmlFor="skills"
              className="block text-sm font-semibold text-slate-700"
            >
              Skills
            </label>

            <textarea
              id="skills"
              name="skills"
              rows={3}
              value={form.skills}
              onChange={handleChange}
              placeholder="Example: Python, SQL, Excel, Power BI, React, Java..."
              className="mt-2 w-full resize-y rounded-xl border border-slate-300 p-3 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />

            <p className="mt-1 text-xs text-slate-400">
              Separate multiple skills using commas.
            </p>
          </div>

          {/* Target Role */}
          <div>
            <label
              htmlFor="target_role"
              className="block text-sm font-semibold text-slate-700"
            >
              Target Job Role
            </label>

            <input
              id="target_role"
              name="target_role"
              type="text"
              value={form.target_role}
              onChange={handleChange}
              placeholder="Example: Data Analyst"
              className="mt-2 w-full rounded-xl border border-slate-300 p-3 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </div>

          {/* Interview Type */}
          <div>
            <label
              htmlFor="preferred_interview_type"
              className="block text-sm font-semibold text-slate-700"
            >
              Preferred Interview Type
            </label>

            <select
              id="preferred_interview_type"
              name="preferred_interview_type"
              value={form.preferred_interview_type}
              onChange={handleChange}
              className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            >
              <option value="">
                Select interview type
              </option>

              <option value="Technical">
                Technical
              </option>

              <option value="HR">
                HR
              </option>

              <option value="Behavioral">
                Behavioral
              </option>

              <option value="Coding">
                Coding
              </option>

              <option value="Mixed">
                Mixed
              </option>
            </select>
          </div>

          {/* Career Objective */}
          <div>
            <label
              htmlFor="career_objective"
              className="block text-sm font-semibold text-slate-700"
            >
              Career Objective
            </label>

            <textarea
              id="career_objective"
              name="career_objective"
              rows={5}
              value={form.career_objective}
              onChange={handleChange}
              placeholder="Describe your career goals and the type of role you want to achieve..."
              className="mt-2 w-full resize-y rounded-xl border border-slate-300 p-3 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </div>
        </div>

        {/* Save */}
        <div className="mt-8 flex flex-wrap items-center gap-4 border-t pt-6">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-slate-950 px-6 py-3 font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>

          {message && (
            <span className="text-sm font-medium text-emerald-600">
              Changes saved successfully.
            </span>
          )}
        </div>
      </form>

      {/* Information */}
      <div className="mt-8 max-w-4xl rounded-2xl border border-cyan-100 bg-cyan-50 p-6">
        <h2 className="text-lg font-bold text-slate-900">
          How your profile is used
        </h2>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div>
            <p className="font-semibold text-slate-900">
              Interview Questions
            </p>

            <p className="mt-1 text-sm text-slate-600">
              Your role, skills, education, and experience can be
              used to personalize interview questions.
            </p>
          </div>

          <div>
            <p className="font-semibold text-slate-900">
              Skill Analysis
            </p>

            <p className="mt-1 text-sm text-slate-600">
              Your interview performance can be compared with the
              skills required for your target role.
            </p>
          </div>

          <div>
            <p className="font-semibold text-slate-900">
              Recommendations
            </p>

            <p className="mt-1 text-sm text-slate-600">
              Recommendations can focus on areas where your
              interview performance needs more practice.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
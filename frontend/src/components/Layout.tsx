
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import api from "../services/api";

type LayoutProps = { children: ReactNode };

type NavItem = {
  label: string;
  path: string;
  icon: string;
  shortLabel?: string;
};

const primaryLinks: NavItem[] = [
  { label: "Dashboard", path: "/dashboard", icon: "grid" },
  { label: "My Profile", path: "/profile", icon: "user" },
  { label: "Resume", path: "/resume", icon: "file" },
  { label: "Start Interview", path: "/start", icon: "mic" },
];

const progressLinks: NavItem[] = [
  { label: "Interview History", path: "/history", icon: "clock" },
  { label: "Analytics", path: "/analytics", icon: "chart" },
  { label: "Recommendations", path: "/recommendations", icon: "spark" },
];

const adminLinks: NavItem[] = [
  { label: "Admin", path: "/admin", icon: "shield" },
];

function NavIcon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c.8-3.3 3.1-5 7-5s6.2 1.7 7 5" />
      </>
    ),
    file: (
      <>
        <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
        <path d="M14 3v6h6M8 13h8M8 17h6" />
      </>
    ),
    mic: (
      <>
        <rect x="9" y="2.5" width="6" height="12" rx="3" />
        <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22M8.5 22h7" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3.5 2" />
      </>
    ),
    chart: (
      <>
        <path d="M3 3v18h18" />
        <path d="m7 14 4-4 3 3 6-7" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
        <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name] ?? paths.grid}
    </svg>
  );
}

function NavigationGroup({
  title,
  links,
  pathname,
}: {
  title: string;
  links: NavItem[];
  pathname: string;
}) {
  return (
    <section className="mb-7">
      <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
        {title}
      </p>

      <nav className="space-y-1" aria-label={title}>
        {links.map((item) => {
          const active =
            pathname === item.path ||
            (item.path !== "/dashboard" &&
              pathname.startsWith(`${item.path}/`));

          return (
            <Link
              key={item.path}
              to={item.path}
              aria-current={active ? "page" : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                active
                  ? "bg-indigo-500/15 text-white ring-1 ring-inset ring-indigo-400/20"
                  : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"
              }`}
            >
              <span
                className={
                  active
                    ? "text-indigo-300"
                    : "text-slate-500 group-hover:text-slate-300"
                }
              >
                <NavIcon name={item.icon} />
              </span>

              <span>{item.label}</span>

              {item.path === "/start" && (
                <span className="ml-auto rounded-md bg-indigo-400/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-indigo-200">
                  AI
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </section>
  );
}

export default function Layout({ children }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const [isAdmin, setIsAdmin] = useState(false);

  // Get the logged-in user's role from the backend.
  useEffect(() => {
    let mounted = true;

    api
      .get("/profile")
      .then((response) => {
        if (mounted) {
          setIsAdmin(
            String(response.data?.user?.role || "").toLowerCase() === "admin"
          );
        }
      })
      .catch(() => {
        if (mounted) {
          setIsAdmin(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Common logout function for desktop and mobile.
  const logout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");

    navigate("/login", { replace: true });
  };

  const mobileLinks: NavItem[] = [
    { ...primaryLinks[0], shortLabel: "Home" },
    { ...primaryLinks[3], shortLabel: "Practice" },
    { ...progressLinks[0], shortLabel: "History" },
    { ...progressLinks[1], shortLabel: "Analytics" },
    ...(isAdmin
      ? [{ ...adminLinks[0], shortLabel: "Admin" }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#f5f7fc] text-slate-900">

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] flex-col border-r border-white/5 bg-[#0b1020] px-4 pb-4 pt-6 text-white md:flex">
        <Link to="/dashboard" className="mb-9 flex items-center gap-3 px-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-gradient-to-br from-indigo-400 to-violet-600 shadow-lg shadow-indigo-950/40">
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="white"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3v3M12 18v3M4.9 4.9 7 7m10 10 2.1 2.1M3 12h3m12 0h3M4.9 19.1 7 17m10-10 2.1-2.1" />
              <circle cx="12" cy="12" r="5" />
              <path d="m10.5 12 1 1 2-2" />
            </svg>
          </span>

          <span>
            <span className="block text-[15px] font-bold tracking-tight">
              Interview<span className="text-indigo-300">IQ</span>
            </span>
            <span className="mt-0.5 block text-[10px] font-medium tracking-[0.14em] text-slate-500">
              CAREER PRACTICE STUDIO
            </span>
          </span>
        </Link>

        <NavigationGroup
          title="Workspace"
          links={primaryLinks}
          pathname={location.pathname}
        />

        <NavigationGroup
          title="Your progress"
          links={progressLinks}
          pathname={location.pathname}
        />

        {isAdmin && (
          <NavigationGroup
            title="Administration"
            links={adminLinks}
            pathname={location.pathname}
          />
        )}

        <div className="mt-auto">
          <div className="mb-4 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-indigo-500/15 to-violet-500/5 p-4">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-400/15 text-indigo-200">
              <NavIcon name="spark" />
            </div>

            <p className="text-xs font-semibold text-slate-100">
              Ready to improve?
            </p>

            <p className="mt-1 text-[11px] leading-5 text-slate-400">
              Practice consistently and track your progress over time.
            </p>

            <Link
              to="/start"
              className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-300 hover:text-indigo-200"
            >
              Start a session <span aria-hidden="true">→</span>
            </Link>
          </div>

          {/* Sidebar Logout */}
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-[18px] w-[18px]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 17l5-5-5-5M15 12H3" />
              <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>
            Sign out
          </button>

          <p className="mt-3 px-3 text-[10px] text-slate-600">
            InterviewIQ · AI-assisted practice
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="md:ml-[252px]">

        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-[62px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl sm:px-8">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Candidate workspace
            </p>

            <p className="mt-0.5 text-sm font-semibold text-slate-800">
              Your interview journey
            </p>
          </div>

          <div className="flex items-center gap-3">

            {/* Workspace Status */}
            <span className="hidden items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Workspace ready
            </span>

            {/* Top Right Logout Button */}
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-100"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M10 17l5-5-5-5M15 12H3" />
                <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
              </svg>

              Logout
            </button>

            {/* Profile Icon */}
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700 ring-1 ring-indigo-100">
              IQ
            </div>
          </div>
        </header>

        <main className="min-h-[calc(100vh-62px)] px-4 py-6 pb-24 sm:px-7 sm:py-8 sm:pb-24 lg:px-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed inset-x-3 bottom-3 z-50 flex justify-around rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-xl shadow-slate-900/10 backdrop-blur md:hidden"
        aria-label="Mobile navigation"
      >
        {mobileLinks.map((item) => {
          const active =
            location.pathname === item.path ||
            location.pathname.startsWith(`${item.path}/`);

          return (
            <Link
              key={item.path}
              to={item.path}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-[9px] font-semibold ${
                active
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <NavIcon name={item.icon} />
              <span>{item.shortLabel || item.label}</span>
            </Link>
          );
        })}

        {/* Mobile Logout Button */}
        <button
          type="button"
          onClick={logout}
          aria-label="Logout"
          className="flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-[9px] font-semibold text-red-600 hover:bg-red-50"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10 17l5-5-5-5M15 12H3" />
            <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
          </svg>

          <span>Logout</span>
        </button>
      </nav>
    </div>
  );
}

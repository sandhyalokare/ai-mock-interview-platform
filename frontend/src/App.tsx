import { Routes, Route, Link } from "react-router-dom";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Verify from "./pages/Verify";
import Forgot from "./pages/Forgot";
import Reset from "./pages/Reset";

import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import Resume from "./pages/Resume";
import Start from "./pages/Start";
import Interview from "./pages/Interview";
import Result from "./pages/Result";
import History from "./pages/History";
import Analytics from "./pages/Analytics";
import Recommendations from "./pages/Recommendations";
import Admin from "./pages/Admin";

import Protected from "./components/Protected";
import Layout from "./components/Layout";
import RealtimeTest from "./pages/RealtimeTest";


function Landing() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-6xl px-6 py-24">

        <span className="rounded-full bg-cyan-400/10 px-4 py-2 text-cyan-300">
          AI Mock Interview Platform
        </span>

        <h1 className="mt-6 max-w-4xl text-5xl font-bold md:text-7xl">
          Practice interviews with structured AI-powered performance analysis.
        </h1>

        <p className="mt-6 max-w-2xl text-lg text-slate-300">
          Build your profile, practice realistic questions, answer by text or
          voice, and track evidence-based performance over time.
        </p>

        <div className="mt-10 flex gap-3">
          <Link
            className="rounded-xl bg-cyan-400 px-6 py-3 font-bold text-slate-950"
            to="/register"
          >
            Get started
          </Link>

          <Link
            className="rounded-xl border border-slate-700 px-6 py-3"
            to="/login"
          >
            Login
          </Link>
        </div>

      </div>
    </div>
  );
}


export default function App() {
  return (
    <Routes>

      {/* Public pages */}
      <Route path="/" element={<Landing />} />

      <Route path="/register" element={<Register />} />

      <Route path="/verify" element={<Verify />} />

      <Route path="/login" element={<Login />} />

      <Route path="/forgot" element={<Forgot />} />

      <Route path="/reset" element={<Reset />} />

      <Route path="/realtime-test" element={<RealtimeTest />} />


      {/* Protected main pages */}
      {[
        "dashboard",
        "profile",
        "resume",
        "start",
        "history",
        "analytics",
        "recommendations",
      ].map((page) => (
        <Route
          key={page}
          path={`/${page}`}
          element={
            <Protected>
              <Layout>
                {page === "dashboard" ? (
                  <Dashboard />
                ) : page === "profile" ? (
                  <Profile />
                ) : page === "resume" ? (
                  <Resume />
                ) : page === "start" ? (
                  <Start />
                ) : page === "history" ? (
                  <History />
                ) : page === "analytics" ? (
                  <Analytics />
                ) : (
                  <Recommendations />
                )}
              </Layout>
            </Protected>
          }
        />
      ))}


      {/* Interview */}
      <Route
        path="/interview/:id"
        element={
          <Protected>
            <Layout>
              <Interview />
            </Layout>
          </Protected>
        }
      />


      {/* Interview Result */}
      <Route
        path="/results/:id"
        element={
          <Protected>
            <Layout>
              <Result />
            </Layout>
          </Protected>
        }
      />


      {/* Admin */}
      <Route
        path="/admin"
        element={
          <Protected>
            <Layout>
              <Admin />
            </Layout>
          </Protected>
        }
      />

    </Routes>
  );
}
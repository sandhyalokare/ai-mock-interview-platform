import { useEffect, useRef, useState } from "react";
import { createRealtimeSession } from "../services/realtimeService";
import type { RealtimeSessionResponse } from "../services/realtimeService";

export default function RealtimeTest() {
  const [session, setSession] = useState<RealtimeSessionResponse | null>(
    null
  );

  const [loading, setLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [error, setError] = useState("");

  const socketRef = useRef<WebSocket | null>(null);

  const startSession = async () => {
    setLoading(true);
    setError("");
    setMessages([]);

    try {
      const result = await createRealtimeSession({
        job_role: "Python Developer",
        interview_type: "Technical",
        difficulty: "Intermediate",
      });

      setSession(result);

      const websocketUrl = `ws://127.0.0.1:8000/api/realtime/ws/${result.session_id}`;

      const socket = new WebSocket(websocketUrl);

      socketRef.current = socket;

      socket.onopen = () => {
        setConnected(true);
        setMessages((previous) => [
          ...previous,
          "WebSocket connected successfully.",
        ]);

        socket.send(
          JSON.stringify({
            type: "ping",
          })
        );
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          setMessages((previous) => [
            ...previous,
            JSON.stringify(data, null, 2),
          ]);
        } catch {
          setMessages((previous) => [
            ...previous,
            event.data,
          ]);
        }
      };

      socket.onerror = () => {
        setError("WebSocket connection failed.");
        setConnected(false);
      };

      socket.onclose = () => {
        setConnected(false);

        setMessages((previous) => [
          ...previous,
          "WebSocket connection closed.",
        ]);
      };
    } catch (err) {
      console.error(err);

      setError(
        "Unable to create interview session. Make sure the FastAPI backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  const sendTestMessage = () => {
    if (!socketRef.current) {
      setError("WebSocket is not connected.");
      return;
    }

    if (socketRef.current.readyState !== WebSocket.OPEN) {
      setError("WebSocket is not connected.");
      return;
    }

    socketRef.current.send(
      JSON.stringify({
        type: "text",
        text: "Hello, I am ready for the interview.",
      })
    );
  };

  const closeConnection = () => {
    if (socketRef.current) {
      socketRef.current.send(
        JSON.stringify({
          type: "close",
        })
      );

      socketRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-100 p-8">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow">
        <h1 className="mb-2 text-3xl font-bold text-slate-900">
          Realtime Interview Test
        </h1>

        <p className="mb-6 text-slate-600">
          Test the REST session and WebSocket connection.
        </p>

        <button
          type="button"
          onClick={startSession}
          disabled={loading || connected}
          className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading
            ? "Creating Session..."
            : connected
              ? "Interview Connected"
              : "Start Interview Session"}
        </button>

        {error && (
          <div className="mt-6 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {session && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="mb-4 text-xl font-bold text-slate-900">
              Session
            </h2>

            <div className="space-y-2 text-sm">
              <p>
                <strong>Session ID:</strong>{" "}
                <span className="break-all">
                  {session.session_id}
                </span>
              </p>

              <p>
                <strong>Job Role:</strong> {session.job_role}
              </p>

              <p>
                <strong>Interview Type:</strong>{" "}
                {session.interview_type}
              </p>

              <p>
                <strong>Difficulty:</strong> {session.difficulty}
              </p>

              <p>
                <strong>Status:</strong> {session.status}
              </p>
            </div>
          </div>
        )}

        {session && (
          <div className="mt-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">
                WebSocket
              </h2>

              <span
                className={`rounded-full px-3 py-1 text-sm font-semibold ${
                  connected
                    ? "bg-green-100 text-green-700"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {connected ? "Connected" : "Disconnected"}
              </span>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={sendTestMessage}
                disabled={!connected}
                className="rounded-lg bg-green-600 px-5 py-2 font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Send Test Message
              </button>

              <button
                type="button"
                onClick={closeConnection}
                disabled={!connected}
                className="rounded-lg bg-red-600 px-5 py-2 font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Close Connection
              </button>
            </div>
          </div>
        )}

        {messages.length > 0 && (
          <div className="mt-6">
            <h2 className="mb-3 text-xl font-bold text-slate-900">
              WebSocket Messages
            </h2>

            <div className="max-h-80 overflow-auto rounded-xl bg-slate-900 p-4">
              {messages.map((message, index) => (
                <pre
                  key={index}
                  className="mb-3 whitespace-pre-wrap text-sm text-white"
                >
                  {message}
                </pre>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
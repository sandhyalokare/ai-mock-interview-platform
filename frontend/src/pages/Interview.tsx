
import { useCallback, useEffect, useRef, useState } from "react";
import { GoogleGenAI, Modality } from "@google/genai";
import { useNavigate, useParams } from "react-router-dom";
import api from "../services/api";

interface Question {
  id: number;
  text: string;
  category?: string;
  difficulty?: string;
  skill?: string;
}

interface InterviewData {
  id: number;
  role: string;
  job_role?: string;
  interview_type: string;
  difficulty: string;
  status: string;
  total_questions: number;
  current_index: number;
  current_question?: Question | null;
}

interface RealtimeTokenResponse {
  token: string;
  model: string;
  role: string;
  interview_type: string;
  difficulty: string;
}

interface VoiceAnswerResponse {
  message?: string;
  completed: boolean;
  next_index?: number;
  report_id?: number | null;
  analysis?: Record<string, unknown>;
}

export default function Interview() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [interview, setInterview] = useState<InterviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [microphoneActive, setMicrophoneActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [connectionError, setConnectionError] = useState("");
  const [microphoneError, setMicrophoneError] = useState("");
  const [transcript, setTranscript] = useState("");
  const [aiTranscript, setAiTranscript] = useState("");
  const [answerFeedback, setAnswerFeedback] = useState("");

  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const playbackContextRef = useRef<AudioContext | null>(null);
  const nextPlaybackTimeRef = useRef(0);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const connectingRef = useRef(false);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  const transcriptRef = useRef("");
  const aiTranscriptRef = useRef("");

  const resampleTo16k = useCallback(
    (input: Float32Array, inputRate: number): Float32Array => {
      const targetRate = 16000;

      if (inputRate === targetRate) return input;

      const outputLength = Math.floor(
        (input.length * targetRate) / inputRate
      );
      const output = new Float32Array(outputLength);
      const ratio = inputRate / targetRate;

      for (let i = 0; i < outputLength; i++) {
        const position = i * ratio;
        const left = Math.floor(position);
        const right = Math.min(left + 1, input.length - 1);
        const fraction = position - left;

        output[i] =
          input[left] * (1 - fraction) +
          input[right] * fraction;
      }

      return output;
    },
    []
  );

  const floatToPCM16 = useCallback((input: Float32Array) => {
    const output = new Int16Array(input.length);

    for (let i = 0; i < input.length; i++) {
      const sample = Math.max(-1, Math.min(1, input[i]));
      output[i] =
        sample < 0
          ? Math.round(sample * 32768)
          : Math.round(sample * 32767);
    }

    return output;
  }, []);

  const arrayBufferToBase64 = useCallback((buffer: ArrayBuffer) => {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    let binary = "";

    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(
        ...bytes.subarray(i, Math.min(i + chunkSize, bytes.length))
      );
    }

    return btoa(binary);
  }, []);

  const playAudioChunk = useCallback(
    async (base64Data: string, mimeType?: string) => {
      try {
        const rateMatch = mimeType?.match(/rate=(\d+)/i);
        const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;

        if (!mimeType?.toLowerCase().includes("pcm")) {
          console.warn("Unsupported Gemini audio format:", mimeType);
          return;
        }

        let context = playbackContextRef.current;

        if (!context || context.state === "closed") {
          context = new AudioContext({ sampleRate });
          playbackContextRef.current = context;
          nextPlaybackTimeRef.current = 0;
        }

        if (context.state === "suspended") {
          await context.resume();
        }

        const binary = atob(base64Data);
        const byteLength = binary.length - (binary.length % 2);
        if (!byteLength) return;

        const bytes = new Uint8Array(byteLength);

        for (let i = 0; i < byteLength; i++) {
          bytes[i] = binary.charCodeAt(i);
        }

        const view = new DataView(bytes.buffer);
        const samples = new Float32Array(byteLength / 2);

        for (let i = 0; i < samples.length; i++) {
          samples[i] = view.getInt16(i * 2, true) / 32768;
        }

        const buffer = context.createBuffer(1, samples.length, sampleRate);
        buffer.copyToChannel(samples, 0);

        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);

        const startAt = Math.max(
          context.currentTime + 0.03,
          nextPlaybackTimeRef.current
        );

        source.start(startAt);
        nextPlaybackTimeRef.current = startAt + buffer.duration;
      } catch (error) {
        console.error("Unable to play Gemini audio:", error);
      }
    },
    []
  );

  const stopMicrophone = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Already disconnected.
      }
      processorRef.current = null;
    }

    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // Already disconnected.
      }
      sourceRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    const inputContext = audioContextRef.current;
    audioContextRef.current = null;

    if (inputContext && inputContext.state !== "closed") {
      void inputContext.close().catch(console.warn);
    }

    const playbackContext = playbackContextRef.current;
    playbackContextRef.current = null;

    if (playbackContext && playbackContext.state !== "closed") {
      void playbackContext.close().catch(console.warn);
    }

    nextPlaybackTimeRef.current = 0;

    if (mountedRef.current) setMicrophoneActive(false);
  }, []);

  const refreshInterview = useCallback(async () => {
    if (!id) return null;

    const response = await api.get<InterviewData>(`/interviews/${id}`);

    if (mountedRef.current) {
      setInterview(response.data);
    }

    return response.data;
  }, [id]);

  const closeGeminiSession = useCallback(() => {
    stopMicrophone();

    const session = sessionRef.current;
    sessionRef.current = null;

    if (session) {
      try {
        session.close();
      } catch (error) {
        console.warn("Error closing Gemini session:", error);
      }
    }

    connectingRef.current = false;

    if (mountedRef.current) {
      setConnected(false);
      setConnecting(false);
    }
  }, [stopMicrophone]);

  useEffect(() => {
    mountedRef.current = true;

    if (!id) {
      setConnectionError("Interview ID is missing.");
      setLoading(false);
      return () => {
        mountedRef.current = false;
      };
    }

    const load = async () => {
      try {
        setLoading(true);
        setConnectionError("");

        const response = await api.get<InterviewData>(`/interviews/${id}`);

        if (!mountedRef.current) return;

        setInterview(response.data);

        if (response.data.status === "completed") {
          navigate(`/results/${id}`, { replace: true });
        }
      } catch (error: any) {
        console.error("Failed to load interview:", error);

        if (mountedRef.current) {
          setConnectionError(
            error?.response?.data?.detail || "Unable to load the interview."
          );
        }
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    };

    void load();

    return () => {
      mountedRef.current = false;
      stopMicrophone();

      const session = sessionRef.current;
      sessionRef.current = null;

      if (session) {
        try {
          session.close();
        } catch {
          // Session may already be closed.
        }
      }
    };
  }, [id, navigate, stopMicrophone]);

  const startMicrophone = async () => {
    if (!sessionRef.current) {
      throw new Error("Gemini Live session is not connected.");
    }

    if (mediaStreamRef.current) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone access requires localhost or HTTPS.");
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    mediaStreamRef.current = stream;

    try {
      const context = new AudioContext();
      audioContextRef.current = context;

      if (context.state === "suspended") await context.resume();

      const source = context.createMediaStreamSource(stream);
      sourceRef.current = source;

      const processor = context.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      processor.onaudioprocess = (event) => {
        const session = sessionRef.current;
        if (!session || context.state !== "running") return;

        try {
          const input = event.inputBuffer.getChannelData(0);
          const resampled = resampleTo16k(input, context.sampleRate);
          const pcm16 = floatToPCM16(resampled);

          const exactBuffer = new Uint8Array(
            pcm16.buffer,
            pcm16.byteOffset,
            pcm16.byteLength
          ).slice().buffer;

          session.sendRealtimeInput({
            audio: {
              data: arrayBufferToBase64(exactBuffer),
              mimeType: "audio/pcm;rate=16000",
            },
          });
        } catch (error) {
          console.error("Failed to send microphone audio:", error);
        }
      };

      source.connect(processor);

      const silentGain = context.createGain();
      silentGain.gain.value = 0;
      processor.connect(silentGain);
      silentGain.connect(context.destination);

      setMicrophoneActive(true);
    } catch (error) {
      stopMicrophone();
      throw error;
    }
  };

  const connectToGeminiLive = async () => {
    if (!id || connectingRef.current || sessionRef.current) return;

    if (interview?.status === "completed") {
      navigate(`/results/${id}`);
      return;
    }

    connectingRef.current = true;
    setConnecting(true);
    setConnectionError("");
    setMicrophoneError("");
    setAnswerFeedback("");
    setTranscript("");
    setAiTranscript("");
    transcriptRef.current = "";
    aiTranscriptRef.current = "";

    let newSession: any = null;

    try {
      // Refresh first so Gemini starts with the database's current question.
      const latest = await refreshInterview();

      if (!latest) throw new Error("Could not load the interview.");

      if (latest.status === "completed") {
        navigate(`/results/${id}`);
        return;
      }

      const response = await api.post<RealtimeTokenResponse>(
        `/realtime/token/${id}`
      );

      const { token, model, role, interview_type, difficulty } = response.data;

      if (!token || !model) {
        throw new Error("Gemini Live token or model is missing.");
      }

      const ai = new GoogleGenAI({
        apiKey: token,
        httpOptions: { apiVersion: "v1alpha" },
      });

      newSession = await ai.live.connect({
        model,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: [
            "You are a professional AI mock interviewer.",
            `The candidate is interviewing for the ${role} role.`,
            `Interview type: ${interview_type}.`,
            `Difficulty: ${difficulty}.`,
            "Ask only the exact question provided by the application.",
            "Do not invent or independently advance to another question.",
            "Ask one question at a time.",
            "After asking the question, wait for the candidate's answer.",
            "Do not answer on behalf of the candidate.",
          ].join(" "),
        },
        callbacks: {
          onopen: () => {
            console.log("Gemini Live connection opened.");
            if (mountedRef.current) {
              setConnected(true);
              setConnecting(false);
            }
          },

          onmessage: (message) => {
            const content = message.serverContent;
            if (!content) return;

            const inputText = content.inputTranscription?.text;

            if (inputText) {
              transcriptRef.current += inputText;
              if (mountedRef.current) {
                setTranscript(transcriptRef.current);
              }
            }

            const outputText = content.outputTranscription?.text;

            if (outputText) {
              aiTranscriptRef.current += outputText;
              if (mountedRef.current) {
                setAiTranscript(aiTranscriptRef.current);
              }
            }

            for (const part of content.modelTurn?.parts ?? []) {
              const audio = part.inlineData;
              if (audio?.data) {
                void playAudioChunk(audio.data, audio.mimeType);
              }
            }
          },

          onerror: (event) => {
            console.error("Gemini Live connection error:", event);
            if (mountedRef.current) {
              setConnectionError(
                "Gemini Live connection error. Check the browser console."
              );
            }
          },

          onclose: (event) => {
            console.log("Gemini Live connection closed:", event);

            if (sessionRef.current === newSession) {
              sessionRef.current = null;
            }

            stopMicrophone();

            if (mountedRef.current) {
              setConnected(false);
              setConnecting(false);
            }

            connectingRef.current = false;
          },
        },
      });

      sessionRef.current = newSession;

      const playbackContext = new AudioContext();
      playbackContextRef.current = playbackContext;
      if (playbackContext.state === "suspended") {
        await playbackContext.resume();
      }

      await startMicrophone();

      const questionText = latest.current_question?.text;

      if (!questionText) {
        throw new Error(
          "The backend did not return a current question for this interview."
        );
      }

      newSession.sendRealtimeInput({
        text: `Ask the candidate this exact interview question aloud, without changing its meaning: ${questionText}`,
      });
    } catch (error: any) {
      console.error("Failed to start Gemini Live:", error);
      stopMicrophone();

      if (newSession) {
        try {
          newSession.close();
        } catch {
          // Ignore cleanup errors.
        }
      }

      if (sessionRef.current === newSession) {
        sessionRef.current = null;
      }

      if (mountedRef.current) {
        setConnected(false);
        setConnectionError(
          error?.response?.data?.detail ||
            error?.message ||
            "Unable to connect to Gemini Live."
        );

        if (error?.name === "NotAllowedError") {
          setMicrophoneError(
            "Microphone permission was denied. Allow access and try again."
          );
        }
      }
    } finally {
      connectingRef.current = false;
      if (mountedRef.current) setConnecting(false);
    }
  };

  const submitSpokenAnswer = async () => {
    if (!id || submittingRef.current) return;

    submittingRef.current = true;
    setSubmitting(true);
    setConnectionError("");
    setAnswerFeedback("");

    try {
      // Tell Gemini that the audio input for this answer has ended.
      const session = sessionRef.current;

      if (session) {
        try {
          session.sendRealtimeInput({ audioStreamEnd: true });
        } catch (error) {
          console.warn("Could not signal audio stream end:", error);
        }
      }

      stopMicrophone();

      // Allow the final transcription event time to arrive.
      await new Promise((resolve) => setTimeout(resolve, 1200));

      const answerText = transcriptRef.current.trim();

      if (!answerText) {
        setMicrophoneError(
          "No speech was transcribed. Reconnect, answer aloud, and try again."
        );
        if (sessionRef.current) {
          await startMicrophone();
        }
        return;
      }

      const response = await api.post<VoiceAnswerResponse>(
        `/interviews/${id}/voice-answer`,
        {
          transcript: answerText,
          duration_seconds: null,
        }
      );

      setAnswerFeedback(
        response.data.message || "Your answer was submitted successfully."
      );

      if (response.data.completed) {
        // The backend should generate the report when the final answer is saved.
        closeGeminiSession();

        setAnswerFeedback("Interview completed. Opening your results...");

        // Allow the report-generation request on the backend to finish.
        await new Promise((resolve) => setTimeout(resolve, 500));

        navigate(`/results/${id}`, { replace: true });
        return;
      }

      // Load the new question and updated current_index from the backend.
      const latest = await refreshInterview();

      if (!latest) {
        throw new Error("Unable to load the next question.");
      }

      if (latest.status === "completed") {
        closeGeminiSession();
        navigate(`/results/${id}`, { replace: true });
        return;
      }

      const nextQuestion = latest.current_question?.text;

      if (!nextQuestion) {
        throw new Error(
          "Your answer was saved, but the backend did not return the next question."
        );
      }

      // Start a fresh transcript for the next answer.
      transcriptRef.current = "";
      setTranscript("");

      // Keep the AI transcript as a conversation history.
      const liveSession = sessionRef.current;

      if (liveSession) {
        liveSession.sendRealtimeInput({
          text: `The previous answer has been submitted. Now ask this exact next question aloud and do not add another question: ${nextQuestion}`,
        });

        await startMicrophone();
      } else {
        setAnswerFeedback(
          "Answer saved. Reconnect to continue with the next question."
        );
      }
    } catch (error: any) {
      console.error("Failed to submit spoken answer:", error);

      setConnectionError(
        error?.response?.data?.detail ||
          error?.message ||
          "Unable to submit your answer."
      );

      // If submission failed, allow the candidate to retry.
      if (sessionRef.current && !mediaStreamRef.current) {
        try {
          await startMicrophone();
        } catch (micError) {
          console.error("Could not restart microphone:", micError);
        }
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setSubmitting(false);
    }
  };

  const disconnectFromGeminiLive = () => {
    closeGeminiSession();
  };

  if (loading) {
    return <div className="p-6">Loading interview...</div>;
  }

  if (!interview) {
    return (
      <div className="p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
          {connectionError || "Interview not found."}
        </div>
        <button
          onClick={() => navigate("/dashboard")}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-white"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  if (interview.status === "completed") {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold">Interview completed</h1>
        <p className="mt-2 text-slate-600">
          Your interview is complete. Open your results to review your performance.
        </p>
        <button
          onClick={() => navigate(`/results/${id}`)}
          className="mt-4 rounded-lg bg-blue-600 px-5 py-3 text-white"
        >
          View Results
        </button>
      </div>
    );
  }

  const currentQuestion = interview.current_question;
  const totalQuestions = Math.max(0, interview.total_questions || 0);
  const currentIndex = Math.max(0, interview.current_index || 0);
  const progress =
    totalQuestions > 0
      ? Math.min(100, (currentIndex / totalQuestions) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm text-slate-500">AI Mock Interview</p>
            <h1 className="text-2xl font-bold text-slate-900">
              {interview.role || interview.job_role || "Mock Interview"}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {interview.interview_type} • {interview.difficulty}
            </p>
          </div>

          <div className="text-sm text-slate-600">
            Question{" "}
            <span className="font-semibold text-slate-900">
              {totalQuestions === 0
                ? 0
                : Math.min(currentIndex + 1, totalQuestions)}
            </span>{" "}
            / {totalQuestions}
          </div>
        </div>

        <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="mt-2 text-sm text-slate-500">
          {currentIndex} of {totalQuestions} answers submitted
        </p>
      </div>

      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-slate-500">Current Question</p>
        <h2 className="mt-3 text-xl font-semibold text-slate-900">
          {currentQuestion?.text || "No current question was returned by the backend."}
        </h2>

        {currentQuestion?.skill && (
          <p className="mt-3 text-sm text-slate-500">
            Skill:{" "}
            <span className="font-medium text-slate-700">
              {currentQuestion.skill}
            </span>
          </p>
        )}
      </div>

      <div className="rounded-2xl border bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-500">AI Interviewer</p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">
              {microphoneActive
                ? "Listening..."
                : connected
                  ? "Connected"
                  : connecting
                    ? "Connecting..."
                    : "Disconnected"}
            </h2>
          </div>

          <div
            className={`h-4 w-4 rounded-full ${
              microphoneActive
                ? "bg-green-500"
                : connected
                  ? "bg-blue-500"
                  : "bg-slate-300"
            }`}
          />
        </div>

        {connectionError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {connectionError}
          </div>
        )}

        {microphoneError && (
          <div className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-4 text-sm text-orange-700">
            {microphoneError}
          </div>
        )}

        {answerFeedback && (
          <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
            {answerFeedback}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {!connected ? (
            <button
              onClick={connectToGeminiLive}
              disabled={connecting || submitting}
              className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {connecting ? "Connecting..." : "Connect & Start Interview"}
            </button>
          ) : (
            <>
              <button
                onClick={submitSpokenAnswer}
                disabled={submitting || !microphoneActive}
                className="rounded-lg bg-green-600 px-5 py-3 font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Submitting answer..." : "Submit spoken answer"}
              </button>

              <button
                onClick={disconnectFromGeminiLive}
                disabled={submitting}
                className="rounded-lg bg-red-600 px-5 py-3 font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                Disconnect
              </button>
            </>
          )}
        </div>

        <p className="mt-4 text-sm text-slate-500">
          Speak your answer, then select Submit spoken answer. Wait until your
          transcript appears before submitting. The next question loads after
          the backend accepts your answer.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <h3 className="font-semibold text-slate-900">
            Your speech transcript
          </h3>
          <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">
            {transcript || "Your recognized speech will appear here."}
          </p>
        </div>

        <div className="rounded-2xl border bg-white p-6 shadow-sm">
          <h3 className="font-semibold text-slate-900">
            AI interviewer transcript
          </h3>
          <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">
            {aiTranscript || "The AI interviewer's words will appear here."}
          </p>
        </div>
      </div>
    </div>
  );
}

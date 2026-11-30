import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export interface RealtimeSessionRequest {
  job_role: string;
  interview_type: string;
  difficulty: string;
}

export interface RealtimeSessionResponse {
  session_id: string;
  job_role: string;
  interview_type: string;
  difficulty: string;
  status: string;
  created_at: string;
}

export const createRealtimeSession = async (
  data: RealtimeSessionRequest
): Promise<RealtimeSessionResponse> => {
  const response = await axios.post<RealtimeSessionResponse>(
    `${API_BASE_URL}/realtime/session`,
    data
  );

  return response.data;
};
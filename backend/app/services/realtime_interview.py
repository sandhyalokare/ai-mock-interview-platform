from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from google import genai

from app.core.config import settings


class RealtimeInterviewService:
    SESSION_DURATION_MINUTES = 15

    # Current Gemini Live model documented for native audio.
    LIVE_MODEL = "gemini-3.8-live"

    def __init__(self) -> None:
        self._client: genai.Client | None = None

        if settings.GEMINI_API_KEY:
            self._client = genai.Client(
                api_key=settings.GEMINI_API_KEY
            )

    def create_session(
        self,
        interview_id: int,
        user_id: int,
        role: str,
        interview_type: str,
        difficulty: str,
    ) -> dict[str, Any]:

        now = datetime.now(timezone.utc)

        expires_at = now + timedelta(
            minutes=self.SESSION_DURATION_MINUTES
        )

        session_id = secrets.token_urlsafe(32)

        return {
            "session_id": session_id,
            "interview_id": interview_id,
            "user_id": user_id,
            "role": role,
            "interview_type": interview_type,
            "difficulty": difficulty,
            "status": "created",
            "created_at": now.isoformat(),
            "expires_at": expires_at.isoformat(),
            "duration_minutes": self.SESSION_DURATION_MINUTES,
        }

    def create_ephemeral_token(
        self,
        role: str,
        interview_type: str,
        difficulty: str,
    ) -> dict[str, Any]:

        if not self._client:
            raise RuntimeError(
                "Gemini API is not configured."
            )

        now = datetime.now(timezone.utc)

        expire_time = now + timedelta(minutes=15)

        new_session_expire_time = now + timedelta(minutes=1)

        token = self._client.auth_tokens.create(
            config={
                "uses": 1,
                "expire_time": expire_time.isoformat(),
                "new_session_expire_time": (
                    new_session_expire_time.isoformat()
                ),
                "live_connect_constraints": {
                    "model": self.LIVE_MODEL,
                    "config": {
                        "response_modalities": ["AUDIO"],
                        "input_audio_transcription": {},
                        "output_audio_transcription": {},
                    },
                },
            }
        )

        if not token.name:
            raise RuntimeError(
                "Gemini did not return an ephemeral token."
            )

        return {
            "token": token.name,
            "model": self.LIVE_MODEL,
            "expires_at": expire_time.isoformat(),
            "new_session_expires_at": (
                new_session_expire_time.isoformat()
            ),
            "role": role,
            "interview_type": interview_type,
            "difficulty": difficulty,
        }


realtime_interview_service = RealtimeInterviewService()
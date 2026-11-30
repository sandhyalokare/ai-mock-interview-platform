from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import current_user
from app.core.database import get_db
from app.models.interview import Interview
from app.models.user import User
from app.services.realtime_interview import realtime_interview_service


router = APIRouter(
    prefix="/realtime",
    tags=["Realtime Interview"],
)


# ---------------------------------------------------------
# Create Realtime Interview Session
# ---------------------------------------------------------

@router.post("/session/{interview_id}")
def create_realtime_session(
    interview_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    interview = (
        db.query(Interview)
        .filter(
            Interview.id == interview_id,
            Interview.user_id == user.id,
        )
        .first()
    )

    if not interview:
        raise HTTPException(
            status_code=404,
            detail="Interview not found.",
        )

    role = (
        getattr(interview, "role", None)
        or "General Interview"
    )

    interview_type = (
        getattr(interview, "interview_type", None)
        or getattr(interview, "type", None)
        or "Mixed"
    )

    difficulty = (
        getattr(interview, "difficulty", None)
        or "Intermediate"
    )

    session = realtime_interview_service.create_session(
        interview_id=interview.id,
        user_id=user.id,
        role=str(role),
        interview_type=str(interview_type),
        difficulty=str(difficulty),
    )

    return {
        "message": "Realtime interview session created.",
        "session": session,
    }


# ---------------------------------------------------------
# Create Gemini Live Ephemeral Token
# ---------------------------------------------------------

@router.post("/token/{interview_id}")
def create_realtime_token(
    interview_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    interview = (
        db.query(Interview)
        .filter(
            Interview.id == interview_id,
            Interview.user_id == user.id,
        )
        .first()
    )

    if not interview:
        raise HTTPException(
            status_code=404,
            detail="Interview not found.",
        )

    role = (
        getattr(interview, "role", None)
        or "General Interview"
    )

    interview_type = (
        getattr(interview, "interview_type", None)
        or getattr(interview, "type", None)
        or "Mixed"
    )

    difficulty = (
        getattr(interview, "difficulty", None)
        or "Intermediate"
    )

    try:
        token_data = (
            realtime_interview_service.create_ephemeral_token(
                role=str(role),
                interview_type=str(interview_type),
                difficulty=str(difficulty),
            )
        )

    except Exception as exc:
        print("Gemini Live token error:", exc)

        raise HTTPException(
            status_code=503,
            detail="Gemini Live service is currently unavailable.",
        )

    return {
        "message": "Gemini Live token created.",
        "interview_id": interview.id,
        **token_data,
    }
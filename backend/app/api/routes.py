import os
import secrets
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi.responses import FileResponse

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
)
from pydantic import BaseModel, Field
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.api.deps import current_user, admin_user
from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_password, verify_password, hash_value
from app.models import *
from app.schemas import *
from app.services.auth import (
    issue_otp,
    check_otp,
    issue_reset,
    make_tokens,
)
from app.services.resume import extract_text
from app.services.analysis import analyze
from app.services.interview import (
    create_interview,
    current_question,
    complete_report,
)

router = APIRouter()

# ============================================================
# Request models
# ============================================================

class VoiceAnswerIn(BaseModel):
    transcript: str = Field(..., min_length=1, max_length=20000)
    duration_seconds: float | None = Field(
        default=None,
        ge=0,
        le=3600,
    )

class PasswordResetIn(BaseModel):
    email: str = Field(..., min_length=3, max_length=254)
    otp: str = Field(..., min_length=1, max_length=20)
    password: str = Field(..., min_length=8, max_length=128)

# ============================================================
# Authentication
# ============================================================

@router.post("/auth/register", response_model=MessageOut)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    if data.password != data.confirm_password:
        raise HTTPException(
            status_code=400,
            detail="Passwords do not match",
        )

    if (
        len(data.password) < 8
        or not any(c.isupper() for c in data.password)
        or not any(c.isdigit() for c in data.password)
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "Password must contain 8+ characters, "
                "an uppercase letter and a number"
            ),
        )

    email = data.email.strip().lower()

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(
            status_code=409,
            detail="Email already registered",
        )

    user = User(
        full_name=data.full_name.strip(),
        email=email,
        password_hash=hash_password(data.password),
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to create the account",
        ) from exc

    try:
        issue_otp(db, user)
    except Exception as exc:
        # Remove the newly created account if the verification
        # email cannot be issued, preserving the existing behavior.
        try:
            db.delete(user)
            db.commit()
        except Exception:
            db.rollback()

        raise HTTPException(
            status_code=503,
            detail="Verification email could not be sent",
        ) from exc

    return {
        "message": "Registration successful. Check your email for the OTP."
    }

@router.post("/auth/verify-otp", response_model=MessageOut)
def verify(data: OTPIn, db: Session = Depends(get_db)):
    email = data.email.strip().lower()

    user = db.query(User).filter(User.email == email).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="Account not found",
        )

    if not check_otp(db, user, data.otp):
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired OTP",
        )

    return {"message": "Email verified successfully"}

@router.post("/auth/resend-otp", response_model=MessageOut)
def resend(data: OTPIn, db: Session = Depends(get_db)):
    email = data.email.strip().lower()

    user = db.query(User).filter(User.email == email).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="Account not found",
        )

    if user.is_email_verified:
        return {"message": "Email is already verified"}

    try:
        issue_otp(db, user)
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Unable to send a new OTP",
        ) from exc

    return {"message": "A new OTP was sent"}

@router.post("/auth/login", response_model=TokenOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    email = data.email.strip().lower()

    user = db.query(User).filter(User.email == email).first()

    if not user or not verify_password(
        data.password,
        user.password_hash,
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
        )

    if not user.is_email_verified:
        raise HTTPException(
            status_code=403,
            detail="Please verify your email first",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Account is inactive",
        )

    access_token, refresh_token = make_tokens(db, user)

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
    }

@router.post("/auth/forgot-password", response_model=MessageOut)
def forgot(data: OTPIn, db: Session = Depends(get_db)):
    email = data.email.strip().lower()

    user = db.query(User).filter(User.email == email).first()

    # Use the same response whether or not the account exists.
    if user:
        try:
            issue_reset(db, user)
        except Exception:
            db.rollback()

    return {
        "message": "If that email exists, a password reset OTP has been sent"
    }

@router.post("/auth/reset-password", response_model=MessageOut)
def reset(data: PasswordResetIn, db: Session = Depends(get_db)):
    email = data.email.strip().lower()
    otp = data.otp.strip()
    password = data.password

    if (
        len(password) < 8
        or not any(c.isupper() for c in password)
        or not any(c.isdigit() for c in password)
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                "Password must contain 8+ characters, "
                "an uppercase letter and a number"
            ),
        )

    user = db.query(User).filter(User.email == email).first()

    if not user:
        raise HTTPException(
            status_code=400,
            detail="Invalid reset request",
        )

    reset_row = (
        db.query(PasswordReset)
        .filter(
            PasswordReset.user_id == user.id,
            PasswordReset.used_at.is_(None),
        )
        .order_by(desc(PasswordReset.created_at))
        .first()
    )

    if not reset_row:
        raise HTTPException(
            status_code=400,
            detail="Reset OTP expired or invalid",
        )

    expires_at = reset_row.expires_at

    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if datetime.now(timezone.utc) > expires_at:
        raise HTTPException(
            status_code=400,
            detail="Reset OTP expired or invalid",
        )

    if not secrets.compare_digest(
        reset_row.token_hash,
        hash_value(otp),
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid reset OTP",
        )

    try:
        user.password_hash = hash_password(password)
        reset_row.used_at = datetime.now(timezone.utc)
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to reset password",
        ) from exc

    return {"message": "Password reset successfully"}

# ============================================================
# Candidate profile
# ============================================================

@router.get("/profile")
def profile(user=Depends(current_user)):
    candidate_profile = user.profile

    return {
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
        },
        "profile": (
            None
            if not candidate_profile
            else {
                "phone": candidate_profile.phone,
                "education": candidate_profile.education,
                "experience": candidate_profile.experience,
                "skills": candidate_profile.skills,
                "target_role": candidate_profile.target_role,
                "preferred_interview_type":
                    candidate_profile.preferred_interview_type,
                "career_objective": candidate_profile.career_objective,
            }
        ),
    }

@router.put("/profile")
def update_profile(
    data: ProfileIn,
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    try:
        user.full_name = data.full_name.strip()

        candidate_profile = user.profile

        if not candidate_profile:
            candidate_profile = CandidateProfile(user_id=user.id)
            db.add(candidate_profile)

        for key, value in data.model_dump().items():
            if key != "full_name":
                setattr(candidate_profile, key, value)

        db.commit()

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to update profile",
        ) from exc

    return {"message": "Profile updated"}

# ============================================================
# Resume upload and listing
# ============================================================

@router.post("/resume/upload")
def upload_resume(
    file: UploadFile = File(...),
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    allowed_types = {
        "application/pdf": ".pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
            ".docx",
    }

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are supported",
        )

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024

    # Read one byte beyond the limit so oversized uploads are rejected
    # without writing the entire file to disk.
    data = file.file.read(max_bytes + 1)

    if len(data) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail="File too large",
        )

    folder = Path(settings.UPLOAD_DIR)
    folder.mkdir(parents=True, exist_ok=True)

    extension = allowed_types[file.content_type]
    filename = f"{user.id}_{secrets.token_hex(12)}{extension}"
    path = folder / filename

    try:
        path.write_bytes(data)

        extracted_text = extract_text(
            str(path),
            file.content_type,
        )

        resume = Resume(
            user_id=user.id,
            filename=Path(file.filename or filename).name,
            content_type=file.content_type,
            stored_path=str(path),
            extracted_text=extracted_text[:50000],
        )

        db.add(resume)
        db.commit()
        db.refresh(resume)

    except Exception as exc:
        db.rollback()

        try:
            path.unlink(missing_ok=True)
        except OSError:
            pass

        raise HTTPException(
            status_code=500,
            detail="Unable to process or save the resume",
        ) from exc

    return {
        "id": resume.id,
        "filename": resume.filename,
        "characters_extracted": len(extracted_text),
    }

@router.get("/resume")
def resumes(
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Resume)
        .filter(Resume.user_id == user.id)
        .order_by(desc(Resume.created_at))
        .all()
    )

    return [
        {
            "id": resume.id,
            "filename": resume.filename,
            "created_at": resume.created_at,
        }
        for resume in rows
    ]

# ============================================================
# Catalog
# ============================================================

@router.get("/catalog")
def catalog(db: Session = Depends(get_db)):
    return {
        "roles": [
            role.name
            for role in db.query(JobRole).order_by(JobRole.name).all()
        ],
        "skills": [
            skill.name
            for skill in db.query(Skill).order_by(Skill.name).all()
        ],
        "types": [
            "Technical",
            "HR",
            "Behavioral",
            "Coding",
            "Mixed",
        ],
        "difficulties": [
            "Beginner",
            "Intermediate",
            "Advanced",
            "Expert",
        ],
    }

# ============================================================
# Candidate interviews
# ============================================================

@router.post("/interviews")
def start(
    data: InterviewCreate,
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    try:
        interview = create_interview(
            db,
            user.id,
            data.role,
            data.interview_type,
            data.difficulty,
            data.total_questions,
        )

        db.refresh(interview)

        return {
            "id": interview.id,
            "role": interview.role,
            "interview_type": interview.interview_type,
            "difficulty": interview.difficulty,
            "status": interview.status,
            "total_questions": interview.total_questions,
            "current_index": interview.current_index,
            "started_at": interview.started_at,
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to start the interview",
        ) from exc

@router.get("/interviews")
def interviews(
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Interview)
        .filter(Interview.user_id == user.id)
        .order_by(desc(Interview.started_at))
        .all()
    )

    return [
        {
            "id": interview.id,
            "role": interview.role,
            "type": interview.interview_type,
            "difficulty": interview.difficulty,
            "status": interview.status,
            "score": (
                db.query(PerformanceReport.overall)
                .filter(
                    PerformanceReport.interview_id == interview.id
                )
                .scalar()
                or None
            ),
            "started_at": interview.started_at,
        }
        for interview in rows
    ]

@router.get("/interviews/{iid}")
def get_interview(
    iid: int,
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    interview = (
        db.query(Interview)
        .filter(
            Interview.id == iid,
            Interview.user_id == user.id,
        )
        .first()
    )

    if not interview:
        raise HTTPException(
            status_code=404,
            detail="Interview not found",
        )

    interview_question, question = current_question(db, interview)

    skill_name = None

    if question and question.skill_id:
        skill = db.get(Skill, question.skill_id)
        if skill:
            skill_name = skill.name

    return {
        "id": interview.id,
        "role": interview.role,
        "job_role": interview.role,
        "interview_type": interview.interview_type,
        "difficulty": interview.difficulty,
        "status": interview.status,
        "total_questions": interview.total_questions,
        "current_index": interview.current_index,
        "current_question": (
            None
            if not question
            else {
                "id": question.id,
                "text": question.text,
                "category": question.category,
                "difficulty": question.difficulty,
                "skill": skill_name,
            }
        ),
    }

# ============================================================
# Submit a text answer
# ============================================================

@router.post("/interviews/{iid}/answer")
def answer(
    iid: int,
    data: AnswerIn,
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    interview = (
        db.query(Interview)
        .filter(
            Interview.id == iid,
            Interview.user_id == user.id,
        )
        .first()
    )

    if not interview:
        raise HTTPException(
            status_code=404,
            detail="Interview not found",
        )

    if interview.status != "in_progress":
        raise HTTPException(
            status_code=400,
            detail="Interview is not active",
        )

    interview_question, question = current_question(db, interview)

    if not interview_question or not question:
        raise HTTPException(
            status_code=400,
            detail="No current question",
        )

    try:
        answer_row = Answer(
            interview_question_id=interview_question.id,
            answer_text=data.answer_text,
            answer_type=data.answer_type,
            transcript=data.transcript,
            duration_seconds=data.duration_seconds,
        )

        db.add(answer_row)
        db.flush()

        analysis_result = analyze(data.answer_text, question)

        db.add(
            AnswerAnalysis(
                answer_id=answer_row.id,
                **analysis_result,
            )
        )

        interview.current_index += 1

        completed = (
            interview.current_index >= interview.total_questions
        )

        if completed:
            interview.status = "completed"
            interview.completed_at = datetime.now(timezone.utc)

        db.commit()

        report_id = None

        if completed:
            report = complete_report(db, interview)
            report_id = report.id

        return {
            "completed": completed,
            "analysis": analysis_result,
            "next_index": interview.current_index,
            "report_id": report_id,
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to save and analyze the answer",
        ) from exc

# ============================================================
# Submit a voice answer transcript
# ============================================================

@router.post("/interviews/{iid}/voice-answer")
def submit_voice_answer(
    iid: int,
    data: VoiceAnswerIn,
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    interview = (
        db.query(Interview)
        .filter(
            Interview.id == iid,
            Interview.user_id == user.id,
        )
        .first()
    )

    if not interview:
        raise HTTPException(
            status_code=404,
            detail="Interview not found",
        )

    if interview.status != "in_progress":
        raise HTTPException(
            status_code=400,
            detail="Interview is not active",
        )

    transcript = data.transcript.strip()

    if not transcript:
        raise HTTPException(
            status_code=400,
            detail="Voice transcript cannot be empty",
        )

    interview_question, question = current_question(db, interview)

    if not interview_question or not question:
        raise HTTPException(
            status_code=400,
            detail="No current interview question",
        )

    # Avoid creating another answer for the same question.
    existing_answer = (
        db.query(Answer)
        .filter(
            Answer.interview_question_id == interview_question.id
        )
        .first()
    )

    if existing_answer:
        raise HTTPException(
            status_code=409,
            detail="An answer has already been submitted for this question",
        )

    try:
        answer_row = Answer(
            interview_question_id=interview_question.id,
            answer_text=transcript,
            answer_type="voice",
            transcript=transcript,
            duration_seconds=data.duration_seconds,
        )

        db.add(answer_row)
        db.flush()

        analysis_result = analyze(transcript, question)

        db.add(
            AnswerAnalysis(
                answer_id=answer_row.id,
                **analysis_result,
            )
        )

        interview.current_index += 1

        completed = (
            interview.current_index >= interview.total_questions
        )

        if completed:
            interview.status = "completed"
            interview.completed_at = datetime.now(timezone.utc)

        db.commit()

        report_id = None

        if completed:
            report = complete_report(db, interview)
            report_id = report.id

        return {
            "message": "Voice answer submitted successfully",
            "completed": completed,
            "analysis": analysis_result,
            "next_index": interview.current_index,
            "report_id": report_id,
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        # Log the full traceback to the backend terminal for diagnosis.
        # Keep the response generic so internal details are not exposed to clients.
        import logging

        logging.getLogger(__name__).exception(
            "Failed to save/analyze voice answer for interview %s",
            iid,
        )
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to save and analyze the voice answer",
        ) from exc

# ============================================================
# Complete an interview manually
# ============================================================

@router.post("/interviews/{iid}/complete")
def complete(
    iid: int,
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    interview = (
        db.query(Interview)
        .filter(
            Interview.id == iid,
            Interview.user_id == user.id,
        )
        .first()
    )

    if not interview:
        raise HTTPException(
            status_code=404,
            detail="Interview not found",
        )

    try:
        report = (
            db.query(PerformanceReport)
            .filter(PerformanceReport.interview_id == iid)
            .first()
        )

        interview.status = "completed"

        if not interview.completed_at:
            interview.completed_at = datetime.now(timezone.utc)

        db.commit()

        if not report:
            report = complete_report(db, interview)

        return {
            "message": "Interview completed",
            "report_id": report.id,
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to complete the interview",
        ) from exc

# ============================================================
# Interview results
# ============================================================

@router.get("/results/{iid}")
def result(
    iid: int,
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    interview = (
        db.query(Interview)
        .filter(
            Interview.id == iid,
            Interview.user_id == user.id,
        )
        .first()
    )

    if not interview:
        raise HTTPException(
            status_code=404,
            detail="Interview not found",
        )

    report = (
        db.query(PerformanceReport)
        .filter(PerformanceReport.interview_id == iid)
        .first()
    )

    if not report:
        raise HTTPException(
            status_code=404,
            detail="Report not ready",
        )

    gaps = (
        db.query(SkillGap)
        .filter(SkillGap.report_id == report.id)
        .all()
    )

    recommendations_rows = (
        db.query(Recommendation)
        .filter(Recommendation.report_id == report.id)
        .all()
    )

    return {
        "interview": {
            "id": interview.id,
            "role": interview.role,
            "type": interview.interview_type,
            "difficulty": interview.difficulty,
        },
        "report": {
            "overall": report.overall,
            "technical": report.technical,
            "communication": report.communication,
            "relevance": report.relevance,
            "problem_solving": report.problem_solving,
            "behavioral": report.behavioral,
            "strengths": report.strengths,
            "weaknesses": report.weaknesses,
        },
        "skill_gaps": [
            {
                "skill": gap.skill,
                "priority": gap.priority,
                "score": gap.score,
                "evidence": gap.evidence,
            }
            for gap in gaps
        ],
        "recommendations": [
            {
                "skill": item.skill,
                "priority": item.priority,
                "recommendation": item.recommendation,
            }
            for item in recommendations_rows
        ],
    }

# ============================================================
# Candidate analytics
# ============================================================

@router.get("/analytics")
def analytics(
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(PerformanceReport)
        .join(Interview)
        .filter(Interview.user_id == user.id)
        .order_by(PerformanceReport.created_at)
        .all()
    )

    technical_total = sum(
        float(report.technical or 0) for report in rows
    )
    communication_total = sum(
        float(report.communication or 0) for report in rows
    )

    if not rows:
        strongest = "—"
        weakest = "—"
    elif technical_total >= communication_total:
        strongest = "Technical"
        weakest = "Communication"
    else:
        strongest = "Communication"
        weakest = "Technical"

    return {
        "trend": [
            {
                "label": index + 1,
                "score": report.overall,
                "technical": report.technical,
                "communication": report.communication,
            }
            for index, report in enumerate(rows)
        ],
        "count": len(rows),
        "average": (
            round(
                sum(float(report.overall or 0) for report in rows)
                / len(rows),
                2,
            )
            if rows
            else 0
        ),
        "strongest": strongest,
        "weakest": weakest,
    }

@router.get("/recommendations")
def recommendations(
    user=Depends(current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Recommendation)
        .filter(Recommendation.user_id == user.id)
        .order_by(Recommendation.priority)
        .all()
    )

    return [
        {
            "id": item.id,
            "skill": item.skill,
            "priority": item.priority,
            "recommendation": item.recommendation,
            "completed": item.is_completed,
        }
        for item in rows
    ]

# ============================================================
# Admin: users
# ============================================================

@router.get("/admin/users")
def admin_users(
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(User)
        .order_by(desc(User.created_at))
        .all()
    )

    return [
        {
            "id": item.id,
            "name": item.full_name,
            "email": item.email,
            "role": item.role,
            "active": item.is_active,
            "verified": item.is_email_verified,
        }
        for item in rows
    ]

@router.put("/admin/users/{uid}/status")
def admin_user_status(
    uid: int,
    active: bool,
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    target_user = db.get(User, uid)

    if not target_user:
        raise HTTPException(
            status_code=404,
            detail="User not found",
        )

    target_user.is_active = active

    try:
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to update user status",
        ) from exc

    return {"message": "User status updated"}

# ============================================================
# Admin: resumes
# ============================================================

@router.get("/admin/resumes")
def admin_resumes(
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Resume, User)
        .join(User, Resume.user_id == User.id)
        .order_by(desc(Resume.created_at))
        .all()
    )

    return [
        {
            "id": resume.id,
            "user_id": resume.user_id,
            "candidate_name": candidate.full_name,
            "candidate_email": candidate.email,
            "filename": resume.filename,
            "content_type": resume.content_type,
            "has_extracted_text": bool(resume.extracted_text),
            "created_at": resume.created_at,
        }
        for resume, candidate in rows
    ]


# ============================================================
# Admin: view or download an uploaded resume
# ============================================================

@router.get("/admin/resumes/{resume_id}/view")
def admin_view_resume(
    resume_id: int,
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()

    if not resume:
        raise HTTPException(
            status_code=404,
            detail="Resume not found",
        )

    # Resolve both paths against the backend process working directory.
    # This matches the path used by the existing resume upload endpoint.
    upload_directory = Path(settings.UPLOAD_DIR).resolve()
    resume_path = Path(resume.stored_path).resolve()

    # Prevent path traversal or serving files outside the upload directory.
    try:
        resume_path.relative_to(upload_directory)
    except ValueError:
        raise HTTPException(
            status_code=403,
            detail="Invalid resume file location",
        )

    if not resume_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Resume file does not exist on the server",
        )

    allowed_types = {
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }

    if resume.content_type not in allowed_types:
        raise HTTPException(
            status_code=415,
            detail="Unsupported resume file type",
        )

    safe_filename = Path(resume.filename).name.replace('"', "")
    disposition = (
        "inline"
        if resume.content_type == "application/pdf"
        else "attachment"
    )

    return FileResponse(
        path=str(resume_path),
        media_type=resume.content_type,
        headers={
            "Content-Disposition": (
                f'{disposition}; filename="{safe_filename}"'
            )
        },
    )

# ============================================================
# Admin: candidate profiles
# ============================================================

@router.get("/admin/profiles")
def admin_candidate_profiles(
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(CandidateProfile, User)
        .join(User, CandidateProfile.user_id == User.id)
        .order_by(desc(CandidateProfile.updated_at))
        .all()
    )

    return [
        {
            "id": profile.id,
            "user_id": profile.user_id,
            "candidate_name": candidate.full_name,
            "candidate_email": candidate.email,
            "phone": profile.phone,
            "education": profile.education,
            "experience": profile.experience,
            "skills": profile.skills,
            "target_role": profile.target_role,
            "preferred_interview_type": profile.preferred_interview_type,
            "career_objective": profile.career_objective,
            "updated_at": profile.updated_at,
        }
        for profile, candidate in rows
    ]

# ============================================================
# Admin: interviews
# ============================================================

@router.get("/admin/interviews")
def admin_interviews(
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Interview)
        .order_by(desc(Interview.started_at))
        .all()
    )

    return [
        {
            "id": interview.id,
            "user_id": interview.user_id,
            "role": interview.role,
            "type": interview.interview_type,
            "difficulty": interview.difficulty,
            "status": interview.status,
            "score": (
                db.query(PerformanceReport.overall)
                .filter(
                    PerformanceReport.interview_id == interview.id
                )
                .scalar()
            ),
        }
        for interview in rows
    ]


# ============================================================
# Admin: all candidate performance reports
# ============================================================

@router.get("/admin/reports")
def admin_all_reports(
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(
            PerformanceReport,
            Interview,
            User,
        )
        .join(
            Interview,
            PerformanceReport.interview_id == Interview.id,
        )
        .join(
            User,
            Interview.user_id == User.id,
        )
        .order_by(desc(PerformanceReport.created_at))
        .all()
    )

    return [
        {
            "report_id": report.id,
            "interview_id": interview.id,

            "candidate_id": candidate.id,
            "candidate_name": candidate.full_name,
            "candidate_email": candidate.email,

            "role": interview.role,
            "interview_type": interview.interview_type,
            "difficulty": interview.difficulty,
            "interview_status": interview.status,

            "overall": report.overall,
            "technical": report.technical,
            "communication": report.communication,
            "relevance": report.relevance,
            "problem_solving": report.problem_solving,
            "behavioral": report.behavioral,

            "strengths": report.strengths,
            "weaknesses": report.weaknesses,

            "interview_date": (
                interview.started_at.isoformat()
                if interview.started_at else None
            ),

            "completed_at": (
                interview.completed_at.isoformat()
                if interview.completed_at else None
            ),

            "report_date": (
                report.created_at.isoformat()
                if report.created_at else None
            ),
        }
        for report, interview, candidate in rows
    ]

# ============================================================
# Admin: question management
# ============================================================

@router.post("/admin/questions")
def admin_question(
    data: QuestionAdminIn,
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    try:
        job_role = (
            db.query(JobRole)
            .filter(JobRole.name == data.role)
            .first()
        )

        if not job_role:
            job_role = JobRole(name=data.role)
            db.add(job_role)
            db.flush()

        skill = (
            db.query(Skill)
            .filter(Skill.name == data.skill)
            .first()
        )

        if not skill:
            skill = Skill(name=data.skill)
            db.add(skill)
            db.flush()

        question = Question(
            text=data.text,
            role_id=job_role.id,
            skill_id=skill.id,
            category=data.category,
            difficulty=data.difficulty,
            expected_concepts=data.expected_concepts,
            keywords=data.keywords,
            evaluation_criteria=data.evaluation_criteria,
        )

        db.add(question)
        db.commit()
        db.refresh(question)

        return {"id": question.id}

    except HTTPException:
        db.rollback()
        raise

    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to create question",
        ) from exc

@router.get("/admin/questions")
def admin_questions(
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Question)
        .order_by(desc(Question.id))
        .all()
    )

    return [
        {
            "id": question.id,
            "text": question.text,
            "difficulty": question.difficulty,
            "category": question.category,
        }
        for question in rows
    ]

@router.delete("/admin/questions/{qid}")
def admin_delete_question(
    qid: int,
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    question = db.get(Question, qid)

    if not question:
        raise HTTPException(
            status_code=404,
            detail="Question not found",
        )

    question.is_active = False

    try:
        db.commit()
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to deactivate question",
        ) from exc

    return {"message": "Question deactivated"}

# ============================================================
# Admin: analytics
# ============================================================

@router.get("/admin/analytics")
def admin_analytics(
    user=Depends(admin_user),
    db: Session = Depends(get_db),
):
    total_interviews = db.query(Interview).count()
    average_score = db.query(
        func.avg(PerformanceReport.overall)
    ).scalar()

    role_counts = (
        db.query(
            Interview.role,
            func.count(Interview.id),
        )
        .group_by(Interview.role)
        .all()
    )

    return {
        "total_interviews": total_interviews,
        "average_score": round(float(average_score or 0), 2),
        "selected_roles": [
            {"role": role, "count": count}
            for role, count in role_counts
        ],
    }

from typing import List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.ai.question_generator import question_generator


router = APIRouter(
    prefix="/api/ai",
    tags=["AI"],
)


class GenerateQuestionsRequest(BaseModel):
    role: str = Field(..., min_length=2, max_length=100)
    interview_type: str = Field(..., min_length=2, max_length=30)
    difficulty: str = Field(..., min_length=2, max_length=30)

    skills: List[str] = Field(
        default_factory=list,
        max_length=20,
    )

    experience: Optional[str] = Field(
        default=None,
        max_length=100,
    )

    candidate_context: Optional[str] = Field(
        default=None,
        max_length=5000,
    )

    number_of_questions: int = Field(
        default=5,
        ge=1,
        le=20,
    )

    previous_questions: List[str] = Field(
        default_factory=list,
        max_length=50,
    )


class GeneratedQuestionResponse(BaseModel):
    question: str
    type: str
    difficulty: str
    skill: str
    expected_concepts: List[str]


class GenerateQuestionsResponse(BaseModel):
    questions: List[GeneratedQuestionResponse]


@router.post(
    "/questions/generate",
    response_model=GenerateQuestionsResponse,
)
def generate_interview_questions(
    request: GenerateQuestionsRequest,
):
    """
    Generate AI-powered interview questions.

    This endpoint delegates question generation to the
    InterviewQuestionGenerator service.
    """

    try:
        questions = question_generator.generate_questions(
            role=request.role,
            interview_type=request.interview_type,
            difficulty=request.difficulty,
            skills=request.skills,
            experience=request.experience,
            candidate_context=request.candidate_context,
            number_of_questions=request.number_of_questions,
            previous_questions=request.previous_questions,
        )

        return {
            "questions": questions,
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    except RuntimeError as exc:
        raise HTTPException(
            status_code=503,
            detail="AI question generation service is temporarily unavailable.",
        ) from exc

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Failed to generate interview questions.",
        ) from exc
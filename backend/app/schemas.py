from pydantic import BaseModel, EmailStr, Field

class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)

class OTPIn(BaseModel):
    email: EmailStr
    otp: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class TokenOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"

class MessageOut(BaseModel):
    message: str

class ProfileIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    phone: str = ""
    education: str = ""
    experience: str = ""
    skills: str = ""
    target_role: str = ""
    preferred_interview_type: str = ""
    career_objective: str = ""


class InterviewCreate(BaseModel):
    role: str = ""
    interview_type: str = "Mixed"
    difficulty: str = Field(default="Intermediate", min_length=1, max_length=30)
    total_questions: int = Field(default=10, ge=10, le=20)


class AnswerIn(BaseModel):
    answer_text: str = Field(min_length=1, max_length=15000)
    answer_type: str = "text"
    transcript: str | None = None
    duration_seconds: float | None = None

class QuestionOut(BaseModel):
    id: int
    text: str
    category: str
    difficulty: str
    skill: str | None = None

class InterviewOut(BaseModel):
    id: int
    role: str
    interview_type: str
    difficulty: str
    status: str
    total_questions: int
    current_index: int
    current_question: QuestionOut | None = None

class QuestionAdminIn(BaseModel):
    text: str
    role: str
    skill: str
    category: str
    difficulty: str
    expected_concepts: str = ""
    keywords: str = ""
    evaluation_criteria: str = ""

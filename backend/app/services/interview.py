from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.catalog import Question, JobRole, Skill
from app.models.interview import (
    Interview,
    InterviewQuestion,
    Answer,
    AnswerAnalysis,
)
from app.models.report import (
    PerformanceReport,
    SkillGap,
    Recommendation,
)
from app.services.gemini_service import gemini_service


def choose_questions(
    db: Session,
    role: str,
    interview_type: str,
    difficulty: str,
    total: int,
    exclude_ids: list[int] | None = None,
):
    """
    Select questions for an interview.

    Priority:
    1. Exact role + exact difficulty from database.
    2. Same role with another difficulty.
    3. Gemini-generated questions.
    """

    exclude_ids = exclude_ids or []

    questions: list[Question] = []

    # ---------------------------------------------------------
    # Find role
    # ---------------------------------------------------------
    job_role = (
        db.query(JobRole)
        .filter(JobRole.name == role)
        .first()
    )

    # ---------------------------------------------------------
    # 1. Exact role + difficulty
    # ---------------------------------------------------------
    if job_role:

        query = (
            db.query(Question)
            .filter(
                Question.role_id == job_role.id,
                Question.difficulty == difficulty,
                Question.is_active.is_(True),
            )
        )

        if exclude_ids:
            query = query.filter(
                ~Question.id.in_(exclude_ids)
            )

        questions = query.limit(total).all()

    # ---------------------------------------------------------
    # 2. Same role, any difficulty
    # ---------------------------------------------------------
    if len(questions) < total and job_role:

        remaining = total - len(questions)

        query = (
            db.query(Question)
            .filter(
                Question.role_id == job_role.id,
                Question.is_active.is_(True),
            )
        )

        existing_ids = [question.id for question in questions]

        excluded = list(set(exclude_ids + existing_ids))

        if excluded:
            query = query.filter(
                ~Question.id.in_(excluded)
            )

        more_questions = query.limit(remaining).all()

        questions.extend(more_questions)

    # ---------------------------------------------------------
    # 3. Gemini-generated questions
    # ---------------------------------------------------------
    while len(questions) < total:

        if not gemini_service.available:
            break

        try:
            skill_name = None

            # Try to select a relevant skill.
            if role:
                skill = (
                    db.query(Skill)
                    .filter(Skill.name.ilike(f"%{role}%"))
                    .first()
                )

                if skill:
                    skill_name = skill.name

            # Fallback to any available skill.
            if not skill_name:
                skill = (
                    db.query(Skill)
                    .order_by(Skill.name)
                    .first()
                )

                if skill:
                    skill_name = skill.name

            generated = gemini_service.generate_interview_question(
                role=role,
                interview_type=interview_type,
                difficulty=difficulty,
                skill=skill_name,
            )

            # -------------------------------------------------
            # IMPORTANT:
            # GeminiService currently returns a STRING.
            #
            # Example:
            # "Explain how closures work in JavaScript..."
            #
            # Support both string and dictionary responses.
            # -------------------------------------------------
            if isinstance(generated, str):

                question_text = generated.strip()

                generated_data = {
                    "text": question_text,
                    "skill": skill_name or "General",
                    "difficulty": difficulty,
                    "expected_concepts": "",
                    "keywords": "",
                    "evaluation_criteria": (
                        "Evaluate correctness, relevance, "
                        "completeness, and clarity."
                    ),
                }

            elif isinstance(generated, dict):

                question_text = str(
                    generated.get("text", "")
                ).strip()

                generated_data = {
                    "text": question_text,
                    "skill": generated.get(
                        "skill",
                        skill_name or "General",
                    ),
                    "difficulty": generated.get(
                        "difficulty",
                        difficulty,
                    ),
                    "expected_concepts": generated.get(
                        "expected_concepts",
                        "",
                    ),
                    "keywords": generated.get(
                        "keywords",
                        "",
                    ),
                    "evaluation_criteria": generated.get(
                        "evaluation_criteria",
                        (
                            "Evaluate correctness, relevance, "
                            "completeness, and clarity."
                        ),
                    ),
                }

            else:
                break

            # -------------------------------------------------
            # Validate generated question
            # -------------------------------------------------
            if not question_text:
                break

            # -------------------------------------------------
            # Prevent duplicate question
            # -------------------------------------------------
            existing_question = (
                db.query(Question)
                .filter(
                    Question.text == question_text
                )
                .first()
            )

            if existing_question:

                # Avoid repeatedly adding the same question.
                if existing_question.id not in [
                    q.id for q in questions
                ]:
                    questions.append(existing_question)

                else:
                    break

                continue

            # -------------------------------------------------
            # Ensure role exists
            # -------------------------------------------------
            if not job_role:

                job_role = (
                    db.query(JobRole)
                    .filter(JobRole.name == role)
                    .first()
                )

                if not job_role:

                    job_role = JobRole(
                        name=role
                    )

                    db.add(job_role)
                    db.flush()

            # -------------------------------------------------
            # Ensure skill exists
            # -------------------------------------------------
            generated_skill_name = (
                generated_data["skill"]
                or skill_name
                or "General"
            )

            generated_skill = (
                db.query(Skill)
                .filter(
                    Skill.name == generated_skill_name
                )
                .first()
            )

            if not generated_skill:

                generated_skill = Skill(
                    name=generated_skill_name
                )

                db.add(generated_skill)
                db.flush()

            # -------------------------------------------------
            # Save Gemini question to database
            # -------------------------------------------------
            new_question = Question(
                text=question_text,
                role_id=job_role.id,
                skill_id=generated_skill.id,
                category=interview_type,
                difficulty=generated_data["difficulty"],
                expected_concepts=generated_data[
                    "expected_concepts"
                ],
                keywords=generated_data["keywords"],
                evaluation_criteria=generated_data[
                    "evaluation_criteria"
                ],
                is_active=True,
            )

            db.add(new_question)
            db.flush()

            questions.append(new_question)

        except Exception as exc:

            print(
                "Gemini question generation failed: "
                f"{type(exc).__name__}: {exc}"
            )

            break

    return questions[:total]


def create_interview(
    db: Session,
    user_id: int,
    role: str,
    interview_type: str,
    difficulty: str,
    total: int,
):
    """
    Create an interview and attach selected questions.
    """

    # Safety limit
    total = max(
        1,
        min(total, 20),
    )

    questions = choose_questions(
        db=db,
        role=role,
        interview_type=interview_type,
        difficulty=difficulty,
        total=total,
    )

    if not questions:

        raise ValueError(
            "No interview questions are available. "
            "Please add questions or check Gemini configuration."
        )

    actual_total = len(questions)

    # ---------------------------------------------------------
    # Create interview
    # ---------------------------------------------------------
    interview = Interview(
        user_id=user_id,
        role=role,
        interview_type=interview_type,
        difficulty=difficulty,
        total_questions=actual_total,
        current_index=0,
        status="in_progress",
    )

    db.add(interview)
    db.flush()

    # ---------------------------------------------------------
    # Attach questions
    # ---------------------------------------------------------
    for index, question in enumerate(questions):

        interview_question = InterviewQuestion(
            interview_id=interview.id,
            question_id=question.id,
            position=index,
            selected_reason=(
                "Selected from the database question bank "
                "or generated by Gemini."
            ),
            difficulty_at_selection=question.difficulty,
        )

        db.add(interview_question)

    db.commit()
    db.refresh(interview)

    return interview


def current_question(
    db: Session,
    interview: Interview,
):
    """
    Get the current question for an interview.
    """

    interview_question = (
        db.query(InterviewQuestion)
        .filter(
            InterviewQuestion.interview_id == interview.id,
            InterviewQuestion.position == interview.current_index,
        )
        .first()
    )

    if not interview_question:
        return None, None

    question = db.get(
        Question,
        interview_question.question_id,
    )

    return interview_question, question


def complete_report(
    db: Session,
    interview: Interview,
):
    """
    Create the final performance report from
    all analyzed answers.
    """

    rows = (
        db.query(AnswerAnalysis)
        .join(
            Answer,
            Answer.id == AnswerAnalysis.answer_id,
        )
        .join(
            InterviewQuestion,
            InterviewQuestion.id == Answer.interview_question_id,
        )
        .filter(
            InterviewQuestion.interview_id == interview.id
        )
        .all()
    )

    def average(attribute: str) -> float:

        if not rows:
            return 0.0

        values = [
            float(getattr(row, attribute) or 0)
            for row in rows
        ]

        return round(
            sum(values) / len(values),
            2,
        )

    overall = average("overall")
    technical = average("technical")
    communication = average("communication")
    relevance = average("relevance")

    # Current baseline mapping.
    problem_solving = technical
    behavioral = communication

    strengths = " | ".join(
        [
            row.strengths
            for row in rows
            if row.strengths
        ][:5]
    )

    weaknesses = " | ".join(
        [
            row.weaknesses
            for row in rows
            if row.weaknesses
        ][:5]
    )

    report = PerformanceReport(
        interview_id=interview.id,
        overall=overall,
        technical=technical,
        communication=communication,
        relevance=relevance,
        problem_solving=problem_solving,
        behavioral=behavioral,
        strengths=strengths,
        weaknesses=weaknesses,
    )

    db.add(report)
    db.flush()

    # ---------------------------------------------------------
    # Skill gap + recommendation
    # ---------------------------------------------------------
    if overall < 70:

        skill_gap = SkillGap(
            report_id=report.id,
            skill="Interview fundamentals",
            priority="High",
            score=overall,
            evidence=(
                "Overall interview score was below 70."
            ),
        )

        db.add(skill_gap)

        recommendation = Recommendation(
            user_id=interview.user_id,
            report_id=report.id,
            skill="Interview fundamentals",
            recommendation=(
                "Review missed concepts and practice "
                "structured answers before the next interview."
            ),
            priority="High",
        )

        db.add(recommendation)

    else:

        recommendation = Recommendation(
            user_id=interview.user_id,
            report_id=report.id,
            skill="Advanced practice",
            recommendation=(
                "Increase difficulty and practice "
                "role-specific scenario questions."
            ),
            priority="Medium",
        )

        db.add(recommendation)

    db.commit()

    return report
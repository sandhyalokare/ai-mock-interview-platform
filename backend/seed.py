from app.core.database import SessionLocal, Base, engine
from app.core.security import hash_password
from app.core.config import settings
from app.models import *


# Create database tables
Base.metadata.create_all(bind=engine)

db = SessionLocal()


# ---------------------------------------------------------
# JOB ROLES
# ---------------------------------------------------------

roles = [
    "Data Analyst",
    "Software Developer",
    "Python Developer",
    "Java Developer",
    "Web Developer",
    "Full Stack Developer",
    "Data Scientist",
    "Machine Learning Engineer",
    "Business Analyst",
    "QA Engineer",
]


# ---------------------------------------------------------
# SKILLS
# ---------------------------------------------------------

skills = [
    "Python",
    "SQL",
    "Excel",
    "Power BI",
    "Machine Learning",
    "Java",
    "JavaScript",
    "React",
    "FastAPI",
    "Testing",
    "Communication",
    "Problem Solving",
    "Programming",
]


# ---------------------------------------------------------
# CREATE ROLES
# ---------------------------------------------------------

for name in roles:
    existing_role = db.query(JobRole).filter_by(name=name).first()

    if not existing_role:
        db.add(JobRole(name=name))


# ---------------------------------------------------------
# CREATE SKILLS
# ---------------------------------------------------------

for name in skills:
    existing_skill = db.query(Skill).filter_by(name=name).first()

    if not existing_skill:
        db.add(Skill(name=name))


db.commit()


# ---------------------------------------------------------
# SAMPLE QUESTIONS
# ---------------------------------------------------------

samples = [
    (
        "Data Analyst",
        "SQL",
        "Technical",
        "Intermediate",
        "Explain the difference between INNER JOIN and LEFT JOIN and give a practical example.",
        "join,left join,inner join",
    ),

    (
        "Data Analyst",
        "Python",
        "Technical",
        "Beginner",
        "How would you use Python for data analysis?",
        "python,data analysis,pandas",
    ),

    (
        "Data Analyst",
        "Power BI",
        "Technical",
        "Intermediate",
        "What is the purpose of a data model in Power BI?",
        "data model,relationships,power bi",
    ),

    (
        "Software Developer",
        "Programming",
        "Technical",
        "Intermediate",
        "Explain the difference between a process and a thread.",
        "process,thread,concurrency",
    ),

    (
        "Python Developer",
        "Python",
        "Technical",
        "Intermediate",
        "How does exception handling work in Python?",
        "try,except,finally,exception",
    ),

    (
        "Full Stack Developer",
        "React",
        "Technical",
        "Intermediate",
        "Explain React state and why changing state causes a component to render again.",
        "react,state,component,render",
    ),

    (
        "Machine Learning Engineer",
        "Machine Learning",
        "Technical",
        "Advanced",
        "Explain overfitting and describe two ways to reduce it.",
        "overfitting,regularization,cross validation",
    ),

    (
        "QA Engineer",
        "Testing",
        "Technical",
        "Beginner",
        "What is the difference between unit testing and integration testing?",
        "unit,integration,test",
    ),

    (
        "Business Analyst",
        "Communication",
        "Behavioral",
        "Intermediate",
        "Tell me about a time you resolved a disagreement with a stakeholder.",
        "situation,action,result,stakeholder",
    ),

    (
        "Software Developer",
        "Problem Solving",
        "Coding",
        "Advanced",
        "Describe how you would approach optimizing a slow database-backed API.",
        "profiling,indexing,caching,query",
    ),
]


# ---------------------------------------------------------
# CREATE QUESTIONS
# ---------------------------------------------------------

for role, skill, category, difficulty, text, concepts in samples:

    role_obj = (
        db.query(JobRole)
        .filter_by(name=role)
        .first()
    )

    skill_obj = (
        db.query(Skill)
        .filter_by(name=skill)
        .first()
    )

    # Safety check so missing role/skill does not crash seed.py
    if role_obj is None:
        print(f"Skipping question: role '{role}' not found.")
        continue

    if skill_obj is None:
        print(f"Skipping question: skill '{skill}' not found.")
        continue

    existing_question = (
        db.query(Question)
        .filter_by(text=text)
        .first()
    )

    if not existing_question:
        db.add(
            Question(
                text=text,
                role_id=role_obj.id,
                skill_id=skill_obj.id,
                category=category,
                difficulty=difficulty,
                expected_concepts=concepts,
                keywords=concepts,
                evaluation_criteria=(
                    "Accuracy, relevance, completeness and explanation"
                ),
            )
        )


db.commit()


# ---------------------------------------------------------
# CREATE ADMIN USER
# ---------------------------------------------------------

admin = (
    db.query(User)
    .filter_by(email=settings.ADMIN_EMAIL.lower())
    .first()
)

if not admin:
    admin = User(
        full_name="System Administrator",
        email=settings.ADMIN_EMAIL.lower(),
        password_hash=hash_password(settings.ADMIN_PASSWORD),
        role="admin",
        is_email_verified=True,
    )

    db.add(admin)
    db.commit()


# ---------------------------------------------------------
# FINISH
# ---------------------------------------------------------

print("Seed completed.")

db.close()
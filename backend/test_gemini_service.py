from app.services.gemini_service import gemini_service


print("Testing GeminiService...")

if not gemini_service.available:
    print("ERROR: GeminiService is not configured.")
    raise SystemExit(1)


try:
    question = gemini_service.generate_interview_question(
        role="Data Analyst",
        interview_type="Technical",
        difficulty="Intermediate",
        skill="SQL",
    )

    print()
    print("=" * 60)
    print("SUCCESS")
    print("=" * 60)
    print("Generated interview question:")
    print(question)
    print("=" * 60)

except Exception as exc:
    print()
    print("=" * 60)
    print("ERROR")
    print("=" * 60)
    print(type(exc).__name__)
    print(str(exc))
    print("=" * 60)
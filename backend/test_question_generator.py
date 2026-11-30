import asyncio

from app.services.question_generator import QuestionGenerator


async def main():
    print("=" * 60)
    print("Testing QuestionGenerator")
    print("=" * 60)

    generator = QuestionGenerator()

    questions = await generator.generate_questions(
        job_role="Python Developer",
        interview_type="Technical",
        difficulty="Intermediate",
        number_of_questions=2,
    )

    if not questions:
        print("\nERROR: No questions were generated.")
        return

    print(f"\nGenerated {len(questions)} question(s).\n")

    for index, question in enumerate(questions, start=1):
        print(f"Question {index}")
        print("-" * 40)
        print(f"Question: {question.get('question')}")
        print(f"Type: {question.get('question_type')}")
        print(f"Difficulty: {question.get('difficulty')}")
        print(f"Skill: {question.get('skill')}")
        print(
            f"Expected Concepts: "
            f"{question.get('expected_concepts')}"
        )
        print()

    print("=" * 60)
    print("QuestionGenerator test completed successfully.")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())
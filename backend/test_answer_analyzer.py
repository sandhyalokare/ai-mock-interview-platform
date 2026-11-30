import asyncio

from app.services.answer_analyzer import AnswerAnalyzer


async def main():
    analyzer = AnswerAnalyzer()

    question = "What is the difference between a list and a tuple in Python?"

    answer = (
        "A list is mutable, so we can change its elements after creation. "
        "A tuple is immutable, so its elements cannot be changed after creation. "
        "Lists use square brackets and tuples use parentheses."
    )

    expected_concepts = [
        "Mutability",
        "Immutability",
        "List syntax",
        "Tuple syntax",
    ]

    result = analyzer.analyze_answer(
        question=question,
        answer=answer,
        expected_concepts=expected_concepts,
        job_role="Python Developer",
        difficulty="Intermediate",
    )

    print("\n=== Answer Analysis Test ===")
    print(f"Technical Score: {result['technical_score']}")
    print(f"Relevance Score: {result['relevance_score']}")
    print(f"Completeness Score: {result['completeness_score']}")
    print(f"Communication Score: {result['communication_score']}")
    print(f"Concept Coverage: {result['concept_coverage_score']}")
    print(f"Overall Score: {result['overall_score']}")

    print("\nStrengths:")
    for item in result["strengths"]:
        print(f"- {item}")

    print("\nWeaknesses:")
    for item in result["weaknesses"]:
        print(f"- {item}")

    print("\nMissing Concepts:")
    for item in result["missing_concepts"]:
        print(f"- {item}")

    print("\nFeedback:")
    print(result["feedback"])

    print("\nRecommendations:")
    for item in result["recommendations"]:
        print(f"- {item}")

    print("\nAnswerAnalyzer is working successfully.")


if __name__ == "__main__":
    asyncio.run(main())
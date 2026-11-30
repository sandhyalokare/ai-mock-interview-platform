import json
from typing import Any, Dict, List, Optional

from app.services.gemini_service import gemini_service


class InterviewQuestionGenerator:
    """
    Generates structured interview questions using Gemini.

    This class contains interview-question generation logic.
    Gemini communication itself is handled by GeminiService.
    """

    def __init__(self):
        self.ai_service = gemini_service

    def generate_questions(
        self,
        role: str,
        interview_type: str,
        difficulty: str,
        skills: Optional[List[str]] = None,
        experience: Optional[str] = None,
        candidate_context: Optional[str] = None,
        number_of_questions: int = 5,
        previous_questions: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """
        Generate structured interview questions.

        Returns a list of dictionaries containing:
        - question
        - type
        - difficulty
        - skill
        - expected_concepts
        """

        if not role.strip():
            raise ValueError("Role cannot be empty.")

        if not interview_type.strip():
            raise ValueError("Interview type cannot be empty.")

        if not difficulty.strip():
            raise ValueError("Difficulty cannot be empty.")

        if number_of_questions < 1 or number_of_questions > 20:
            raise ValueError(
                "number_of_questions must be between 1 and 20."
            )

        skills = skills or []
        previous_questions = previous_questions or []

        skills_text = ", ".join(skills) if skills else "Not specified"

        previous_questions_text = (
            "\n".join(
                f"- {question}"
                for question in previous_questions
            )
            if previous_questions
            else "None"
        )

        experience_text = experience or "Not specified"
        candidate_context_text = (
            candidate_context.strip()
            if candidate_context
            else "No additional candidate context provided."
        )

        prompt = f"""
You are an expert technical interviewer for a professional AI mock interview platform.

Generate exactly {number_of_questions} interview questions.

INTERVIEW CONFIGURATION
-----------------------
Job Role: {role}
Interview Type: {interview_type}
Difficulty: {difficulty}
Skills: {skills_text}
Candidate Experience: {experience_text}

Candidate Context:
{candidate_context_text}

Previously Asked Questions:
{previous_questions_text}

QUESTION GENERATION RULES
-------------------------
1. Generate exactly {number_of_questions} questions.
2. Questions must be relevant to the specified job role.
3. Questions must match the requested interview type.
4. Questions must match the requested difficulty.
5. Use the listed skills when they are provided.
6. Do not repeat or closely rephrase previous questions.
7. Questions should test practical understanding rather than simple memorization.
8. Avoid questions unrelated to the selected role.
9. For behavioral questions, focus on realistic workplace situations.
10. For technical questions, test technical concepts and practical application.
11. For coding questions, identify the programming/data/algorithm concept being tested.
12. Keep each question clear and suitable for an actual interview.
13. Do not provide answers.
14. Do not add markdown outside the JSON.
15. Return ONLY valid JSON.

OUTPUT FORMAT
-------------
Return a JSON object with this exact structure:

{{
  "questions": [
    {{
      "question": "Interview question here",
      "type": "Technical",
      "difficulty": "Intermediate",
      "skill": "SQL",
      "expected_concepts": [
        "Concept 1",
        "Concept 2"
      ]
    }}
  ]
}}

The "type" field must be one of:
- Technical
- HR
- Behavioral
- Coding
- Mixed

The "difficulty" field must be one of:
- Beginner
- Intermediate
- Advanced
- Expert

Return exactly {number_of_questions} objects inside the "questions" array.
"""

        response_text = self.ai_service.generate_text(prompt)

        return self._parse_response(response_text)

    def _parse_response(
        self,
        response_text: str,
    ) -> List[Dict[str, Any]]:
        """
        Parse and validate Gemini's JSON response.
        """

        cleaned_response = response_text.strip()

        # Handle accidental markdown code fences.
        if cleaned_response.startswith("```json"):
            cleaned_response = cleaned_response[7:]

        elif cleaned_response.startswith("```"):
            cleaned_response = cleaned_response[3:]

        if cleaned_response.endswith("```"):
            cleaned_response = cleaned_response[:-3]

        cleaned_response = cleaned_response.strip()

        try:
            data = json.loads(cleaned_response)

        except json.JSONDecodeError as exc:
            raise ValueError(
                f"Gemini returned invalid JSON: {exc}"
            ) from exc

        if not isinstance(data, dict):
            raise ValueError(
                "Gemini response must be a JSON object."
            )

        questions = data.get("questions")

        if not isinstance(questions, list):
            raise ValueError(
                "Gemini response must contain a 'questions' array."
            )

        validated_questions = []

        for index, question_data in enumerate(questions, start=1):
            if not isinstance(question_data, dict):
                raise ValueError(
                    f"Question {index} must be a JSON object."
                )

            question = question_data.get("question")
            question_type = question_data.get("type")
            difficulty = question_data.get("difficulty")
            skill = question_data.get("skill")
            expected_concepts = question_data.get(
                "expected_concepts"
            )

            if not isinstance(question, str) or not question.strip():
                raise ValueError(
                    f"Question {index} has an invalid question."
                )

            if question_type not in {
                "Technical",
                "HR",
                "Behavioral",
                "Coding",
                "Mixed",
            }:
                raise ValueError(
                    f"Question {index} has an invalid type: "
                    f"{question_type}"
                )

            if difficulty not in {
                "Beginner",
                "Intermediate",
                "Advanced",
                "Expert",
            }:
                raise ValueError(
                    f"Question {index} has an invalid difficulty: "
                    f"{difficulty}"
                )

            if not isinstance(skill, str) or not skill.strip():
                raise ValueError(
                    f"Question {index} has an invalid skill."
                )

            if not isinstance(expected_concepts, list):
                raise ValueError(
                    f"Question {index} must contain "
                    f"an expected_concepts array."
                )

            cleaned_concepts = [
                concept.strip()
                for concept in expected_concepts
                if isinstance(concept, str) and concept.strip()
            ]

            validated_questions.append(
                {
                    "question": question.strip(),
                    "type": question_type,
                    "difficulty": difficulty,
                    "skill": skill.strip(),
                    "expected_concepts": cleaned_concepts,
                }
            )

        if not validated_questions:
            raise ValueError(
                "Gemini returned no valid interview questions."
            )

        return validated_questions


# Reusable generator instance
question_generator = InterviewQuestionGenerator()
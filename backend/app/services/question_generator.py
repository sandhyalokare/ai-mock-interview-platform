import json
import re
from typing import Any

from app.services.gemini_service import GeminiService


class QuestionGenerator:
    """
    Generates structured interview questions using GeminiService.
    """

    def __init__(self):
        self.gemini_service = GeminiService()

    async def generate_questions(
        self,
        job_role: str,
        interview_type: str,
        difficulty: str,
        number_of_questions: int = 1,
    ) -> list[dict[str, Any]]:
        prompt = f"""
Generate exactly {number_of_questions} interview question(s).

Job Role: {job_role}
Interview Type: {interview_type}
Difficulty: {difficulty}

Requirements:
- Questions must be relevant to the selected job role.
- Match the requested interview type.
- Match the requested difficulty.
- Avoid duplicate questions.
- Include the main skill being tested.
- Include important expected concepts.
- Questions should be practical and suitable for a real mock interview.

Return ONLY valid JSON.
Do not use Markdown code fences.

Use exactly this JSON structure:

[
  {{
    "question": "Interview question here",
    "main_skill": "Skill being tested",
    "expected_concepts": [
      "Concept 1",
      "Concept 2"
    ]
  }}
]
"""

        # generate_text() is synchronous in the existing GeminiService.
        result = self.gemini_service.generate_text(prompt)

        return self._normalize_questions(
            result=result,
            job_role=job_role,
            interview_type=interview_type,
            difficulty=difficulty,
        )

    def _normalize_questions(
        self,
        result: Any,
        job_role: str,
        interview_type: str,
        difficulty: str,
    ) -> list[dict[str, Any]]:
        """
        Convert Gemini output into the application's standard
        question structure.
        """

        # --------------------------------------------------------
        # Already parsed list
        # --------------------------------------------------------
        if isinstance(result, list):
            questions = result

        # --------------------------------------------------------
        # Already parsed dictionary
        # --------------------------------------------------------
        elif isinstance(result, dict):
            if isinstance(result.get("questions"), list):
                questions = result["questions"]
            else:
                questions = [result]

        # --------------------------------------------------------
        # Gemini normally returns text
        # --------------------------------------------------------
        elif isinstance(result, str):
            questions = self._parse_text_response(result)

        else:
            questions = []

        # --------------------------------------------------------
        # Normalize every question
        # --------------------------------------------------------
        normalized: list[dict[str, Any]] = []

        for item in questions:
            if not isinstance(item, dict):
                continue

            question_text = str(
                item.get("question", "")
            ).strip()

            if not question_text:
                continue

            main_skill = (
                item.get("main_skill")
                or item.get("skill")
                or job_role
            )

            expected_concepts = item.get(
                "expected_concepts",
                [],
            )

            if not isinstance(expected_concepts, list):
                expected_concepts = []

            expected_concepts = [
                str(concept).strip()
                for concept in expected_concepts
                if str(concept).strip()
            ]

            normalized.append(
                {
                    "question": question_text,
                    "question_type": item.get(
                        "question_type",
                        interview_type,
                    ),
                    "difficulty": item.get(
                        "difficulty",
                        difficulty,
                    ),
                    "skill": str(main_skill),
                    "expected_concepts": expected_concepts,
                }
            )

        return normalized

    def _parse_text_response(
        self,
        result: str,
    ) -> list[dict[str, Any]]:
        """
        Parse JSON returned by Gemini.

        Handles:
        1. Normal JSON
        2. Markdown ```json ... ``` responses
        3. JSON embedded inside surrounding text
        """

        text = result.strip()

        if not text:
            return []

        # --------------------------------------------------------
        # First attempt: direct JSON parsing
        # --------------------------------------------------------
        try:
            parsed = json.loads(text)

            if isinstance(parsed, list):
                return parsed

            if isinstance(parsed, dict):
                if isinstance(parsed.get("questions"), list):
                    return parsed["questions"]

                return [parsed]

        except json.JSONDecodeError:
            pass

        # --------------------------------------------------------
        # Remove Markdown code fences
        # --------------------------------------------------------
        cleaned = re.sub(
            r"^```(?:json)?\s*",
            "",
            text,
            flags=re.IGNORECASE,
        )

        cleaned = re.sub(
            r"\s*```$",
            "",
            cleaned,
        ).strip()

        # --------------------------------------------------------
        # Second attempt after removing code fences
        # --------------------------------------------------------
        try:
            parsed = json.loads(cleaned)

            if isinstance(parsed, list):
                return parsed

            if isinstance(parsed, dict):
                if isinstance(parsed.get("questions"), list):
                    return parsed["questions"]

                return [parsed]

        except json.JSONDecodeError:
            pass

        # --------------------------------------------------------
        # Find JSON array inside surrounding text
        # --------------------------------------------------------
        start = cleaned.find("[")
        end = cleaned.rfind("]")

        if start != -1 and end != -1 and end > start:
            json_part = cleaned[start : end + 1]

            try:
                parsed = json.loads(json_part)

                if isinstance(parsed, list):
                    return parsed

            except json.JSONDecodeError:
                pass

        # --------------------------------------------------------
        # Nothing could be parsed
        # --------------------------------------------------------
        return []
import json
import re
from typing import Any

from app.services.gemini_service import GeminiService


class AnswerAnalyzer:
    """
    Analyzes a candidate's interview answer using Gemini.
    """

    def __init__(self):
        self.gemini_service = GeminiService()

    def analyze_answer(
        self,
        question: str,
        answer: str,
        expected_concepts: list[str] | None = None,
        job_role: str = "",
        difficulty: str = "Intermediate",
    ) -> dict[str, Any]:

        concepts = expected_concepts or []

        prompt = f"""
Analyze the following candidate answer to an interview question.

Job Role: {job_role}
Difficulty: {difficulty}

Interview Question:
{question}

Candidate Answer:
{answer}

Expected Concepts:
{json.dumps(concepts)}

Evaluate the answer using these dimensions:

1. Technical correctness
2. Relevance
3. Completeness
4. Communication clarity
5. Coverage of expected concepts

Return ONLY valid JSON.
Do not use Markdown code fences.

Use exactly this structure:

{{
  "technical_score": 0,
  "relevance_score": 0,
  "completeness_score": 0,
  "communication_score": 0,
  "concept_coverage_score": 0,
  "overall_score": 0,
  "strengths": [],
  "weaknesses": [],
  "missing_concepts": [],
  "feedback": "",
  "recommendations": []
}}

All scores must be numbers from 0 to 100.
"""

        result = self.gemini_service.generate_text(prompt)

        return self._parse_result(
            result=result,
            expected_concepts=concepts,
        )

    def _parse_result(
        self,
        result: Any,
        expected_concepts: list[str],
    ) -> dict[str, Any]:

        if isinstance(result, dict):
            data = result

        elif isinstance(result, str):
            data = self._parse_json(result)

        else:
            data = {}

        return {
            "technical_score": self._score(
                data.get("technical_score", 0)
            ),
            "relevance_score": self._score(
                data.get("relevance_score", 0)
            ),
            "completeness_score": self._score(
                data.get("completeness_score", 0)
            ),
            "communication_score": self._score(
                data.get("communication_score", 0)
            ),
            "concept_coverage_score": self._score(
                data.get("concept_coverage_score", 0)
            ),
            "overall_score": self._score(
                data.get("overall_score", 0)
            ),
            "strengths": self._string_list(
                data.get("strengths", [])
            ),
            "weaknesses": self._string_list(
                data.get("weaknesses", [])
            ),
            "missing_concepts": self._string_list(
                data.get("missing_concepts", [])
            ),
            "feedback": str(
                data.get("feedback", "")
            ).strip(),
            "recommendations": self._string_list(
                data.get("recommendations", [])
            ),
        }

    def _parse_json(self, text: str) -> dict[str, Any]:
        text = text.strip()

        try:
            parsed = json.loads(text)

            if isinstance(parsed, dict):
                return parsed

        except json.JSONDecodeError:
            pass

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

        try:
            parsed = json.loads(cleaned)

            if isinstance(parsed, dict):
                return parsed

        except json.JSONDecodeError:
            pass

        start = cleaned.find("{")
        end = cleaned.rfind("}")

        if start != -1 and end != -1:
            try:
                parsed = json.loads(
                    cleaned[start:end + 1]
                )

                if isinstance(parsed, dict):
                    return parsed

            except json.JSONDecodeError:
                pass

        return {}

    @staticmethod
    def _score(value: Any) -> float:
        try:
            score = float(value)
        except (TypeError, ValueError):
            return 0.0

        return max(0.0, min(100.0, score))

    @staticmethod
    def _string_list(value: Any) -> list[str]:
        if not isinstance(value, list):
            return []

        return [
            str(item).strip()
            for item in value
            if str(item).strip()
        ]

from __future__ import annotations

import json
import os
from typing import Any

from dotenv import load_dotenv
from google import genai


load_dotenv()


class GeminiService:
    """
    Central Gemini AI service for the application.

    Responsibilities:
    - Connect to Gemini using the backend API key.
    - Generate candidate-context-aware interview questions.
    - Generate contextual interview follow-up questions.
    - Analyze candidate answers.
    - Keep the API key on the backend.

    AI scores are estimates, not scientifically validated assessments.
    """

    MODEL = "gemini-3.5-flash-lite"

    def __init__(self) -> None:
        self.api_key = os.getenv("GEMINI_API_KEY")

        if not self.api_key:
            self.client = None
            return

        self.client = genai.Client(api_key=self.api_key)

    @property
    def available(self) -> bool:
        """Return True when Gemini is configured."""
        return self.client is not None

    def generate_text(self, prompt: str) -> str:
        """
        Generate text using Gemini.

        Raises:
            RuntimeError: If Gemini is not configured or returns no text.
            ValueError: If the prompt is empty.
        """
        if not self.client:
            raise RuntimeError("Gemini API is not configured.")

        if not prompt.strip():
            raise ValueError("Gemini prompt cannot be empty.")

        response = self.client.models.generate_content(
            model=self.MODEL,
            contents=prompt,
        )

        text = getattr(response, "text", None)

        if not text:
            raise RuntimeError("Gemini returned an empty response.")

        return text.strip()

    def generate_interview_question(
        self,
        role: str,
        interview_type: str,
        difficulty: str,
        skill: str | None = None,
        candidate_context: str | None = None,
    ) -> str:
        """
        Generate one interview question.

        candidate_context is optional to preserve compatibility with
        existing callers. It can contain information extracted from
        the candidate's saved profile and latest resume.
        """
        skill_text = skill or "relevant skills for the candidate's role"

        context = (candidate_context or "").strip()
        if context:
            # Keep the prompt manageable when a resume is lengthy.
            context = context[:12000]
        else:
            context = (
                "No candidate profile or resume context was supplied. "
                "Use the role and focus skill without inventing candidate details."
            )

        prompt = f"""
You are a professional job interviewer conducting a realistic mock interview.

Generate ONE interview question for the candidate described below.

Target job role:
{role}

Interview type:
{interview_type}

Difficulty:
{difficulty}

Focus skill:
{skill_text}

Candidate profile and resume context:
<context>
{context}
</context>

Question-writing requirements:
- Ask exactly one clear interview question.
- Use the candidate's actual skills, projects, experience, education,
  or resume details when relevant.
- Prefer questions about specific listed projects, technologies,
  responsibilities, and demonstrated skills.
- Do not claim the candidate has experience or skills that are not
  supported by the supplied context.
- If the context includes a project, ask a realistic question about
  its design, implementation, decisions, challenges, or results.
- Match the requested role, interview type, and difficulty.
- Avoid repeating the entire resume in the question.
- Do not include an answer, hints, explanations, a heading, or numbering.
- Do not make psychological or personality diagnoses.
- Return only the interview question.
"""

        return self.generate_text(prompt)

    def generate_follow_up_question(
        self,
        role: str,
        interview_type: str,
        difficulty: str,
        question: str,
        candidate_answer: str,
    ) -> str:
        """
        Generate a contextual follow-up based on the candidate's answer.
        """
        prompt = f"""
You are conducting a professional job interview.

Job role:
{role}

Interview type:
{interview_type}

Current difficulty:
{difficulty}

Previous question:
{question}

Candidate's answer:
{candidate_answer}

Generate ONE natural follow-up question.

Requirements:
- The follow-up must directly relate to the candidate's answer.
- Explore a specific statement, technical decision, example, or
  missing detail from that answer.
- If the answer mentions a project or technology, ask a relevant
  deeper question about it.
- Do not assume that an unmentioned experience or skill exists.
- Ask exactly one question.
- Do not provide the answer or criticize the candidate.
- Do not make psychological or personality judgments.
- Keep the question professional and appropriate to the role.
- Return only the question.
"""

        return self.generate_text(prompt)

    def analyze_answer(
        self,
        question: str,
        candidate_answer: str,
        expected_concepts: str = "",
    ) -> dict[str, Any]:
        """
        Analyze an interview answer using Gemini.

        Numeric scores are estimates constrained to the 0-100 range.
        """
        prompt = f"""
You are an interview answer evaluator.

Question:
{question}

Candidate answer:
{candidate_answer}

Expected concepts:
{expected_concepts or "Not provided"}

Evaluate the answer using these dimensions:

1. Technical correctness
2. Relevance
3. Completeness
4. Communication clarity

Return ONLY valid JSON in exactly this structure:

{{
  "technical": 0,
  "relevance": 0,
  "completeness": 0,
  "communication": 0,
  "overall": 0,
  "feedback": "",
  "strengths": [],
  "weaknesses": []
}}

Rules:
- Scores must be numbers from 0 to 100.
- Do not invent facts about the candidate.
- Do not make psychological or personality conclusions.
- Evaluate only the supplied question and answer.
- strengths must be an array of short strings.
- weaknesses must be an array of short strings.
- feedback must be concise and actionable.
- Return JSON only.
"""

        result = self.generate_text(prompt)
        return self._parse_analysis(result)

    @staticmethod
    def _parse_analysis(text: str) -> dict[str, Any]:
        """Parse Gemini's JSON response safely."""
        cleaned = text.strip()

        if cleaned.startswith("```"):
            cleaned = cleaned.replace("```json", "", 1)
            cleaned = cleaned.replace("```", "").strip()

        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError:
            return {
                "technical": 0,
                "relevance": 0,
                "completeness": 0,
                "communication": 0,
                "overall": 0,
                "feedback": text,
                "strengths": [],
                "weaknesses": [
                    "AI response could not be parsed into structured scoring."
                ],
                "method": "gemini_unparsed",
            }

        def score(name: str) -> float:
            try:
                value = float(data.get(name, 0))
            except (TypeError, ValueError):
                value = 0.0

            return max(0.0, min(100.0, value))

        strengths = data.get("strengths", [])
        weaknesses = data.get("weaknesses", [])

        return {
            "technical": score("technical"),
            "relevance": score("relevance"),
            "completeness": score("completeness"),
            "communication": score("communication"),
            "overall": score("overall"),
            "feedback": str(data.get("feedback", "")),
            "strengths": (
                [str(item) for item in strengths]
                if isinstance(strengths, list)
                else []
            ),
            "weaknesses": (
                [str(item) for item in weaknesses]
                if isinstance(weaknesses, list)
                else []
            ),
            "method": "gemini",
        }


gemini_service = GeminiService()

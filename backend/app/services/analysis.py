import re
from statistics import mean
from app.core.config import settings

_model = None
_model_failed = False

def _embedding_similarity(answer: str, expected: str):
    global _model, _model_failed
    if _model_failed:
        return None
    try:
        if _model is None:
            from sentence_transformers import SentenceTransformer
            _model = SentenceTransformer(settings.SEMANTIC_MODEL)
        vectors = _model.encode([answer, expected], normalize_embeddings=True)
        return float(vectors[0] @ vectors[1] * 100)
    except Exception:
        _model_failed = True
        return None

def analyze(answer: str, question):
    expected = question.expected_concepts or question.keywords or ""
    concepts = [x.strip().lower() for x in re.split(r"[,;\n]+", expected) if x.strip()]
    low = answer.lower()
    coverage = sum(1 for c in concepts if c in low) / max(1, len(concepts))
    length_score = min(len(answer.split()) / 90, 1.0)
    semantic = _embedding_similarity(answer, expected)
    if semantic is None:
        semantic = min(100, 45 + coverage * 50)
        method = "baseline"
    else:
        method = "pretrained_sentence_transformer"
    relevance = min(100, 50 + coverage * 50)
    completeness = min(100, 35 + coverage * 45 + length_score * 20)
    communication = min(100, 45 + min(len(answer.split()), 180) / 180 * 45 + (10 if "." in answer else 0))
    technical = min(100, coverage * 80 + semantic * 0.2)
    overall = round(mean([technical, relevance, completeness, communication, semantic]), 2)
    strengths, weaknesses = [], []
    if technical >= 70: strengths.append("Core concepts were addressed.")
    else: weaknesses.append("More technical concepts should be covered.")
    if relevance >= 75: strengths.append("The answer stayed relevant to the question.")
    else: weaknesses.append("Keep the response closer to the question.")
    if completeness >= 75: strengths.append("The answer provided reasonable detail.")
    else: weaknesses.append("Add examples, reasoning, or a concrete result.")
    feedback = " ".join(strengths + weaknesses)
    return {
        "technical": round(technical,2), "relevance": round(relevance,2),
        "completeness": round(completeness,2), "communication": round(communication,2),
        "semantic_similarity": round(semantic,2), "confidence_fluency": round(communication,2),
        "overall": overall, "method": method, "feedback": feedback,
        "strengths": " | ".join(strengths), "weaknesses": " | ".join(weaknesses)
    }

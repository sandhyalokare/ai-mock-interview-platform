from pathlib import Path
from pypdf import PdfReader
from docx import Document

def extract_text(path: str, content_type: str) -> str:
    if content_type == "application/pdf":
        reader = PdfReader(path)
        return "\n".join(page.extract_text() or "" for page in reader.pages)
    if content_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        doc = Document(path)
        return "\n".join(p.text for p in doc.paragraphs)
    raise ValueError("Unsupported file type")

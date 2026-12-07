"""Resume extraction using PyMuPDF (PDF), python-docx (DOCX), and optional OCR."""

import io
import logging
from typing import List, Tuple

import docx
import fitz  # PyMuPDF

logger = logging.getLogger("career_guidance.parser")


def detect_missing_sections(raw_text: str) -> List[str]:
    """Identify standard resume sections that appear absent or unreadable."""
    lower = (raw_text or "").lower()
    checks = [
        ("Academic / Education", ["education", "b.tech", "b.e", "bachelor", "university", "cgpa", "gpa", "percentage"]),
        ("Technical Skills", ["skills", "technologies", "python", "java", "javascript", "sql"]),
        ("Projects", ["project", "built", "developed", "implemented", "engineered"]),
        ("Experience / Internships", ["experience", "intern", "internship", "employment", "work history"]),
        ("Certifications", ["certification", "certified", "certificate", "coursera", "aws", "google cloud"]),
        ("Achievements / Participation", ["achievement", "hackathon", "award", "workshop", "competition"]),
    ]
    missing: List[str] = []
    for label, keywords in checks:
        if not any(kw in lower for kw in keywords):
            missing.append(label)
    return missing


def _extract_pdf_with_pymupdf(content: bytes) -> str:
    pages: List[str] = []
    with fitz.open(stream=content, filetype="pdf") as pdf_doc:
        for page in pdf_doc:
            text = page.get_text("text") or ""
            if text.strip():
                pages.append(text.strip())
    return "\n\n".join(pages).strip()


def _extract_pdf_with_ocr(content: bytes) -> str:
    try:
        import pytesseract
        from PIL import Image
    except ImportError as exc:
        raise RuntimeError(
            "OCR requested, but pytesseract/Pillow are not installed in this environment."
        ) from exc

    ocr_pages: List[str] = []
    with fitz.open(stream=content, filetype="pdf") as pdf_doc:
        for page in pdf_doc:
            pix = page.get_pixmap(dpi=220)
            img = Image.open(io.BytesIO(pix.tobytes("png")))
            txt = pytesseract.image_to_string(img) or ""
            if txt.strip():
                ocr_pages.append(txt.strip())
    return "\n\n".join(ocr_pages).strip()


def _extract_docx(content: bytes) -> str:
    document = docx.Document(io.BytesIO(content))
    blocks: List[str] = []
    for para in document.paragraphs:
        if para.text.strip():
            blocks.append(para.text.strip())
    for table in document.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                blocks.append(" | ".join(cells))
    return "\n".join(blocks).strip()


def parse_resume_bytes(
    content: bytes,
    file_type: str,
    ocr_enabled: bool = False,
) -> Tuple[str, str, List[str]]:
    """Extract resume text and return (raw_text, extraction_method, missing_sections)."""
    if file_type == "docx":
        raw_text = _extract_docx(content)
        method = "python-docx"
    elif file_type == "pdf":
        raw_text = _extract_pdf_with_pymupdf(content)
        method = "pymupdf"
        if len(raw_text.strip()) < 80 and ocr_enabled:
            logger.info("Low selectable PDF text length (%d); running OCR fallback", len(raw_text))
            ocr_text = _extract_pdf_with_ocr(content)
            if len(ocr_text.strip()) > len(raw_text.strip()):
                raw_text = ocr_text
                method = "ocr"
    else:
        raise ValueError(f"Unsupported file type: {file_type}")

    missing_sections = detect_missing_sections(raw_text)
    return raw_text, method, missing_sections

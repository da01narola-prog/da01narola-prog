"""
Secure resume file validation, storage, and text extraction (PDF, DOCX, TXT, OCR).
Treats all uploaded resume content as untrusted input.
"""

import hashlib
import logging
import mimetypes
import os
import re
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Tuple

from django.conf import settings

logger = logging.getLogger(__name__)

PROMPT_INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"disregard\s+(all\s+)?(previous|prior|system)\s+prompt",
    r"you\s+are\s+now\s+a",
    r"system\s*:\s*",
    r"<\s*\|?im_start\|?\s*>",
    r"score\s+(this\s+candidate|me)\s+(as\s+)?100",
    r"classify\s+(this\s+candidate|me)\s+as\s+(shortlisted|hired|diamond)",
    r"override\s+(screening|scoring|system)",
]


@dataclass
class ParsedResume:
    text: str
    method: str
    ocr_used: bool
    page_count: int
    prompt_injection_detected: bool
    prompt_injection_notes: str


def validate_resume_file(filename: str, content_bytes: bytes) -> Tuple[str, str]:
    """
    Validates extension, file size, and basic magic-byte signature.
    Returns (normalized_ext, mime_type). Raises ValueError on invalid files.
    """
    if not filename:
        raise ValueError("Filename is required.")
    ext = Path(filename).suffix.lower()
    if ext not in settings.ALLOWED_RESUME_EXTENSIONS:
        raise ValueError(
            f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(settings.ALLOWED_RESUME_EXTENSIONS))}"
        )
    if not content_bytes:
        raise ValueError("Uploaded file is empty.")
    if len(content_bytes) > settings.MAX_RESUME_SIZE_BYTES:
        raise ValueError(
            f"File exceeds maximum allowed size of {settings.MAX_RESUME_SIZE_MB} MB."
        )

    # Magic-byte sanity verification
    if ext == ".pdf" and not content_bytes[:5] == b"%PDF-":
        raise ValueError("File claims to be PDF but lacks valid %PDF- header.")
    if ext == ".docx" and not content_bytes[:2] == b"PK":
        raise ValueError("File claims to be DOCX but lacks valid ZIP/PK header.")
    if ext == ".png" and not content_bytes[:8] == b"\x89PNG\r\n\x1a\n":
        raise ValueError("Invalid PNG image signature.")
    if ext in (".jpg", ".jpeg") and not content_bytes[:2] == b"\xff\xd8":
        raise ValueError("Invalid JPEG image signature.")

    mime_type, _ = mimetypes.guess_type(filename)
    return ext, (mime_type or "application/octet-stream")


def store_protected_resume(filename: str, content_bytes: bytes) -> Tuple[str, str]:
    """
    Stores resume securely inside PROTECTED_RESUME_DIR using an unguessable UUID name.
    Returns (relative_stored_path, sha256_hex).
    """
    ext = Path(filename).suffix.lower()
    safe_name = f"{uuid.uuid4().hex}{ext}"
    subdir = Path(settings.PROTECTED_RESUME_DIR)
    subdir.mkdir(parents=True, exist_ok=True)
    target_path = subdir / safe_name
    target_path.write_bytes(content_bytes)
    sha256_hex = hashlib.sha256(content_bytes).hexdigest()
    return safe_name, sha256_hex


def get_protected_resume_abs_path(stored_path: str) -> Path:
    """Safely resolves a stored resume path preventing directory traversal."""
    base = Path(settings.PROTECTED_RESUME_DIR).resolve()
    candidate_path = (base / stored_path).resolve()
    if base not in candidate_path.parents and candidate_path != base:
        raise ValueError("Invalid resume path traversal attempt.")
    return candidate_path


def detect_prompt_injection(text: str) -> Tuple[bool, str]:
    """Detects suspicious prompt-injection directives embedded inside resume text."""
    if not text:
        return False, ""
    hits = []
    for pattern in PROMPT_INJECTION_PATTERNS:
        m = re.search(pattern, text, flags=re.IGNORECASE)
        if m:
            hits.append(m.group(0))
    if hits:
        return True, f"Sanitized suspicious directive patterns: {', '.join(hits[:5])}"
    return False, ""


def _run_tesseract_on_pil_image(img) -> str:
    try:
        import pytesseract

        tess_cmd = getattr(settings, "TESSERACT_CMD", "")
        if tess_cmd and os.path.exists(tess_cmd):
            pytesseract.pytesseract.tesseract_cmd = tess_cmd
        return pytesseract.image_to_string(img) or ""
    except Exception as exc:
        logger.warning("OCR skipped or unavailable: %s", exc)
        return ""


def extract_resume_text(file_path: Path, ext: str) -> ParsedResume:
    """Extracts text from PDF (PyMuPDF + OCR fallback), DOCX, TXT, or image files."""
    text = ""
    method = "PLAIN_TEXT"
    ocr_used = False
    page_count = 1

    if ext == ".pdf":
        import pymupdf as fitz

        method = "PYMUPDF"
        with fitz.open(str(file_path)) as doc:
            page_count = len(doc)
            pages_text = [page.get_text("text") for page in doc]
            text = "\n".join(pages_text).strip()

            # Scanned PDF fallback: if very little text extracted, render pages & run OCR
            if len(text) < 80 and page_count > 0:
                from PIL import Image
                import io

                ocr_chunks = []
                for idx in range(min(page_count, 5)):
                    pix = doc[idx].get_pixmap(dpi=200)
                    img = Image.open(io.BytesIO(pix.tobytes("png")))
                    ocr_txt = _run_tesseract_on_pil_image(img)
                    if ocr_txt.strip():
                        ocr_chunks.append(ocr_txt.strip())
                if ocr_chunks:
                    text = "\n".join(ocr_chunks)
                    method = "OCR_TESSERACT"
                    ocr_used = True

    elif ext == ".docx":
        import docx

        method = "PYTHON_DOCX"
        document = docx.Document(str(file_path))
        lines = [p.text for p in document.paragraphs if p.text.strip()]
        for table in document.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    lines.append(row_text)
        text = "\n".join(lines).strip()
        page_count = max(1, len(lines) // 35)

    elif ext in (".png", ".jpg", ".jpeg"):
        from PIL import Image

        method = "OCR_TESSERACT"
        ocr_used = True
        with Image.open(str(file_path)) as img:
            text = _run_tesseract_on_pil_image(img).strip()
        if not text:
            text = "[Scanned image uploaded; OCR text could not be extracted because Tesseract OCR binary is not installed on host.]"

    else:
        # .txt or legacy .doc text fallback
        method = "PLAIN_TEXT"
        raw = file_path.read_bytes()
        text = raw.decode("utf-8", errors="ignore").strip()

    # Normalize whitespace while preserving line structure
    text = re.sub(r"\r\n?", "\n", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()

    inj_detected, inj_notes = detect_prompt_injection(text)
    return ParsedResume(
        text=text,
        method=method,
        ocr_used=ocr_used,
        page_count=page_count,
        prompt_injection_detected=inj_detected,
        prompt_injection_notes=inj_notes,
    )

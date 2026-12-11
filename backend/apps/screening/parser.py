"""
Secure resume file validation, storage, and text extraction (PDF, DOCX, TXT, OCR).
Treats all uploaded resume content as untrusted input.
"""

import hashlib
import html
import io
import logging
import mimetypes
import os
import re
import shutil
import subprocess
import tempfile
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional, Tuple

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

_WINDOWS_OCR_PS = r"""
param([string]$ImagePath)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics.Imaging, ContentType=WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType=WindowsRuntime]

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    return $netTask.Result
}

$fs = [System.IO.File]::OpenRead($ImagePath)
try {
    $stream = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($fs)
    $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    if ($bitmap.BitmapPixelFormat -ne [Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8) {
        $bitmap = [Windows.Graphics.Imaging.SoftwareBitmap]::Convert($bitmap, [Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8)
    }
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
    if ($null -eq $engine) {
        $lang = New-Object Windows.Globalization.Language("en-US")
        $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang)
    }
    $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    $lines = @()
    foreach ($line in $result.Lines) {
        $lines += $line.Text
    }
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $lines -join "`n"
} finally {
    $fs.Dispose()
}
""".strip()


@dataclass
class ParsedResume:
    text: str
    method: str
    ocr_used: bool
    page_count: int
    prompt_injection_detected: bool
    prompt_injection_notes: str


def _is_likely_text(content_bytes: bytes) -> bool:
    sample = content_bytes[:4096]
    if not sample or b"\x00\x00" in sample[:256]:
        # UTF-16 BOM check
        if sample.startswith((b"\xff\xfe", b"\xfe\xff")):
            return True
        if b"\x00" in sample:
            return False
    try:
        decoded = sample.decode("utf-8")
    except UnicodeDecodeError:
        decoded = sample.decode("latin-1", errors="ignore")
    if not decoded.strip():
        return False
    printable = sum(1 for ch in decoded if ch.isprintable() or ch in "\r\n\t")
    return (printable / max(1, len(decoded))) >= 0.85


def detect_resume_content_format(ext: str, content_bytes: bytes) -> Optional[str]:
    """
    Detects the actual file format from content bytes (handles misnamed extensions
    such as PNG/WebP saved as .jpg, or DOCX/HTML/Image saved as .pdf).
    """
    head = content_bytes[:65536]
    stripped_head = head.lstrip()
    low_head = stripped_head[:256].lower()

    if b"%PDF-" in head:
        return "PDF"

    if content_bytes[:4] in (b"PK\x03\x04", b"PK\x05\x06"):
        try:
            import docx

            docx.Document(io.BytesIO(content_bytes))
            return "DOCX"
        except Exception:
            pass

    try:
        from PIL import Image

        with Image.open(io.BytesIO(content_bytes)) as img:
            img.verify()
        return "IMAGE"
    except Exception:
        pass

    if content_bytes[:8] == b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
        return "DOC"

    if low_head.startswith(b"{\\rtf"):
        return "RTF"

    if any(tag in low_head for tag in (b"<!doctype html", b"<html", b"<head>", b"<body")):
        return "HTML"

    try:
        import pymupdf as fitz

        with fitz.open(stream=content_bytes, filetype="pdf") as doc:
            if getattr(doc, "is_pdf", False) and len(doc) > 0:
                return "PDF"
    except Exception:
        pass

    if ext == ".txt" or _is_likely_text(content_bytes):
        return "TEXT"

    return None


def validate_resume_file(filename: str, content_bytes: bytes) -> Tuple[str, str]:
    """
    Validates extension, file size, and actual file format signature.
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

    detected = detect_resume_content_format(ext, content_bytes)
    if not detected:
        if ext == ".pdf":
            raise ValueError("File claims to be PDF but is corrupted or not a valid PDF/document/image.")
        if ext == ".docx":
            raise ValueError("File claims to be DOCX but lacks valid Word document content.")
        if ext in (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"):
            raise ValueError("Invalid or corrupted image file.")
        raise ValueError(f"Unsupported or corrupted {ext or 'file'} content.")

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


def resolve_tesseract_cmd() -> Optional[str]:
    """Finds an available Tesseract binary from settings, PATH, or common Windows paths."""
    candidates = [
        getattr(settings, "TESSERACT_CMD", ""),
        shutil.which("tesseract") or "",
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Programs\Tesseract-OCR\tesseract.exe"),
    ]
    for path in candidates:
        if path and os.path.exists(path):
            return path
    return None


def _normalize_image_bounds(img, max_dim: int = 3600, min_upscale_threshold: int = 1400):
    from PIL import Image, ImageOps

    img = ImageOps.exif_transpose(img)
    if img.mode not in ("RGB", "L"):
        img = img.convert("RGB")
    w, h = img.size
    if w > 0 and h > 0:
        biggest = max(w, h)
        resampling = getattr(Image, "Resampling", Image).LANCZOS
        if biggest > max_dim:
            scale = max_dim / float(biggest)
            img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), resampling)
        elif biggest < min_upscale_threshold:
            scale = min(2.5, 1600.0 / float(biggest))
            img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), resampling)
    return img


def _preprocess_image_for_ocr(img):
    """Normalizes orientation, scales within OCR sweet spot, and boosts contrast."""
    from PIL import ImageOps

    img = _normalize_image_bounds(img)
    gray = img.convert("L")
    return ImageOps.autocontrast(gray, cutoff=0)


def _run_tesseract_on_pil_image(img) -> str:
    tess_cmd = resolve_tesseract_cmd()
    if not tess_cmd:
        return ""
    try:
        import pytesseract

        pytesseract.pytesseract.tesseract_cmd = tess_cmd
        return pytesseract.image_to_string(img, config="--oem 3 --psm 6") or ""
    except Exception as exc:
        logger.warning("Tesseract OCR failed: %s", exc)
        return ""


def _run_windows_ocr_on_pil_image(img) -> str:
    """Runs built-in Windows Media OCR via PowerShell when Tesseract is unavailable."""
    if os.name != "nt":
        return ""
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tf:
            tmp_path = Path(tf.name)
        img.convert("RGB").save(tmp_path, format="PNG")
        escaped_path = str(tmp_path).replace("'", "''")
        ps_cmd = f"& {{\n{_WINDOWS_OCR_PS}\n}} '{escaped_path}'"
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ps_cmd],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="ignore",
            timeout=30,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            return proc.stdout.strip()
        if proc.stderr:
            logger.warning("Windows OCR returned non-zero (%s): %s", proc.returncode, proc.stderr.strip())
    except Exception as exc:
        logger.warning("Windows OCR failed: %s", exc)
    finally:
        if tmp_path and tmp_path.exists():
            try:
                tmp_path.unlink()
            except OSError:
                pass
    return ""


def _run_openai_vision_ocr(img) -> str:
    """Uses OpenAI Vision OCR when local OCR binaries are unavailable (e.g., Linux cloud)."""
    api_key = getattr(settings, "OPENAI_API_KEY", "")
    if not api_key:
        return ""
    try:
        import base64
        from openai import OpenAI

        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="PNG")
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        kwargs = {"api_key": api_key}
        base_url = getattr(settings, "OPENAI_BASE_URL", "")
        if base_url:
            kwargs["base_url"] = base_url
        client = OpenAI(**kwargs)
        model = getattr(settings, "OPENAI_MODEL", "gpt-4o-mini") or "gpt-4o-mini"
        resp = client.chat.completions.create(
            model=model,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": "Extract all visible text from this resume image verbatim in reading order. Return only the extracted text.",
                        },
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/png;base64,{b64}"},
                        },
                    ],
                }
            ],
            max_tokens=2500,
        )
        return (resp.choices[0].message.content or "").strip()
    except Exception as exc:
        logger.warning("OpenAI Vision OCR failed: %s", exc)
        return ""


def _run_ocr_on_pil_image(img) -> Tuple[str, str]:
    """Runs OCR using Tesseract first, then Windows built-in OCR, then OpenAI Vision if configured."""
    processed = _preprocess_image_for_ocr(img)
    txt = _run_tesseract_on_pil_image(processed).strip()
    if txt:
        return txt, "OCR_TESSERACT"
    rgb_norm = _normalize_image_bounds(img).convert("RGB")
    win_txt = _run_windows_ocr_on_pil_image(rgb_norm).strip()
    if len(win_txt) < 30:
        from PIL import ImageOps

        boosted = ImageOps.autocontrast(processed, cutoff=1)
        win_alt = _run_windows_ocr_on_pil_image(boosted).strip()
        if len(win_alt) > len(win_txt):
            win_txt = win_alt
    if win_txt:
        return win_txt, "OCR_WINDOWS"
    vision_txt = _run_openai_vision_ocr(rgb_norm).strip()
    if vision_txt:
        return vision_txt, "OCR_OPENAI_VISION"
    return "", ""


def _extract_pdf_page_text(page) -> str:
    """
    Extracts text from a PDF page while respecting two-column resume layouts
    so sidebars do not interleave with main body sections.
    """
    blocks = page.get_text("blocks") or []
    text_blocks = [
        (float(b[0]), float(b[1]), float(b[2]), float(b[3]), str(b[4]).strip())
        for b in blocks
        if len(b) >= 7 and b[6] == 0 and str(b[4]).strip()
    ]
    if not text_blocks:
        return (page.get_text("text") or "").strip()

    page_w = float(page.rect.width or 600.0)
    page_h = float(page.rect.height or 800.0)
    mid_x = page_w * 0.48

    left_only = [b for b in text_blocks if b[2] <= mid_x + 15]
    right_only = [b for b in text_blocks if b[0] >= mid_x - 15]

    # Detect genuine two-column layout: substantial blocks on both sides sharing vertical span
    is_two_col = False
    if len(left_only) >= 3 and len(right_only) >= 3:
        left_y_min, left_y_max = min(b[1] for b in left_only), max(b[3] for b in left_only)
        right_y_min, right_y_max = min(b[1] for b in right_only), max(b[3] for b in right_only)
        overlap = min(left_y_max, right_y_max) - max(left_y_min, right_y_min)
        if overlap > page_h * 0.2:
            is_two_col = True

    if not is_two_col:
        return (page.get_text("text") or "").strip()

    # Read full-width header blocks above the column split first, then left column, then right column
    col_start_y = max(min(b[1] for b in left_only), min(b[1] for b in right_only)) - 5
    top_blocks = [b for b in text_blocks if b[3] <= col_start_y or (b[0] < mid_x - 30 and b[2] > mid_x + 30)]
    top_set = set(top_blocks)
    col_left = [b for b in left_only if b not in top_set]
    col_right = [b for b in right_only if b not in top_set]
    remaining = [b for b in text_blocks if b not in top_set and b not in col_left and b not in col_right]

    ordered = (
        sorted(top_blocks, key=lambda b: (round(b[1], 1), b[0]))
        + sorted(col_left, key=lambda b: (round(b[1], 1), b[0]))
        + sorted(col_right, key=lambda b: (round(b[1], 1), b[0]))
        + sorted(remaining, key=lambda b: (round(b[1], 1), b[0]))
    )
    return "\n".join(b[4] for b in ordered).strip()


def _extract_docx_table_lines(table) -> List[str]:
    lines: List[str] = []
    for row in table.rows:
        seen_tcs = set()
        cell_texts = []
        for cell in row.cells:
            tc_id = id(cell._tc)
            if tc_id in seen_tcs:
                continue
            seen_tcs.add(tc_id)
            txt = re.sub(r"\s+", " ", cell.text.strip())
            if txt:
                cell_texts.append(txt)
        if cell_texts:
            lines.append(" | ".join(cell_texts))
    return lines


def _extract_docx_text(file_path: Path) -> Tuple[str, int]:
    import docx
    from docx.oxml.table import CT_Tbl
    from docx.oxml.text.paragraph import CT_P
    from docx.table import Table
    from docx.text.paragraph import Paragraph

    document = docx.Document(str(file_path))
    lines: List[str] = []

    # 1. Headers (often hold candidate name, phone, email, location)
    for section in document.sections:
        for p in section.header.paragraphs:
            if p.text.strip():
                lines.append(p.text.strip())
        for tbl in section.header.tables:
            lines.extend(_extract_docx_table_lines(tbl))

    # 2. Body paragraphs and tables in exact document order
    for child in document.element.body.iterchildren():
        if isinstance(child, CT_P):
            p = Paragraph(child, document)
            if p.text.strip():
                lines.append(p.text.strip())
            # Also extract text inside Word textboxes (<w:txbxContent>) if any
            txbxs = child.xpath(".//*[local-name()='txbxContent']")
            for tb in txbxs:
                for tp in tb.xpath(".//*[local-name()='p']"):
                    t_runs = "".join(tp.xpath(".//*[local-name()='t']/text()")).strip()
                    if t_runs and t_runs not in lines:
                        lines.append(t_runs)
        elif isinstance(child, CT_Tbl):
            tbl = Table(child, document)
            lines.extend(_extract_docx_table_lines(tbl))

    # 3. Footers
    for section in document.sections:
        for p in section.footer.paragraphs:
            txt = p.text.strip()
            if txt and txt not in lines:
                lines.append(txt)

    page_count = max(1, len(lines) // 35)
    return "\n".join(lines).strip(), page_count


def _normalize_extracted_text(text: str) -> str:
    """Normalizes unicode spaces/bullets and merges orphan bullet lines."""
    if not text:
        return ""
    text = text.replace("\xa0", " ").replace("\u200b", "").replace("\u200c", "").replace("\ufeff", "")
    text = re.sub(r"\r\n?", "\n", text)

    cleaned_lines: List[str] = []
    raw_lines = text.splitlines()
    i = 0
    bullet_chars = r"[\uf0b7\uf0a7\uf076\uf0d8●▪▫➢➣➤❖◆•\-–*]"
    while i < len(raw_lines):
        ln = re.sub(r"[ \t]+", " ", raw_lines[i]).strip()
        # Normalize leading bullet glyph to '- '
        if re.match(rf"^{bullet_chars}$", ln):
            # Orphan bullet glyph: merge with next non-empty line
            j = i + 1
            while j < len(raw_lines) and not raw_lines[j].strip():
                j += 1
            if j < len(raw_lines):
                next_ln = re.sub(r"[ \t]+", " ", raw_lines[j]).strip()
                cleaned_lines.append(f"- {next_ln}")
                i = j + 1
                continue
            i += 1
            continue
        ln = re.sub(rf"^{bullet_chars}\s+", "- ", ln)
        cleaned_lines.append(ln)
        i += 1

    text = "\n".join(cleaned_lines)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    return text


def _extract_legacy_doc_text(raw_bytes: bytes) -> str:
    """
    Extracts readable text from legacy Word 97-2003 (.doc OLE2) binary files.
    Uses LibreOffice/antiword if installed, otherwise extracts clean UTF-16LE & ASCII runs.
    """
    for tool_cmd in (shutil.which("antiword"), shutil.which("soffice")):
        if not tool_cmd:
            continue
        try:
            with tempfile.TemporaryDirectory() as tmpdir:
                in_path = Path(tmpdir) / "resume.doc"
                in_path.write_bytes(raw_bytes)
                if tool_cmd.endswith("antiword") or tool_cmd.endswith("antiword.exe"):
                    proc = subprocess.run([tool_cmd, str(in_path)], capture_output=True, text=True, timeout=20)
                    if proc.returncode == 0 and proc.stdout.strip():
                        return proc.stdout.strip()
                else:
                    proc = subprocess.run(
                        [tool_cmd, "--headless", "--convert-to", "txt:Text", "--outdir", tmpdir, str(in_path)],
                        capture_output=True,
                        timeout=25,
                    )
                    txt_path = Path(tmpdir) / "resume.txt"
                    if proc.returncode == 0 and txt_path.exists():
                        return txt_path.read_text(encoding="utf-8", errors="ignore").strip()
        except Exception:
            pass

    # Pure-Python fallback: extract UTF-16LE runs & CP1252 runs, skipping OLE metadata noise
    chunks: List[str] = []
    # 1. Scan for UTF-16LE sequences (>= 6 chars)
    u16_matches = re.findall(rb"(?:[A-Za-z0-9\s.,;:/()@+\-&'\"%#*]{1}\x00){6,}", raw_bytes)
    for m in u16_matches:
        try:
            s = m.decode("utf-16le", errors="ignore").replace("\r", "\n").strip()
        except Exception:
            continue
        if len(s) >= 6 and not any(noise in s for noise in ("Root Entry", "WordDocument", "SummaryInformation", "Microsoft Word")):
            chunks.append(s)

    # 2. Scan for ASCII/CP1252 text blocks (>= 8 chars) if UTF-16LE yielded little
    if sum(len(c) for c in chunks) < 80:
        ascii_matches = re.findall(rb"[A-Za-z0-9\s.,;:/()@+\-&'\"%#*]{8,}", raw_bytes)
        for m in ascii_matches:
            s = m.decode("cp1252", errors="ignore").replace("\r", "\n").strip()
            if any(c.isalpha() for c in s) and not any(
                noise in s for noise in ("Root Entry", "WordDocument", "Microsoft Word", "Times New Roman", "Calibri", "Normal.dotm")
            ):
                chunks.append(s)

    return "\n".join(chunks).strip()


def _extract_rtf_text(raw_bytes: bytes) -> str:
    txt = raw_bytes.decode("latin-1", errors="ignore")
    txt = re.sub(r"\\par[d]?", "\n", txt)
    txt = re.sub(r"\\tab", " ", txt)
    txt = re.sub(r"\{\\[^{}]*\}", "", txt)
    txt = re.sub(r"\\[a-zA-Z]+-?\d*\s?", "", txt)
    txt = txt.replace("{", "").replace("}", "")
    return txt.strip()


def _extract_html_text(raw_bytes: bytes) -> str:
    txt = raw_bytes.decode("utf-8", errors="ignore")
    txt = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", txt, flags=re.IGNORECASE | re.DOTALL)
    txt = re.sub(r"<(br|p|div|li|tr|h[1-6])[^>]*>", "\n", txt, flags=re.IGNORECASE)
    txt = re.sub(r"<[^>]+>", " ", txt)
    return html.unescape(txt).strip()


def _decode_plain_text(raw_bytes: bytes) -> str:
    if raw_bytes.startswith((b"\xff\xfe", b"\xfe\xff")):
        return raw_bytes.decode("utf-16", errors="ignore").strip()
    if raw_bytes.startswith(b"\xef\xbb\xbf"):
        return raw_bytes.decode("utf-8-sig", errors="ignore").strip()
    return raw_bytes.decode("utf-8", errors="ignore").strip()


def extract_resume_text(file_path: Path, ext: str) -> ParsedResume:
    """Extracts text from PDF (PyMuPDF + OCR fallback), DOCX, DOC, RTF, HTML, TXT, or images."""
    text = ""
    method = "PLAIN_TEXT"
    ocr_used = False
    page_count = 1
    raw_bytes = file_path.read_bytes()
    actual_fmt = detect_resume_content_format(ext, raw_bytes) or "TEXT"

    if actual_fmt == "PDF":
        import pymupdf as fitz
        from PIL import Image

        method = "PYMUPDF"
        pdf_idx = raw_bytes.find(b"%PDF-")
        pdf_stream = raw_bytes[pdf_idx:] if pdf_idx > 0 else raw_bytes
        with fitz.open(stream=pdf_stream, filetype="pdf") as doc:
            page_count = len(doc)
            page_texts: List[str] = []
            ocr_methods: List[str] = []
            for idx in range(page_count):
                page = doc[idx]
                p_txt = _extract_pdf_page_text(page)
                has_images = len(page.get_images()) > 0
                # Run OCR on scanned pages or image-heavy pages with little selectable text
                needs_ocr = idx < 8 and (len(p_txt) < 100 or (has_images and len(p_txt) < 300))
                if needs_ocr:
                    pix = page.get_pixmap(dpi=200)
                    img = Image.open(io.BytesIO(pix.tobytes("png")))
                    ocr_txt, ocr_method = _run_ocr_on_pil_image(img)
                    if (not ocr_txt or len(ocr_txt) < 40) and len(imgs_info := page.get_images()) == 1:
                        try:
                            xref = imgs_info[0][0]
                            raw_img = Image.open(io.BytesIO(doc.extract_image(xref)["image"]))
                            emb_txt, emb_method = _run_ocr_on_pil_image(raw_img)
                            if len(emb_txt) > len(ocr_txt):
                                ocr_txt, ocr_method = emb_txt, emb_method
                        except Exception:
                            pass
                    if ocr_txt and len(ocr_txt) > len(p_txt):
                        p_txt = f"{p_txt}\n{ocr_txt}".strip() if p_txt and p_txt not in ocr_txt else ocr_txt
                        ocr_used = True
                        ocr_methods.append(ocr_method)
                if p_txt:
                    page_texts.append(p_txt)
            text = "\n".join(page_texts).strip()
            if ocr_used and ocr_methods:
                method = ocr_methods[0] if len(page_texts) == len(ocr_methods) else f"PYMUPDF+{ocr_methods[0]}"

    elif actual_fmt == "DOCX":
        method = "PYTHON_DOCX"
        text, page_count = _extract_docx_text(file_path)

    elif actual_fmt == "DOC":
        method = "LEGACY_DOC"
        text = _extract_legacy_doc_text(raw_bytes)

    elif actual_fmt == "IMAGE":
        from PIL import Image

        with Image.open(str(file_path)) as img:
            ocr_txt, ocr_method = _run_ocr_on_pil_image(img)
        text = ocr_txt
        ocr_used = True
        method = ocr_method or "OCR_UNAVAILABLE"
        if not text:
            text = "[Scanned image uploaded; OCR text could not be extracted on this host.]"

    elif actual_fmt == "RTF":
        method = "RTF_TEXT"
        text = _extract_rtf_text(raw_bytes)

    elif actual_fmt == "HTML":
        method = "HTML_TEXT"
        text = _extract_html_text(raw_bytes)

    else:
        method = "PLAIN_TEXT"
        text = _decode_plain_text(raw_bytes)

    text = _normalize_extracted_text(text)

    inj_detected, inj_notes = detect_prompt_injection(text)
    return ParsedResume(
        text=text,
        method=method,
        ocr_used=ocr_used,
        page_count=page_count,
        prompt_injection_detected=inj_detected,
        prompt_injection_notes=inj_notes,
    )

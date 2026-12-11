"""
End-to-end Resume Ingestion & Screening Pipeline.
Shared by Manual Upload API, Re-Screening API, and Official WhatsApp Business Webhook Worker.
"""

import logging
from datetime import timedelta
from pathlib import Path
from typing import Any, Dict, Optional

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Organization
from apps.candidates.models import (
    AuditLog,
    Candidate,
    CandidateSkill,
    CandidateSource,
    Certification,
    ConsentRecord,
    Education,
    EmploymentHistory,
    Notification,
    Resume,
    ScreeningResult,
)
from .engine import analyze_resume_text
from .parser import (
    extract_resume_text,
    get_protected_resume_abs_path,
    store_protected_resume,
    validate_resume_file,
)

logger = logging.getLogger(__name__)


def _get_or_create_source(source_type: str) -> CandidateSource:
    defaults = {
        "WHATSAPP": ("WhatsApp Business", "Automated intake via official WhatsApp Business Cloud API"),
        "MANUAL_UPLOAD": ("Manual HR Upload", "Uploaded directly by HR through web dashboard"),
        "EMAIL": ("Email Intake", "Forwarded email resume"),
        "PORTAL": ("Job Portal", "Imported from job portal"),
        "SEED": ("Demo Seed", "Demonstration dataset"),
    }
    name, desc = defaults.get(source_type, (source_type, ""))
    src, _ = CandidateSource.objects.get_or_create(
        source_type=source_type, defaults={"name": name, "description": desc}
    )
    return src


def _replace_candidate_extracted_relations(candidate: Candidate, analysis: Dict[str, Any]) -> None:
    """Rebuilds structured child records (employment, education, skills, certifications) from analysis."""
    candidate.employment_history.all().delete()
    candidate.education.all().delete()
    candidate.skills.all().delete()
    candidate.certifications.all().delete()

    for job in analysis.get("employment_history", []):
        EmploymentHistory.objects.create(
            candidate=candidate,
            company_name=job.get("company_name", "")[:255],
            designation=job.get("designation", "")[:255],
            start_date_text=job.get("start_date_text", "")[:60],
            end_date_text=job.get("end_date_text", "")[:60],
            duration_months=int(job.get("duration_months") or 0),
            is_current=bool(job.get("is_current")),
            industry_type=job.get("industry_type", "OTHER"),
            responsibilities=job.get("responsibilities", ""),
            verified_diamond_context=bool(job.get("verified_diamond_context")),
            verified_jewellery_context=bool(job.get("verified_jewellery_context")),
        )

    for edu in analysis.get("education", []):
        Education.objects.create(
            candidate=candidate,
            institution=edu.get("institution", "")[:255],
            degree=edu.get("degree", "")[:200],
            field_of_study=edu.get("field_of_study", "")[:200],
            graduation_year=edu.get("graduation_year", "")[:20],
        )

    for sk in analysis.get("skills", []):
        CandidateSkill.objects.create(
            candidate=candidate,
            taxonomy_skill_id=sk.get("taxonomy_id"),
            skill_name=sk.get("skill_name", "")[:120],
            category=sk.get("category", "GENERAL")[:20],
            evidence_snippet=sk.get("evidence_snippet", ""),
        )

    for cert in analysis.get("certifications", []):
        Certification.objects.create(
            candidate=candidate,
            name=cert.get("name", "")[:255],
            issuing_body=cert.get("issuing_body", "")[:150],
            year=cert.get("year", "")[:20],
            credential_id=cert.get("credential_id", "")[:120],
            is_industry_recognized=bool(cert.get("is_industry_recognized", True)),
        )


@transaction.atomic
def ingest_and_screen_resume(
    filename: str,
    content_bytes: bytes,
    source_type: str = "MANUAL_UPLOAD",
    uploaded_by=None,
    organization: Optional[Organization] = None,
    override_phone: str = "",
    override_name: str = "",
    consent_source: str = "Direct HR Upload / WhatsApp Application",
) -> Candidate:
    """
    Validates, securely stores, parses, screens, and persists a candidate resume.
    """
    ext, mime_type = validate_resume_file(filename, content_bytes)
    stored_path, sha256_hex = store_protected_resume(filename, content_bytes)
    abs_path = get_protected_resume_abs_path(stored_path)

    parsed = extract_resume_text(abs_path, ext)
    analysis = analyze_resume_text(parsed.text)

    if organization is None:
        organization = Organization.objects.first()

    cand_data = analysis.get("candidate", {})
    scoring = analysis.get("scoring", {})
    source_obj = _get_or_create_source(source_type)

    full_name = (cand_data.get("full_name") or "").strip()
    if full_name in ("", "Unknown Candidate") and override_name:
        full_name = override_name.strip()
    phone = (cand_data.get("phone") or override_phone or "").strip()
    email = (cand_data.get("email") or "").strip()

    classification = scoring.get("classification", "E_POTENTIAL")
    total_score = float(scoring.get("total_score", 0.0))

    # Determine initial HR status (never auto-reject/auto-hire!)
    initial_status = (
        Candidate.HRStatus.SHORTLISTED
        if total_score >= 75 and classification in ("A_DIAMOND", "B_JEWELLERY", "C_BOTH")
        else Candidate.HRStatus.SCREENED
    )

    candidate = Candidate.objects.create(
        organization=organization,
        full_name=full_name or "Unknown Candidate",
        phone=phone[:40],
        email=email,
        location=(cand_data.get("location") or "")[:150],
        current_company=(cand_data.get("current_company") or "")[:255],
        current_designation=(cand_data.get("current_designation") or "")[:255],
        total_experience_years=float(cand_data.get("total_experience_years") or 0.0),
        diamond_experience_years=float(cand_data.get("diamond_experience_years") or 0.0),
        jewellery_experience_years=float(cand_data.get("jewellery_experience_years") or 0.0),
        classification=classification,
        classification_reason=scoring.get("classification_reason", ""),
        ai_screening_score=total_score,
        diamond_relevance_score=float(scoring.get("diamond_score", 0.0)),
        jewellery_relevance_score=float(scoring.get("jewellery_score", 0.0)),
        screening_confidence=float(scoring.get("confidence_score", 0.0)),
        hr_review_recommendation=scoring.get("hr_review_recommendation", ""),
        hr_status=initial_status,
        source=source_obj,
    )

    resume = Resume.objects.create(
        candidate=candidate,
        organization=organization,
        original_filename=filename[:255],
        stored_path=stored_path,
        file_content=content_bytes,
        file_hash=sha256_hex,
        file_size_bytes=len(content_bytes),
        mime_type=mime_type,
        extracted_text=parsed.text,
        extraction_method=parsed.method,
        ocr_used=parsed.ocr_used,
        page_count=parsed.page_count,
        is_primary=True,
        uploaded_by=uploaded_by,
    )

    _replace_candidate_extracted_relations(candidate, analysis)

    ScreeningResult.objects.create(
        candidate=candidate,
        resume=resume,
        model_used=analysis.get("model_used", "diamond-deterministic-v2"),
        analysis_mode=analysis.get("analysis_mode", "DETERMINISTIC_ENGINE"),
        total_score=total_score,
        diamond_score=float(scoring.get("diamond_score", 0.0)),
        jewellery_score=float(scoring.get("jewellery_score", 0.0)),
        experience_points=float(scoring.get("experience_points", 0.0)),
        skills_points=float(scoring.get("skills_points", 0.0)),
        responsibilities_points=float(scoring.get("responsibilities_points", 0.0)),
        certifications_points=float(scoring.get("certifications_points", 0.0)),
        achievements_points=float(scoring.get("achievements_points", 0.0)),
        classification=classification,
        confidence_score=float(scoring.get("confidence_score", 0.0)),
        evidence=scoring.get("evidence", []),
        missing_information=scoring.get("missing_information", []),
        extracted_summary=scoring.get("extracted_summary", ""),
        raw_structured_output=analysis,
        prompt_injection_detected=parsed.prompt_injection_detected,
        prompt_injection_notes=parsed.prompt_injection_notes,
    )

    retention_days = organization.data_retention_days if organization else settings.DATA_RETENTION_DAYS
    ConsentRecord.objects.create(
        candidate=candidate,
        consent_given=True,
        consent_source=consent_source,
        retention_expires_at=timezone.now() + timedelta(days=retention_days),
        notes="Automated consent & retention timestamp created upon intake.",
    )

    # Notify HR if relevant candidate detected
    if classification in ("A_DIAMOND", "B_JEWELLERY", "C_BOTH", "D_KNOWLEDGE"):
        Notification.objects.create(
            organization=organization,
            title=f"Relevant Candidate Screened: {candidate.full_name}",
            message=(
                f"{candidate.full_name} ({candidate.get_classification_display()}) "
                f"scored {total_score}/100 via {source_obj.name}."
            ),
            level="HIGH_MATCH" if total_score >= 70 else "INFO",
            candidate=candidate,
        )

    AuditLog.objects.create(
        organization=organization,
        actor=uploaded_by,
        action="RESUME_SCREENED",
        target_type="Candidate",
        target_id=str(candidate.id),
        details={
            "filename": filename,
            "source": source_type,
            "score": total_score,
            "classification": classification,
            "prompt_injection_detected": parsed.prompt_injection_detected,
        },
    )
    return candidate


@transaction.atomic
def rescreen_existing_candidate(candidate: Candidate, actor=None) -> Candidate:
    """Re-runs text extraction and AI/deterministic screening on a candidate's primary resume."""
    resume = candidate.resumes.filter(is_primary=True).first() or candidate.resumes.first()
    if not resume:
        raise ValueError("Candidate has no attached resume to re-screen.")

    prompt_inj_detected = False
    prompt_inj_notes = ""
    if resume.stored_path:
        try:
            abs_path = get_protected_resume_abs_path(resume.stored_path)
            if not abs_path.exists() and resume.file_content:
                abs_path.parent.mkdir(parents=True, exist_ok=True)
                abs_path.write_bytes(bytes(resume.file_content))
            if abs_path.exists():
                ext = Path(resume.original_filename or abs_path.name).suffix.lower() or abs_path.suffix.lower()
                parsed = extract_resume_text(abs_path, ext)
                resume.extracted_text = parsed.text
                resume.extraction_method = parsed.method
                resume.ocr_used = parsed.ocr_used
                resume.page_count = parsed.page_count
                resume.save(update_fields=["extracted_text", "extraction_method", "ocr_used", "page_count"])
                prompt_inj_detected = parsed.prompt_injection_detected
                prompt_inj_notes = parsed.prompt_injection_notes
        except Exception as exc:
            logger.warning("Re-extraction failed for resume %s, using stored text: %s", resume.id, exc)

    analysis = analyze_resume_text(resume.extracted_text)
    scoring = analysis.get("scoring", {})
    cand_data = analysis.get("candidate", {})

    extracted_name = (cand_data.get("full_name") or "").strip()
    if extracted_name and extracted_name != "Unknown Candidate":
        candidate.full_name = extracted_name
    extracted_phone = (cand_data.get("phone") or "").strip()
    if extracted_phone:
        candidate.phone = extracted_phone[:40]
    extracted_email = (cand_data.get("email") or "").strip()
    if extracted_email:
        candidate.email = extracted_email
    candidate.location = (cand_data.get("location") or "")[:150]
    candidate.current_company = (cand_data.get("current_company") or "")[:255]
    candidate.current_designation = (cand_data.get("current_designation") or "")[:255]

    candidate.diamond_experience_years = float(cand_data.get("diamond_experience_years") or 0.0)
    candidate.jewellery_experience_years = float(cand_data.get("jewellery_experience_years") or 0.0)
    candidate.total_experience_years = float(cand_data.get("total_experience_years") or 0.0)
    candidate.classification = scoring.get("classification", candidate.classification)
    candidate.classification_reason = scoring.get("classification_reason", "")
    candidate.ai_screening_score = float(scoring.get("total_score", 0.0))
    candidate.diamond_relevance_score = float(scoring.get("diamond_score", 0.0))
    candidate.jewellery_relevance_score = float(scoring.get("jewellery_score", 0.0))
    candidate.screening_confidence = float(scoring.get("confidence_score", 0.0))
    candidate.hr_review_recommendation = scoring.get("hr_review_recommendation", "")
    candidate.save()

    _replace_candidate_extracted_relations(candidate, analysis)

    ScreeningResult.objects.create(
        candidate=candidate,
        resume=resume,
        model_used=analysis.get("model_used", "diamond-deterministic-v2"),
        analysis_mode=analysis.get("analysis_mode", "DETERMINISTIC_ENGINE"),
        total_score=candidate.ai_screening_score,
        diamond_score=candidate.diamond_relevance_score,
        jewellery_score=candidate.jewellery_relevance_score,
        experience_points=float(scoring.get("experience_points", 0.0)),
        skills_points=float(scoring.get("skills_points", 0.0)),
        responsibilities_points=float(scoring.get("responsibilities_points", 0.0)),
        certifications_points=float(scoring.get("certifications_points", 0.0)),
        achievements_points=float(scoring.get("achievements_points", 0.0)),
        classification=candidate.classification,
        confidence_score=candidate.screening_confidence,
        evidence=scoring.get("evidence", []),
        missing_information=scoring.get("missing_information", []),
        extracted_summary=scoring.get("extracted_summary", ""),
        raw_structured_output=analysis,
        prompt_injection_detected=prompt_inj_detected,
        prompt_injection_notes=prompt_inj_notes,
        reviewed_by=actor,
        override_reason="Manual HR re-screen triggered",
    )

    AuditLog.objects.create(
        organization=candidate.organization,
        actor=actor,
        action="CANDIDATE_RESCREENED",
        target_type="Candidate",
        target_id=str(candidate.id),
        details={"new_score": candidate.ai_screening_score, "classification": candidate.classification},
    )
    return candidate

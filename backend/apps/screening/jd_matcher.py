"""
Job Description Requirement Extractor & Bias-Free Candidate Matcher.
Never uses protected personal characteristics in ranking.
"""

import re
from typing import Any, Dict, List

from apps.candidates.models import Candidate
from apps.taxonomy.models import SkillTaxonomy
from .engine import CERT_PATTERNS


def extract_jd_requirements(jd_text: str) -> Dict[str, Any]:
    """Extracts skills, certifications, minimum experience, and industry focus from a JD."""
    taxonomy = list(SkillTaxonomy.objects.filter(is_active=True))
    req_skills = []
    diamond_count = 0
    jewellery_count = 0

    for skill in taxonomy:
        terms = [skill.name] + (skill.aliases or [])
        for term in terms:
            if term and re.search(r"(?<!\w)" + re.escape(term) + r"(?!\w)", jd_text, flags=re.I):
                req_skills.append({"name": skill.name, "category": skill.category, "weight": skill.weight})
                if skill.category in ("DIAMOND", "BOTH"):
                    diamond_count += 1
                if skill.category in ("JEWELLERY", "BOTH"):
                    jewellery_count += 1
                break

    req_certs = []
    for pat, name, _ in CERT_PATTERNS:
        if re.search(pat, jd_text, flags=re.I):
            req_certs.append(name)

    min_exp = 0.0
    exp_m = re.search(r"(\d+(?:\.\d+)?)\s*\+?\s*years?", jd_text, flags=re.I)
    if exp_m:
        min_exp = float(exp_m.group(1))

    if diamond_count > 0 and jewellery_count > 0:
        focus = "BOTH"
    elif diamond_count > 0:
        focus = "DIAMOND"
    elif jewellery_count > 0:
        focus = "JEWELLERY"
    else:
        focus = "GENERAL"

    return {
        "required_skills": req_skills,
        "required_certifications": req_certs,
        "min_experience_years": min_exp,
        "industry_focus": focus,
    }


def match_candidates_to_jd(jd_text: str, limit: int = 25) -> Dict[str, Any]:
    """Ranks active candidates against extracted JD requirements using transparent evidence."""
    reqs = extract_jd_requirements(jd_text)
    req_skill_names = [s["name"].lower() for s in reqs["required_skills"]]
    req_certs = [c.lower() for c in reqs["required_certifications"]]
    min_exp = reqs["min_experience_years"]
    focus = reqs["industry_focus"]

    candidates = (
        Candidate.objects.filter(is_deleted=False)
        .prefetch_related("skills", "certifications", "employment_history")
    )

    ranked: List[Dict[str, Any]] = []
    for cand in candidates:
        cand_skills = {s.skill_name.lower(): s.skill_name for s in cand.skills.all()}
        cand_certs = {c.name.lower(): c.name for c in cand.certifications.all()}

        # Skill match (50 pts)
        matched_skills = [s["name"] for s in reqs["required_skills"] if s["name"].lower() in cand_skills]
        missing_skills = [s["name"] for s in reqs["required_skills"] if s["name"].lower() not in cand_skills]
        skill_score = (len(matched_skills) / max(1, len(req_skill_names))) * 50.0 if req_skill_names else 25.0

        # Experience match (30 pts)
        if focus == "DIAMOND":
            rel_exp = cand.diamond_experience_years
        elif focus == "JEWELLERY":
            rel_exp = cand.jewellery_experience_years
        elif focus == "BOTH":
            rel_exp = cand.diamond_experience_years + cand.jewellery_experience_years
        else:
            rel_exp = cand.total_experience_years

        if min_exp > 0:
            exp_ratio = min(1.0, rel_exp / min_exp)
        else:
            exp_ratio = 1.0 if rel_exp > 0 else 0.3
        exp_score = exp_ratio * 30.0

        # Certifications match (20 pts)
        matched_certs = [c for c in reqs["required_certifications"] if any(c.lower() in cc for cc in cand_certs)]
        missing_certs = [c for c in reqs["required_certifications"] if c not in matched_certs]
        if req_certs:
            cert_score = (len(matched_certs) / len(req_certs)) * 20.0
        else:
            cert_score = 15.0 if cand_certs else 5.0

        total_match = round(min(100.0, skill_score + exp_score + cert_score), 1)
        missing_reqs = [f"Skill: {s}" for s in missing_skills] + [f"Certification: {c}" for c in missing_certs]
        if min_exp > 0 and rel_exp < min_exp:
            missing_reqs.append(f"Experience: {rel_exp} yrs vs {min_exp} yrs required")

        ranked.append(
            {
                "candidate_id": cand.id,
                "candidate_code": cand.candidate_code,
                "full_name": cand.full_name,
                "current_company": cand.current_company,
                "current_designation": cand.current_designation,
                "classification": cand.effective_classification,
                "hr_status": cand.hr_status,
                "ai_screening_score": cand.ai_screening_score,
                "relevant_experience_years": rel_exp,
                "match_score": total_match,
                "matched_skills": matched_skills,
                "matched_certifications": matched_certs,
                "missing_requirements": missing_reqs,
            }
        )

    ranked.sort(key=lambda x: (x["match_score"], x["ai_screening_score"]), reverse=True)
    return {
        "extracted_requirements": reqs,
        "total_evaluated": len(ranked),
        "matches": ranked[:limit],
    }

"""
Management command to seed default organization, users, full Diamond & Jewellery taxonomy,
scoring config, sample Job Descriptions, and 10 realistic candidates with real generated PDFs.
"""

import uuid
from datetime import timedelta

import pymupdf as fitz
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.accounts.models import Organization
from apps.candidates.models import Candidate, HRNote, Interview, JobDescription
from apps.candidates.management.commands._demo_resumes import DEMO_RESUMES
from apps.screening.jd_matcher import extract_jd_requirements
from apps.screening.pipeline import ingest_and_screen_resume
from apps.taxonomy.models import IndustryEmployer, ScoringConfig, SkillTaxonomy
from apps.whatsapp.models import WhatsAppMessage

User = get_user_model()

DIAMOND_SKILLS = [
    ("4Cs", "Grading", ["Four Cs", "Cut Color Clarity Carat"], 1.5, False),
    ("Cut", "Grading", ["Cut Grading", "Ideal Cut", "Hearts and Arrows"], 1.2, False),
    ("Color", "Grading", ["Color Grading", "D-Z Scale"], 1.2, False),
    ("Clarity", "Grading", ["Clarity Grading", "Loupe Clean", "VVS", "VS1", "SI1"], 1.2, False),
    ("Carat", "Grading", ["Carat Weight", "Pointers"], 1.0, False),
    ("GIA", "Certification", ["Gemological Institute of America", "GIA GG", "GIA AJP"], 2.0, True),
    ("IGI", "Certification", ["International Gemological Institute"], 1.8, True),
    ("HRD", "Certification", ["HRD Antwerp"], 1.8, True),
    ("Gemology", "Technical", ["Gemmology", "Graduate Gemologist"], 1.6, False),
    ("Diamond grading", "Technical", ["Polished Grading", "Loupe Inspection"], 1.6, False),
    ("Diamond certification", "Technical", ["Lab Grading", "Dossier Grading"], 1.4, False),
    ("Rough diamonds", "Manufacturing", ["Rough Diamond", "Rough Evaluation", "DTC Sight"], 1.7, False),
    ("Polished diamonds", "Trading", ["Polished Diamond", "Loose Diamonds"], 1.5, False),
    ("Diamond planning", "Manufacturing", ["Galaxy Planning", "Sarin", "Sarine", "Helium Scan"], 1.7, False),
    ("Diamond manufacturing", "Manufacturing", ["Diamond Production", "Laser Sawing", "Bruting"], 1.6, False),
    ("Diamond polishing", "Manufacturing", ["Brillianteering", "Blocking", "Faceting"], 1.5, False),
    ("Diamond assortment", "Operations", ["Parcel Assortment", "Sieve Assortment", "Sorting"], 1.6, False),
    ("Diamond trading", "Commercial", ["B2B Diamond Sales", "Memo Trading"], 1.5, False),
    ("Diamond sourcing", "Commercial", ["Rough Sourcing", "Polished Procurement"], 1.5, False),
    ("Diamond pricing", "Commercial", ["Price List", "Discount Calculation"], 1.4, False),
    ("Rapaport", "Commercial", ["RapNet", "Rap Price", "Rapaport Price List"], 1.5, False),
    ("Lab-grown diamonds", "Emerging", ["LGD", "Lab Grown", "Man-Made Diamonds"], 1.6, False),
    ("CVD", "Emerging", ["Chemical Vapor Deposition", "CVD Growing"], 1.6, False),
    ("HPHT", "Emerging", ["High Pressure High Temperature"], 1.5, False),
]

JEWELLERY_SKILLS = [
    ("Jewellery manufacturing", "Manufacturing", ["Jewelry Manufacturing", "Casting", "Setting"], 1.6, False),
    ("Jewellery retail", "Retail", ["Jewelry Retail", "Showroom Operations", "Boutique"], 1.4, False),
    ("Jewellery sales", "Commercial", ["Jewelry Sales", "Bridal Sales", "Clienteling"], 1.4, False),
    ("Jewellery merchandising", "Merchandising", ["Jewelry Merchandising", "Assortment Planning"], 1.6, False),
    ("Jewellery procurement", "Supply Chain", ["Jewelry Procurement", "Vendor Sourcing"], 1.5, False),
    ("Jewellery inventory", "Operations", ["Jewelry Inventory", "Stock Control", "Tagging"], 1.3, False),
    ("Jewellery design", "Design", ["Jewelry Design", "Sketching", "High Jewellery Design"], 1.6, False),
    ("CAD/CAM", "Design", ["MatrixGold", "RhinoGold", "JewelCAD", "3Design", "CAD"], 1.7, False),
    ("Gold jewellery", "Product", ["Gold Jewelry", "22K Gold", "18K Gold", "Hallmarking"], 1.4, False),
    ("Platinum jewellery", "Product", ["Platinum Jewelry", "PT950"], 1.4, False),
    ("Bridal jewellery", "Product", ["Bridal Jewelry", "Engagement Rings", "Solitaires"], 1.4, False),
    ("Jewellery operations", "Operations", ["Jewelry Operations", "Production Planning"], 1.4, False),
    ("Jewellery quality control", "Quality", ["Jewelry QC", "QA/QC", "Micro-setting Inspection"], 1.5, False),
    ("Jewellery export", "Commercial", ["Jewelry Export", "GJEPC", "Customs Documentation"], 1.5, False),
]

KNOWN_EMPLOYERS = [
    ("Kiran Gems", "DIAMOND", ["Kiran Exports"]),
    ("Hari Krishna Exports", "BOTH", ["HK Designs", "Kisnak"]),
    ("Rosy Blue", "DIAMOND", ["Rosy Blue India"]),
    ("Venus Jewel", "DIAMOND", []),
    ("Dharmanandan Diamonds", "DIAMOND", ["DDPL"]),
    ("De Beers", "DIAMOND", ["Forevermark", "IIDGR"]),
    ("Shree Ramkrishna Exports", "DIAMOND", ["SRK", "SRK Exports"]),
    ("Asian Star", "BOTH", ["Asian Star Co"]),
    ("Tanishq", "JEWELLERY", ["Titan Company", "CaratLane", "Zoya"]),
    ("Kalyan Jewellers", "JEWELLERY", []),
    ("Malabar Gold & Diamonds", "BOTH", ["Malabar Gold"]),
    ("Joyalukkas", "JEWELLERY", []),
    ("Senco Gold & Diamonds", "BOTH", ["Senco Gold"]),
    ("Tiffany & Co.", "JEWELLERY", ["Tiffany"]),
    ("Cartier", "JEWELLERY", []),
    ("BlueStone", "JEWELLERY", []),
]


def _make_pdf_bytes(text: str) -> bytes:
    """Renders structured text cleanly into a multi-line PDF using PyMuPDF."""
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)
    y = 48
    for line in text.strip().splitlines():
        if y > 790:
            page = doc.new_page(width=595, height=842)
            y = 48
        fontsize = 13 if y == 48 else (10.5 if line.isupper() and len(line) < 40 else 9.5)
        page.insert_text((45, y), line, fontsize=fontsize, fontname="helv")
        y += 16 if fontsize > 10 else 13
    data = doc.tobytes()
    doc.close()
    return data


class Command(BaseCommand):
    help = "Seeds initial organization, RBAC users, diamond/jewellery taxonomy, scoring config, and optional demo candidates."

    def add_arguments(self, parser):
        parser.add_argument(
            "--no-demo-candidates",
            action="store_true",
            help="Only seed organization, users, taxonomy, and scoring config without sample candidates/JDs.",
        )

    def handle(self, *args, **options):
        skip_demo = options.get("no_demo_candidates", False)
        org, _ = Organization.objects.get_or_create(
            slug="diamond-talent-hq",
            defaults={
                "name": "Diamond Talent Intelligence HQ",
                "industry_focus": "Diamond & Fine Jewellery",
                "data_retention_days": 365,
            },
        )

        # Users across roles
        users_spec = [
            ("admin", "admin@diamondtalent.ai", "Admin@12345", "ADMIN", "Aarav", "Mehta", True),
            ("hr_manager", "hr.manager@diamondtalent.ai", "Manager@12345", "HR_MANAGER", "Neha", "Kapoor", True),
            ("recruiter", "recruiter@diamondtalent.ai", "Recruiter@12345", "RECRUITER", "Rohan", "Shah", False),
            ("viewer", "viewer@diamondtalent.ai", "Viewer@12345", "VIEWER", "Priya", "Nair", False),
        ]
        admin_user = None
        for uname, email, pwd, role, fn, ln, is_super in users_spec:
            user, created = User.objects.get_or_create(
                username=uname,
                defaults={
                    "email": email,
                    "organization": org,
                    "role": role,
                    "first_name": fn,
                    "last_name": ln,
                    "is_staff": is_super,
                    "is_superuser": is_super,
                },
            )
            if created:
                user.set_password(pwd)
                user.save()
            if uname == "admin":
                admin_user = user

        # Taxonomy
        for name, sub, aliases, weight, is_cert in DIAMOND_SKILLS:
            SkillTaxonomy.objects.get_or_create(
                name=name,
                defaults={
                    "category": SkillTaxonomy.Category.DIAMOND,
                    "sub_category": sub,
                    "aliases": aliases,
                    "weight": weight,
                    "is_certification": is_cert,
                    "created_by": admin_user,
                },
            )
        for name, sub, aliases, weight, is_cert in JEWELLERY_SKILLS:
            SkillTaxonomy.objects.get_or_create(
                name=name,
                defaults={
                    "category": SkillTaxonomy.Category.JEWELLERY,
                    "sub_category": sub,
                    "aliases": aliases,
                    "weight": weight,
                    "is_certification": is_cert,
                    "created_by": admin_user,
                },
            )

        for emp_name, industry, aliases in KNOWN_EMPLOYERS:
            IndustryEmployer.objects.get_or_create(
                name=emp_name,
                defaults={"industry": industry, "aliases": aliases},
            )

        ScoringConfig.objects.get_or_create(
            is_active=True,
            defaults={
                "name": "Default Diamond & Jewellery Scoring (40/25/20/10/5)",
                "experience_weight": 40,
                "skills_weight": 25,
                "responsibilities_weight": 20,
                "certifications_weight": 10,
                "achievements_weight": 5,
                "openai_model": "gpt-4o-mini",
                "min_shortlist_score": 70,
            },
        )

        # Sample Job Descriptions
        if not skip_demo and not JobDescription.objects.exists():
            jds = [
                (
                    "Senior Diamond Grader & Assorter",
                    "Diamond Grading & Assortment",
                    "Mumbai (BKC)",
                    "Seeking a GIA / IGI certified Senior Diamond Grader with 4+ years experience in polished diamonds, 4Cs, clarity grading, diamond assortment, Rapaport pricing, and lab-grown diamonds (CVD/HPHT).",
                ),
                (
                    "Jewellery CAD Designer & Merchandiser",
                    "Design & Merchandising",
                    "Mumbai / Surat",
                    "Looking for a Jewellery Designer with 3+ years experience in CAD/CAM (MatrixGold, RhinoGold), bridal jewellery, gold jewellery manufacturing, jewellery merchandising, and jewellery quality control.",
                ),
            ]
            for title, dept, loc, text in jds:
                JobDescription.objects.create(
                    organization=org,
                    title=title,
                    department=dept,
                    location=loc,
                    raw_text=text,
                    extracted_requirements=extract_jd_requirements(text),
                    created_by=admin_user,
                )

        # Sample Candidates (only if DB has none yet)
        if not skip_demo and Candidate.objects.count() == 0:
            for item in DEMO_RESUMES:
                pdf_bytes = _make_pdf_bytes(item["text"])
                cand = ingest_and_screen_resume(
                    filename=item["filename"],
                    content_bytes=pdf_bytes,
                    source_type=item["source"],
                    uploaded_by=admin_user,
                    organization=org,
                )
                if item.get("hr_status"):
                    cand.hr_status = item["hr_status"]
                    cand.save(update_fields=["hr_status"])

                if item["source"] == "WHATSAPP":
                    resume = cand.resumes.first()
                    WhatsAppMessage.objects.create(
                        organization=org,
                        wa_message_id=f"wamid.DEMO_{uuid.uuid4().hex[:12]}",
                        sender_phone=cand.phone or "+919820000000",
                        sender_name=cand.full_name,
                        message_type="document",
                        caption=f"Hi HR team, attaching my resume for {item.get('caption_role', 'open positions')}.",
                        media_id=f"demo_media_{uuid.uuid4().hex[:8]}",
                        media_mime_type="application/pdf",
                        original_filename=item["filename"],
                        processing_status=WhatsAppMessage.ProcessingStatus.COMPLETED,
                        candidate=cand,
                        resume=resume,
                        is_mock=True,
                        processed_at=timezone.now(),
                    )

                if item.get("note"):
                    HRNote.objects.create(
                        candidate=cand,
                        author=admin_user,
                        note=item["note"],
                        is_pinned=True,
                    )

                if item.get("schedule_interview"):
                    Interview.objects.create(
                        candidate=cand,
                        interviewer=admin_user,
                        stage=item["schedule_interview"],
                        scheduled_at=timezone.now() + timedelta(days=2),
                        mode="VIDEO",
                        status=Interview.Status.SCHEDULED,
                    )

        self.stdout.write(
            self.style.SUCCESS(
                f"Demo seed complete! Candidates={Candidate.objects.count()}, "
                f"Skills={SkillTaxonomy.objects.count()}, Users={User.objects.count()}"
            )
        )

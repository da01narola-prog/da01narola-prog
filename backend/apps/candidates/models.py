from django.conf import settings
from django.db import models
from django.utils import timezone


class CandidateSource(models.Model):
    class SourceType(models.TextChoices):
        WHATSAPP = "WHATSAPP", "WhatsApp Business"
        MANUAL_UPLOAD = "MANUAL_UPLOAD", "Manual Upload"
        EMAIL = "EMAIL", "Email"
        PORTAL = "PORTAL", "Job Portal"
        SEED = "SEED", "Demo Seed"

    name = models.CharField(max_length=120)
    source_type = models.CharField(max_length=30, choices=SourceType.choices, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self) -> str:
        return self.name


class HOD(models.Model):
    organization = models.ForeignKey(
        "accounts.Organization",
        on_delete=models.CASCADE,
        related_name="hods",
        null=True,
        blank=True,
    )
    name = models.CharField(max_length=150, db_index=True)
    designation = models.CharField(max_length=150, blank=True, help_text="e.g. Head - Production, CFO")
    department = models.CharField(max_length=120, db_index=True)
    reporting_manager = models.CharField(
        max_length=150, blank=True, help_text="Reporting manager conducting/overseeing interviews"
    )
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "HOD"
        verbose_name_plural = "HOD Master"

    def __str__(self) -> str:
        return f"{self.name} ({self.department})"


class Candidate(models.Model):
    class Classification(models.TextChoices):
        A_DIAMOND = "A_DIAMOND", "A - Diamond Industry Experience"
        B_JEWELLERY = "B_JEWELLERY", "B - Jewellery Industry Experience"
        C_BOTH = "C_BOTH", "C - Both Diamond & Jewellery Experience"
        D_KNOWLEDGE = "D_KNOWLEDGE", "D - Diamond Knowledge / Certification"
        E_POTENTIAL = "E_POTENTIAL", "E - Potentially Relevant (HR Verify)"
        F_NON_RELEVANT = "F_NON_RELEVANT", "F - Non-Relevant"

    class HRStatus(models.TextChoices):
        PENDING_PROCESSING = "PENDING_PROCESSING", "Pending Processing"
        NEW = "NEW", "New"
        SCREENED = "SCREENED", "Screened"
        UNDER_REVIEW = "UNDER_REVIEW", "Under Review"
        SHORTLISTED = "SHORTLISTED", "Shortlisted"
        INTERVIEW_SCHEDULED = "INTERVIEW_SCHEDULED", "Interview Scheduled"
        OFFERED = "OFFERED", "Offered"
        HIRED = "HIRED", "Hired"
        REJECTED = "REJECTED", "Rejected"
        ARCHIVED = "ARCHIVED", "Archived"

    organization = models.ForeignKey(
        "accounts.Organization",
        on_delete=models.CASCADE,
        related_name="candidates",
        null=True,
        blank=True,
    )
    candidate_code = models.CharField(max_length=32, unique=True, blank=True)
    full_name = models.CharField(max_length=255, db_index=True)
    phone = models.CharField(max_length=40, blank=True, db_index=True)
    email = models.EmailField(blank=True, db_index=True)
    location = models.CharField(max_length=150, blank=True, db_index=True)
    current_company = models.CharField(max_length=255, blank=True, db_index=True)
    current_designation = models.CharField(max_length=255, blank=True, db_index=True)
    manual_designation = models.CharField(max_length=255, blank=True, db_index=True)
    assigned_hod = models.ForeignKey(
        HOD, on_delete=models.SET_NULL, null=True, blank=True, related_name="candidates"
    )

    total_experience_years = models.FloatField(default=0.0)
    diamond_experience_years = models.FloatField(default=0.0)
    jewellery_experience_years = models.FloatField(default=0.0)

    classification = models.CharField(
        max_length=25, choices=Classification.choices, default=Classification.E_POTENTIAL, db_index=True
    )
    hr_override_classification = models.CharField(
        max_length=25, choices=Classification.choices, null=True, blank=True
    )
    classification_reason = models.TextField(blank=True)

    ai_screening_score = models.FloatField(default=0.0, db_index=True)
    diamond_relevance_score = models.FloatField(default=0.0)
    jewellery_relevance_score = models.FloatField(default=0.0)
    screening_confidence = models.FloatField(default=0.0)
    hr_review_recommendation = models.CharField(max_length=255, blank=True)

    hr_status = models.CharField(
        max_length=30, choices=HRStatus.choices, default=HRStatus.NEW, db_index=True
    )
    source = models.ForeignKey(
        CandidateSource, on_delete=models.SET_NULL, null=True, blank=True, related_name="candidates"
    )

    # Recruitment & interview detail fields
    qualification = models.CharField(max_length=200, blank=True)
    candidate_type = models.CharField(max_length=60, blank=True)
    current_ctc = models.CharField(max_length=80, blank=True)
    expected_ctc = models.CharField(max_length=80, blank=True)
    notice_period = models.CharField(max_length=80, blank=True)
    shortlisted_at = models.DateTimeField(null=True, blank=True)
    interview_scheduled_at = models.DateTimeField(null=True, blank=True)
    interview_rating = models.PositiveSmallIntegerField(null=True, blank=True)
    interview_decision = models.CharField(max_length=60, blank=True)
    interview_remark = models.TextField(blank=True)
    hr_round_at = models.DateTimeField(null=True, blank=True)
    hr_round_by = models.CharField(max_length=150, blank=True)
    hr_round_decision = models.CharField(max_length=60, blank=True)
    offer_ctc = models.CharField(max_length=80, blank=True)
    joining_date_text = models.CharField(max_length=80, blank=True)
    hr_round_notes = models.TextField(blank=True)

    is_deleted = models.BooleanField(default=False, db_index=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-ai_screening_score", "-created_at"]

    def save(self, *args, **kwargs):
        is_new = self.pk is None
        super().save(*args, **kwargs)
        if is_new and not self.candidate_code:
            self.candidate_code = f"DTI-{timezone.now().year}-{self.pk:04d}"
            Candidate.objects.filter(pk=self.pk).update(candidate_code=self.candidate_code)

    @property
    def effective_classification(self) -> str:
        return self.hr_override_classification or self.classification

    def __str__(self) -> str:
        return f"{self.candidate_code or self.pk} - {self.full_name}"


class Resume(models.Model):
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="resumes")
    organization = models.ForeignKey(
        "accounts.Organization", on_delete=models.CASCADE, null=True, blank=True
    )
    original_filename = models.CharField(max_length=255)
    stored_path = models.CharField(max_length=500, help_text="Relative path inside PROTECTED_RESUME_DIR")
    file_content = models.BinaryField(null=True, blank=True, help_text="Database copy for ephemeral cloud hosts")
    file_hash = models.CharField(max_length=64, db_index=True)
    file_size_bytes = models.PositiveIntegerField(default=0)
    mime_type = models.CharField(max_length=120, blank=True)
    extracted_text = models.TextField(blank=True)
    extraction_method = models.CharField(max_length=40, default="PYMUPDF")
    ocr_used = models.BooleanField(default=False)
    page_count = models.PositiveIntegerField(default=1)
    is_primary = models.BooleanField(default=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at"]

    def __str__(self) -> str:
        return f"{self.original_filename} ({self.candidate.full_name})"


class EmploymentHistory(models.Model):
    class IndustryType(models.TextChoices):
        DIAMOND = "DIAMOND", "Diamond"
        JEWELLERY = "JEWELLERY", "Jewellery"
        BOTH = "BOTH", "Both"
        OTHER = "OTHER", "Other"

    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="employment_history")
    company_name = models.CharField(max_length=255)
    designation = models.CharField(max_length=255, blank=True)
    start_date_text = models.CharField(max_length=60, blank=True)
    end_date_text = models.CharField(max_length=60, blank=True)
    duration_months = models.PositiveIntegerField(default=0)
    is_current = models.BooleanField(default=False)
    industry_type = models.CharField(max_length=20, choices=IndustryType.choices, default=IndustryType.OTHER)
    responsibilities = models.TextField(blank=True)
    verified_diamond_context = models.BooleanField(default=False)
    verified_jewellery_context = models.BooleanField(default=False)

    class Meta:
        ordering = ["-is_current", "-id"]


class Education(models.Model):
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="education")
    institution = models.CharField(max_length=255)
    degree = models.CharField(max_length=200, blank=True)
    field_of_study = models.CharField(max_length=200, blank=True)
    graduation_year = models.CharField(max_length=20, blank=True)


class CandidateSkill(models.Model):
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="skills")
    taxonomy_skill = models.ForeignKey(
        "taxonomy.SkillTaxonomy", on_delete=models.SET_NULL, null=True, blank=True
    )
    skill_name = models.CharField(max_length=120, db_index=True)
    category = models.CharField(max_length=20, default="GENERAL")
    proficiency = models.CharField(max_length=50, blank=True, default="Detected")
    evidence_snippet = models.TextField(blank=True)


class Certification(models.Model):
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="certifications")
    name = models.CharField(max_length=255)
    issuing_body = models.CharField(max_length=150, blank=True)
    year = models.CharField(max_length=20, blank=True)
    credential_id = models.CharField(max_length=120, blank=True)
    is_industry_recognized = models.BooleanField(default=True)


class ScreeningResult(models.Model):
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="screening_results")
    resume = models.ForeignKey(Resume, on_delete=models.SET_NULL, null=True, blank=True)
    model_used = models.CharField(max_length=100, default="deterministic-v1")
    analysis_mode = models.CharField(max_length=40, default="DETERMINISTIC_ENGINE")
    total_score = models.FloatField(default=0.0)
    diamond_score = models.FloatField(default=0.0)
    jewellery_score = models.FloatField(default=0.0)

    experience_points = models.FloatField(default=0.0)
    skills_points = models.FloatField(default=0.0)
    responsibilities_points = models.FloatField(default=0.0)
    certifications_points = models.FloatField(default=0.0)
    achievements_points = models.FloatField(default=0.0)

    classification = models.CharField(max_length=25)
    confidence_score = models.FloatField(default=0.0)
    evidence = models.JSONField(default=list)
    missing_information = models.JSONField(default=list)
    extracted_summary = models.TextField(blank=True)
    raw_structured_output = models.JSONField(default=dict)

    prompt_injection_detected = models.BooleanField(default=False)
    prompt_injection_notes = models.TextField(blank=True)

    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    override_reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class HRNote(models.Model):
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="notes")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    note = models.TextField()
    is_pinned = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_pinned", "-created_at"]


class Interview(models.Model):
    class Stage(models.TextChoices):
        HR_SCREEN = "HR_SCREEN", "HR Initial Screen"
        TECHNICAL_GEMOLOGY = "TECHNICAL_GEMOLOGY", "Technical / Gemology Assessment"
        OPERATIONS_ROUND = "OPERATIONS_ROUND", "Operations & Bench Test"
        FINAL_LEADERSHIP = "FINAL_LEADERSHIP", "Final Leadership Round"

    class Status(models.TextChoices):
        SCHEDULED = "SCHEDULED", "Scheduled"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"
        NO_SHOW = "NO_SHOW", "No Show"

    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="interviews")
    interviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    hod = models.ForeignKey(
        HOD, on_delete=models.SET_NULL, null=True, blank=True, related_name="interviews"
    )
    stage = models.CharField(max_length=30, choices=Stage.choices, default=Stage.HR_SCREEN)
    scheduled_at = models.DateTimeField()
    mode = models.CharField(max_length=30, default="VIDEO")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SCHEDULED)
    feedback = models.TextField(blank=True)
    rating = models.PositiveSmallIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["scheduled_at"]


class ConsentRecord(models.Model):
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, related_name="consent_records")
    consent_given = models.BooleanField(default=True)
    consent_source = models.CharField(max_length=80, default="WhatsApp / Direct Application")
    retention_expires_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)
    recorded_at = models.DateTimeField(auto_now_add=True)


class AuditLog(models.Model):
    organization = models.ForeignKey(
        "accounts.Organization", on_delete=models.CASCADE, null=True, blank=True
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    action = models.CharField(max_length=100, db_index=True)
    target_type = models.CharField(max_length=80, blank=True)
    target_id = models.CharField(max_length=80, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    details = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]


class JobDescription(models.Model):
    organization = models.ForeignKey(
        "accounts.Organization", on_delete=models.CASCADE, null=True, blank=True
    )
    title = models.CharField(max_length=255)
    department = models.CharField(max_length=120, blank=True)
    location = models.CharField(max_length=120, blank=True)
    raw_text = models.TextField()
    extracted_requirements = models.JSONField(default=dict)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class Notification(models.Model):
    organization = models.ForeignKey(
        "accounts.Organization", on_delete=models.CASCADE, null=True, blank=True
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    level = models.CharField(max_length=20, default="INFO")
    candidate = models.ForeignKey(Candidate, on_delete=models.CASCADE, null=True, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

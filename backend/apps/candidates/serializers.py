from rest_framework import serializers
from .models import (
    AuditLog,
    Candidate,
    CandidateSkill,
    CandidateSource,
    Certification,
    ConsentRecord,
    Education,
    EmploymentHistory,
    HOD,
    HRNote,
    Interview,
    JobDescription,
    Notification,
    Resume,
    ScreeningResult,
)


class CandidateSourceSerializer(serializers.ModelSerializer):
    class Meta:
        model = CandidateSource
        fields = ["id", "name", "source_type", "description", "is_active"]


class EmploymentHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = EmploymentHistory
        fields = [
            "id",
            "company_name",
            "designation",
            "start_date_text",
            "end_date_text",
            "duration_months",
            "is_current",
            "industry_type",
            "responsibilities",
            "verified_diamond_context",
            "verified_jewellery_context",
        ]


class EducationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Education
        fields = ["id", "institution", "degree", "field_of_study", "graduation_year"]


class CandidateSkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = CandidateSkill
        fields = ["id", "taxonomy_skill", "skill_name", "category", "proficiency", "evidence_snippet"]


class CertificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certification
        fields = ["id", "name", "issuing_body", "year", "credential_id", "is_industry_recognized"]


class ScreeningResultSerializer(serializers.ModelSerializer):
    reviewed_by_name = serializers.CharField(source="reviewed_by.username", read_only=True)

    class Meta:
        model = ScreeningResult
        fields = [
            "id",
            "resume",
            "model_used",
            "analysis_mode",
            "total_score",
            "diamond_score",
            "jewellery_score",
            "experience_points",
            "skills_points",
            "responsibilities_points",
            "certifications_points",
            "achievements_points",
            "classification",
            "confidence_score",
            "evidence",
            "missing_information",
            "extracted_summary",
            "prompt_injection_detected",
            "prompt_injection_notes",
            "reviewed_by_name",
            "override_reason",
            "created_at",
        ]


class ResumeSerializer(serializers.ModelSerializer):
    download_url = serializers.SerializerMethodField()
    preview_url = serializers.SerializerMethodField()

    class Meta:
        model = Resume
        fields = [
            "id",
            "original_filename",
            "file_size_bytes",
            "mime_type",
            "extracted_text",
            "extraction_method",
            "ocr_used",
            "page_count",
            "is_primary",
            "uploaded_at",
            "download_url",
            "preview_url",
        ]

    def get_download_url(self, obj):
        return f"/api/candidates/list/{obj.candidate_id}/resumes/{obj.id}/download/"

    def get_preview_url(self, obj):
        return f"/api/candidates/list/{obj.candidate_id}/resumes/{obj.id}/preview/"


class HRNoteSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source="author.username", read_only=True)

    class Meta:
        model = HRNote
        fields = ["id", "candidate", "author", "author_name", "note", "is_pinned", "created_at"]
        read_only_fields = ["id", "candidate", "author", "created_at"]


class HODSerializer(serializers.ModelSerializer):
    open_count = serializers.IntegerField(read_only=True, default=0)
    in_progress_count = serializers.IntegerField(read_only=True, default=0)
    hired_count = serializers.IntegerField(read_only=True, default=0)
    total_candidates = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = HOD
        fields = [
            "id",
            "name",
            "designation",
            "department",
            "reporting_manager",
            "email",
            "phone",
            "is_active",
            "open_count",
            "in_progress_count",
            "hired_count",
            "total_candidates",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class InterviewSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True)
    candidate_code = serializers.CharField(source="candidate.candidate_code", read_only=True)
    interviewer_name = serializers.CharField(source="interviewer.username", read_only=True)
    hod_name = serializers.CharField(source="hod.name", read_only=True)
    hod_department = serializers.CharField(source="hod.department", read_only=True)
    hod_reporting_manager = serializers.CharField(source="hod.reporting_manager", read_only=True)

    class Meta:
        model = Interview
        fields = [
            "id",
            "candidate",
            "candidate_name",
            "candidate_code",
            "interviewer",
            "interviewer_name",
            "hod",
            "hod_name",
            "hod_department",
            "hod_reporting_manager",
            "stage",
            "scheduled_at",
            "mode",
            "status",
            "feedback",
            "rating",
            "created_at",
        ]


class ConsentRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConsentRecord
        fields = ["id", "consent_given", "consent_source", "retention_expires_at", "notes", "recorded_at"]


class CandidateListSerializer(serializers.ModelSerializer):
    source_name = serializers.CharField(source="source.name", read_only=True)
    source_type = serializers.CharField(source="source.source_type", read_only=True)
    effective_classification = serializers.CharField(read_only=True)
    assigned_hod_name = serializers.CharField(source="assigned_hod.name", read_only=True)
    assigned_hod_designation = serializers.CharField(source="assigned_hod.designation", read_only=True)
    assigned_hod_department = serializers.CharField(source="assigned_hod.department", read_only=True)
    assigned_hod_reporting_manager = serializers.CharField(source="assigned_hod.reporting_manager", read_only=True)
    skills_list = serializers.SerializerMethodField()
    certifications_list = serializers.SerializerMethodField()
    primary_resume_id = serializers.SerializerMethodField()
    primary_resume_filename = serializers.SerializerMethodField()

    class Meta:
        model = Candidate
        fields = [
            "id",
            "candidate_code",
            "full_name",
            "phone",
            "email",
            "location",
            "current_company",
            "current_designation",
            "manual_designation",
            "assigned_hod",
            "assigned_hod_name",
            "assigned_hod_designation",
            "assigned_hod_department",
            "assigned_hod_reporting_manager",
            "total_experience_years",
            "diamond_experience_years",
            "jewellery_experience_years",
            "classification",
            "hr_override_classification",
            "effective_classification",
            "classification_reason",
            "ai_screening_score",
            "diamond_relevance_score",
            "jewellery_relevance_score",
            "screening_confidence",
            "hr_review_recommendation",
            "hr_status",
            "source_name",
            "source_type",
            "skills_list",
            "certifications_list",
            "primary_resume_id",
            "primary_resume_filename",
            "created_at",
            "updated_at",
        ]

    def get_skills_list(self, obj):
        return [s.skill_name for s in obj.skills.all()[:12]]

    def get_certifications_list(self, obj):
        return [c.name for c in obj.certifications.all()]

    def get_primary_resume_id(self, obj):
        r = next((x for x in obj.resumes.all() if x.is_primary), None) or (
            obj.resumes.all()[0] if obj.resumes.all() else None
        )
        return r.id if r else None

    def get_primary_resume_filename(self, obj):
        r = next((x for x in obj.resumes.all() if x.is_primary), None) or (
            obj.resumes.all()[0] if obj.resumes.all() else None
        )
        return r.original_filename if r else None


class CandidateDetailSerializer(CandidateListSerializer):
    employment_history = EmploymentHistorySerializer(many=True, read_only=True)
    education = EducationSerializer(many=True, read_only=True)
    skills = CandidateSkillSerializer(many=True, read_only=True)
    certifications = CertificationSerializer(many=True, read_only=True)
    resumes = ResumeSerializer(many=True, read_only=True)
    screening_results = ScreeningResultSerializer(many=True, read_only=True)
    notes = HRNoteSerializer(many=True, read_only=True)
    interviews = InterviewSerializer(many=True, read_only=True)
    consent_records = ConsentRecordSerializer(many=True, read_only=True)
    whatsapp_messages = serializers.SerializerMethodField()

    class Meta(CandidateListSerializer.Meta):
        fields = CandidateListSerializer.Meta.fields + [
            "employment_history",
            "education",
            "skills",
            "certifications",
            "resumes",
            "screening_results",
            "notes",
            "interviews",
            "consent_records",
            "whatsapp_messages",
        ]

    def get_whatsapp_messages(self, obj):
        return [
            {
                "id": m.id,
                "wa_message_id": m.wa_message_id,
                "sender_phone": m.sender_phone,
                "sender_name": m.sender_name,
                "caption": m.caption,
                "original_filename": m.original_filename,
                "processing_status": m.processing_status,
                "is_mock": m.is_mock,
                "received_at": m.received_at,
            }
            for m in obj.whatsapp_messages.all()
        ]


class JobDescriptionSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source="created_by.username", read_only=True)

    class Meta:
        model = JobDescription
        fields = [
            "id",
            "title",
            "department",
            "location",
            "raw_text",
            "extracted_requirements",
            "created_by_name",
            "created_at",
        ]
        read_only_fields = ["id", "extracted_requirements", "created_at"]


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "title", "message", "level", "candidate", "is_read", "created_at"]


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.username", read_only=True)

    class Meta:
        model = AuditLog
        fields = ["id", "actor_name", "action", "target_type", "target_id", "ip_address", "details", "created_at"]

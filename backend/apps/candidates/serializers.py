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
    qualification_display = serializers.SerializerMethodField()
    candidate_type_display = serializers.SerializerMethodField()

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
            "qualification",
            "qualification_display",
            "candidate_type",
            "candidate_type_display",
            "current_ctc",
            "expected_ctc",
            "notice_period",
            "shortlisted_at",
            "interview_scheduled_at",
            "interview_rating",
            "interview_decision",
            "interview_remark",
            "hr_round_at",
            "hr_round_by",
            "hr_round_decision",
            "offer_ctc",
            "joining_date_text",
            "hr_round_notes",
            "skills_list",
            "certifications_list",
            "primary_resume_id",
            "primary_resume_filename",
            "created_at",
            "updated_at",
        ]

    def get_skills_list(self, obj):
        return [s.skill_name for s in obj.skills.all()]

    def get_qualification_display(self, obj):
        if obj.qualification:
            return obj.qualification
        edu = obj.education.all()
        if edu:
            first = edu[0]
            return " · ".join(x for x in [first.degree, first.field_of_study] if x) or first.institution
        return ""

    def get_candidate_type_display(self, obj):
        if obj.candidate_type:
            return obj.candidate_type
        return "Fresher" if (obj.total_experience_years or 0) <= 0.5 else "Experienced"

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
    history = serializers.SerializerMethodField()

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
            "history",
        ]

    def get_history(self, obj):
        items = []
        logs = (
            AuditLog.objects.filter(target_type="Candidate", target_id=str(obj.id))
            .select_related("actor")
            .order_by("-created_at")[:30]
        )
        for log in logs:
            actor = log.actor.username if log.actor else "System"
            d = log.details or {}
            if log.action == "STATUS_UPDATED":
                text = f"Status changed from {d.get('from', '—')} to {d.get('to', '—')} by {actor}"
            elif log.action == "CANDIDATE_DETAILS_UPDATED":
                changed = ", ".join(d.get("fields", [])) or "details"
                text = f"Updated {changed} by {actor}"
            elif log.action == "HR_ASSIGNMENT_UPDATED":
                parts = []
                if d.get("assigned_hod"):
                    parts.append(f"HOD {d['assigned_hod']}")
                if "manual_designation" in d:
                    parts.append(f"Designation '{d['manual_designation']}'")
                text = f"Assigned {' · '.join(parts) or 'HR fields'} by {actor}"
            elif log.action == "CANDIDATE_REOPENED":
                text = f"Candidate reopened by {actor}"
            elif log.action == "CLASSIFICATION_OVERRIDDEN":
                text = f"Classification set to {d.get('new_classification')} by {actor}"
            else:
                text = f"{log.action.replace('_', ' ').title()} by {actor}"
            items.append({"timestamp": log.created_at, "text": text, "action": log.action})

        if obj.hr_round_at:
            hr_actor = obj.hr_round_by or "HR"
            hr_dec = obj.hr_round_decision or obj.hr_status
            items.append({
                "timestamp": obj.hr_round_at,
                "text": f"HR round by {hr_actor} · {hr_dec}",
                "action": "HR_ROUND",
            })
        if obj.interview_scheduled_at:
            hod_name = obj.assigned_hod.name if obj.assigned_hod else "Panel"
            dec = obj.interview_decision or "Scheduled"
            rating_txt = f" · {obj.interview_rating}/5" if obj.interview_rating else ""
            items.append({
                "timestamp": obj.interview_scheduled_at,
                "text": f"Interview by {hod_name} · {dec}{rating_txt}",
                "action": "INTERVIEW",
            })
        if obj.shortlisted_at:
            dept = obj.assigned_hod.department if obj.assigned_hod else "Screening"
            hod_txt = f" · HOD {obj.assigned_hod.name}" if obj.assigned_hod else ""
            items.append({
                "timestamp": obj.shortlisted_at,
                "text": f"Shortlisted for {dept}{hod_txt}",
                "action": "SHORTLISTED",
            })
        items.append({
            "timestamp": obj.created_at,
            "text": f"Received on portal via {obj.source.name if obj.source else 'Portal'}",
            "action": "PORTAL_RECEIVED",
        })
        items.sort(key=lambda x: x["timestamp"], reverse=True)
        return items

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

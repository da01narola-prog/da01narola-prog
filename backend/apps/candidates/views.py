import csv
import io
import mimetypes
from datetime import timedelta

from django.db.models import Avg, Count, Q
from django.db.models.functions import TruncMonth
from django.http import FileResponse, HttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django_filters import rest_framework as df_filters
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from rest_framework import filters, generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminOrHRManager, IsRecruiterOrAbove
from apps.screening.jd_matcher import extract_jd_requirements, match_candidates_to_jd
from apps.screening.parser import get_protected_resume_abs_path
from apps.screening.pipeline import ingest_and_screen_resume, rescreen_existing_candidate
from apps.taxonomy.models import SkillTaxonomy
from .models import (
    AuditLog,
    Candidate,
    CandidateSkill,
    HOD,
    HRNote,
    Interview,
    JobDescription,
    Notification,
    Resume,
)
from .serializers import (
    AuditLogSerializer,
    CandidateDetailSerializer,
    CandidateListSerializer,
    HODSerializer,
    HRNoteSerializer,
    InterviewSerializer,
    JobDescriptionSerializer,
    NotificationSerializer,
)


def _client_ip(request):
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    return xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR")


class CandidateFilterSet(df_filters.FilterSet):
    min_diamond_exp = df_filters.NumberFilter(field_name="diamond_experience_years", lookup_expr="gte")
    min_jewellery_exp = df_filters.NumberFilter(field_name="jewellery_experience_years", lookup_expr="gte")
    min_total_exp = df_filters.NumberFilter(field_name="total_experience_years", lookup_expr="gte")
    max_total_exp = df_filters.NumberFilter(field_name="total_experience_years", lookup_expr="lte")
    min_score = df_filters.NumberFilter(field_name="ai_screening_score", lookup_expr="gte")
    max_score = df_filters.NumberFilter(field_name="ai_screening_score", lookup_expr="lte")
    location = df_filters.CharFilter(field_name="location", lookup_expr="icontains")
    company = df_filters.CharFilter(field_name="current_company", lookup_expr="icontains")
    designation = df_filters.CharFilter(field_name="current_designation", lookup_expr="icontains")
    skill = df_filters.CharFilter(field_name="skills__skill_name", lookup_expr="icontains")
    certification = df_filters.CharFilter(field_name="certifications__name", lookup_expr="icontains")
    source_type = df_filters.CharFilter(field_name="source__source_type", lookup_expr="iexact")
    classification = df_filters.CharFilter(method="filter_effective_classification")
    hr_status = df_filters.CharFilter(field_name="hr_status", lookup_expr="iexact")
    hod = df_filters.NumberFilter(field_name="assigned_hod_id")

    class Meta:
        model = Candidate
        fields = [
            "classification",
            "hr_status",
            "hod",
            "min_diamond_exp",
            "min_jewellery_exp",
            "min_total_exp",
            "max_total_exp",
            "min_score",
            "max_score",
            "location",
            "company",
            "designation",
            "skill",
            "certification",
            "source_type",
        ]

    def filter_effective_classification(self, queryset, name, value):
        if not value:
            return queryset
        vals = [v.strip() for v in value.split(",") if v.strip()]
        return queryset.filter(
            Q(hr_override_classification__in=vals)
            | (Q(hr_override_classification__isnull=True) & Q(classification__in=vals))
        )


def _apply_candidate_filters(request, qs):
    """Reusable filtering helper shared by CandidateViewSet, DashboardAnalyticsView, and ExcelExport."""
    f = CandidateFilterSet(request.GET, queryset=qs)
    qs = f.qs
    search = request.GET.get("search", "").strip()
    if search:
        qs = qs.filter(
            Q(full_name__icontains=search)
            | Q(candidate_code__icontains=search)
            | Q(email__icontains=search)
            | Q(phone__icontains=search)
            | Q(location__icontains=search)
            | Q(current_company__icontains=search)
            | Q(current_designation__icontains=search)
            | Q(skills__skill_name__icontains=search)
            | Q(certifications__name__icontains=search)
        )
    return qs.distinct()


class CandidateViewSet(viewsets.ModelViewSet):
    permission_classes = [IsRecruiterOrAbove]
    filterset_class = CandidateFilterSet
    search_fields = [
        "full_name",
        "candidate_code",
        "email",
        "phone",
        "location",
        "current_company",
        "current_designation",
        "skills__skill_name",
    ]
    ordering_fields = [
        "ai_screening_score",
        "total_experience_years",
        "diamond_experience_years",
        "jewellery_experience_years",
        "screening_confidence",
        "created_at",
        "full_name",
    ]

    def get_queryset(self):
        return (
            Candidate.objects.filter(is_deleted=False)
            .select_related("source", "organization", "assigned_hod")
            .prefetch_related("skills", "certifications", "resumes", "education")
            .distinct()
        )

    def get_serializer_class(self):
        if self.action == "retrieve":
            return CandidateDetailSerializer
        return CandidateListSerializer

    @action(detail=False, methods=["post"], parser_classes=[MultiPartParser, FormParser])
    def upload(self, request):
        files = request.FILES.getlist("files") or (
            [request.FILES["file"]] if "file" in request.FILES else []
        )
        if not files:
            return Response({"detail": "No resume file provided."}, status=status.HTTP_400_BAD_REQUEST)

        created = []
        errors = []
        for f in files:
            try:
                cand = ingest_and_screen_resume(
                    filename=f.name,
                    content_bytes=f.read(),
                    source_type=request.data.get("source_type", "MANUAL_UPLOAD"),
                    uploaded_by=request.user,
                    organization=getattr(request.user, "organization", None),
                )
                created.append(CandidateListSerializer(cand).data)
            except Exception as exc:
                errors.append({"filename": f.name, "error": str(exc)})

        code = status.HTTP_201_CREATED if created else status.HTTP_400_BAD_REQUEST
        payload = {"created": created, "errors": errors}
        if errors and not created:
            payload["detail"] = "; ".join(f"{e['filename']}: {e['error']}" for e in errors)
        return Response(payload, status=code)

    @action(detail=True, methods=["post"])
    def rescreen(self, request, pk=None):
        cand = self.get_object()
        try:
            updated = rescreen_existing_candidate(cand, actor=request.user)
            return Response(CandidateDetailSerializer(updated).data)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=["post"])
    def override_classification(self, request, pk=None):
        cand = self.get_object()
        new_cls = request.data.get("classification")
        reason = request.data.get("reason", "").strip()
        valid_choices = dict(Candidate.Classification.choices)
        if new_cls not in valid_choices:
            return Response({"detail": "Invalid classification value."}, status=status.HTTP_400_BAD_REQUEST)
        cand.hr_override_classification = new_cls
        if reason:
            cand.classification_reason = f"[HR Override by {request.user.username}]: {reason}"
        cand.save()
        AuditLog.objects.create(
            organization=cand.organization,
            actor=request.user,
            action="CLASSIFICATION_OVERRIDDEN",
            target_type="Candidate",
            target_id=str(cand.id),
            ip_address=_client_ip(request),
            details={"new_classification": new_cls, "reason": reason},
        )
        return Response(CandidateDetailSerializer(cand).data)

    @action(detail=True, methods=["post"])
    def update_status(self, request, pk=None):
        cand = self.get_object()
        new_status = request.data.get("hr_status")
        if new_status not in dict(Candidate.HRStatus.choices):
            return Response({"detail": "Invalid HR status."}, status=status.HTTP_400_BAD_REQUEST)
        old_status = cand.hr_status
        cand.hr_status = new_status
        update_fields = ["hr_status", "updated_at"]
        now = timezone.now()
        if new_status == Candidate.HRStatus.SHORTLISTED and not cand.shortlisted_at:
            cand.shortlisted_at = now
            update_fields.append("shortlisted_at")
        elif new_status == Candidate.HRStatus.INTERVIEW_SCHEDULED and not cand.interview_scheduled_at:
            cand.interview_scheduled_at = now
            update_fields.append("interview_scheduled_at")
        elif new_status in (Candidate.HRStatus.OFFERED, Candidate.HRStatus.HIRED) and not cand.hr_round_at:
            cand.hr_round_at = now
            update_fields.append("hr_round_at")
        cand.save(update_fields=update_fields)
        AuditLog.objects.create(
            organization=cand.organization,
            actor=request.user,
            action="STATUS_UPDATED",
            target_type="Candidate",
            target_id=str(cand.id),
            ip_address=_client_ip(request),
            details={"from": old_status, "to": new_status},
        )
        return Response({"id": cand.id, "hr_status": cand.hr_status})

    def _apply_candidate_updates(self, cand, data, actor, ip_address):
        """Shared helper to update editable candidate fields, skills, and interview/HR round details."""
        text_fields = {
            "full_name": 255,
            "phone": 40,
            "email": 254,
            "location": 150,
            "current_company": 255,
            "current_designation": 255,
            "manual_designation": 255,
            "qualification": 200,
            "candidate_type": 60,
            "current_ctc": 80,
            "expected_ctc": 80,
            "notice_period": 80,
            "interview_decision": 60,
            "interview_remark": None,
            "hr_round_by": 150,
            "hr_round_decision": 60,
            "offer_ctc": 80,
            "joining_date_text": 80,
            "hr_round_notes": None,
        }
        updated_fields = ["updated_at"]
        changed_labels = []

        for field, max_len in text_fields.items():
            if field in data:
                val = (data.get(field) or "").strip()
                if field == "full_name" and not val:
                    raise ValueError("Candidate name cannot be empty.")
                if max_len:
                    val = val[:max_len]
                setattr(cand, field, val)
                updated_fields.append(field)
                changed_labels.append(field.replace("_", " "))

        if "interview_rating" in data:
            raw_rating = data.get("interview_rating")
            if raw_rating in (None, "", 0, "0"):
                cand.interview_rating = None
            else:
                try:
                    rating_val = max(1, min(5, int(raw_rating)))
                except (TypeError, ValueError):
                    raise ValueError("Interview rating must be between 1 and 5.")
                cand.interview_rating = rating_val
            updated_fields.append("interview_rating")
            changed_labels.append("interview rating")

        for dt_field in ("shortlisted_at", "interview_scheduled_at", "hr_round_at"):
            if dt_field in data:
                raw_dt = data.get(dt_field)
                if not raw_dt:
                    setattr(cand, dt_field, None)
                else:
                    parsed = parse_datetime(str(raw_dt))
                    if parsed is None:
                        raise ValueError(f"Invalid datetime format for {dt_field}.")
                    if timezone.is_naive(parsed):
                        parsed = timezone.make_aware(parsed, timezone.get_current_timezone())
                    setattr(cand, dt_field, parsed)
                updated_fields.append(dt_field)
                changed_labels.append(dt_field.replace("_", " "))

        if "assigned_hod" in data:
            hod_id = data.get("assigned_hod")
            if hod_id in (None, "", 0, "0"):
                cand.assigned_hod = None
            else:
                hod_obj = HOD.objects.filter(id=hod_id).first()
                if not hod_obj:
                    raise LookupError("Selected HOD not found.")
                cand.assigned_hod = hod_obj
            updated_fields.append("assigned_hod")
            changed_labels.append("HOD")

        if "hr_status" in data and data.get("hr_status"):
            new_status = data.get("hr_status")
            if new_status not in dict(Candidate.HRStatus.choices):
                raise ValueError("Invalid HR status.")
            cand.hr_status = new_status
            updated_fields.append("hr_status")
            changed_labels.append("status")

        if len(updated_fields) > 1:
            cand.save(update_fields=list(dict.fromkeys(updated_fields)))

        if "skills" in data:
            raw_skills = data.get("skills")
            if isinstance(raw_skills, str):
                skill_names = [s.strip() for s in raw_skills.split(",") if s.strip()]
            elif isinstance(raw_skills, list):
                skill_names = [str(s).strip() for s in raw_skills if str(s).strip()]
            else:
                raise ValueError("Skills must be a comma-separated string or list.")

            deduped = []
            seen = set()
            for name in skill_names:
                key = name.lower()
                if key not in seen:
                    seen.add(key)
                    deduped.append(name[:120])

            cand.skills.all().delete()
            taxonomy_map = {
                st.name.lower(): st for st in SkillTaxonomy.objects.filter(is_active=True)
            }
            for sname in deduped:
                tax = taxonomy_map.get(sname.lower())
                CandidateSkill.objects.create(
                    candidate=cand,
                    taxonomy_skill=tax,
                    skill_name=tax.name if tax else sname,
                    category=tax.category if tax else "GENERAL",
                    proficiency="HR Edited",
                )
            changed_labels.append("skills")

        if changed_labels:
            AuditLog.objects.create(
                organization=cand.organization,
                actor=actor,
                action="CANDIDATE_DETAILS_UPDATED",
                target_type="Candidate",
                target_id=str(cand.id),
                ip_address=ip_address,
                details={"fields": list(dict.fromkeys(changed_labels))},
            )
        return cand

    def partial_update(self, request, *args, **kwargs):
        cand = self.get_object()
        try:
            self._apply_candidate_updates(cand, request.data, request.user, _client_ip(request))
        except LookupError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        cand.refresh_from_db()
        return Response(CandidateDetailSerializer(cand).data)

    @action(detail=True, methods=["post"])
    def update_details(self, request, pk=None):
        """Updates editable candidate profile fields (name, contact no, skills, CTC, interview/HR round, etc.)."""
        cand = self.get_object()
        try:
            self._apply_candidate_updates(cand, request.data, request.user, _client_ip(request))
        except LookupError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_404_NOT_FOUND)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        cand.refresh_from_db()
        return Response(CandidateDetailSerializer(cand).data)

    @action(detail=True, methods=["post"])
    def reopen(self, request, pk=None):
        """Reopens a hired/rejected/archived candidate back to active review."""
        cand = self.get_object()
        old_status = cand.hr_status
        cand.hr_status = (
            Candidate.HRStatus.SHORTLISTED
            if cand.shortlisted_at
            else Candidate.HRStatus.UNDER_REVIEW
        )
        cand.save(update_fields=["hr_status", "updated_at"])
        AuditLog.objects.create(
            organization=cand.organization,
            actor=request.user,
            action="CANDIDATE_REOPENED",
            target_type="Candidate",
            target_id=str(cand.id),
            ip_address=_client_ip(request),
            details={"from": old_status, "to": cand.hr_status},
        )
        return Response(CandidateDetailSerializer(cand).data)

    @action(detail=True, methods=["post"])
    def assign_hr_fields(self, request, pk=None):
        """Updates manual_designation and/or assigned_hod (interviewer / department / reporting manager)."""
        cand = self.get_object()
        updated_fields = ["updated_at"]
        details = {}

        if "manual_designation" in request.data:
            cand.manual_designation = (request.data.get("manual_designation") or "").strip()[:255]
            updated_fields.append("manual_designation")
            details["manual_designation"] = cand.manual_designation

        if "assigned_hod" in request.data:
            hod_id = request.data.get("assigned_hod")
            if hod_id in (None, "", 0, "0"):
                cand.assigned_hod = None
            else:
                hod_obj = HOD.objects.filter(id=hod_id).first()
                if not hod_obj:
                    return Response({"detail": "Selected HOD not found."}, status=status.HTTP_404_NOT_FOUND)
                cand.assigned_hod = hod_obj
            updated_fields.append("assigned_hod")
            details["assigned_hod"] = cand.assigned_hod.name if cand.assigned_hod else None

        cand.save(update_fields=updated_fields)
        AuditLog.objects.create(
            organization=cand.organization,
            actor=request.user,
            action="HR_ASSIGNMENT_UPDATED",
            target_type="Candidate",
            target_id=str(cand.id),
            ip_address=_client_ip(request),
            details=details,
        )
        return Response(CandidateListSerializer(cand).data)

    @action(detail=False, methods=["post"])
    def bulk_action(self, request):
        ids = request.data.get("candidate_ids", [])
        action_type = request.data.get("action")
        if not ids:
            return Response({"detail": "No candidate IDs supplied."}, status=status.HTTP_400_BAD_REQUEST)
        qs = Candidate.objects.filter(id__in=ids, is_deleted=False)
        count = 0
        if action_type == "set_status":
            new_status = request.data.get("hr_status")
            if new_status not in dict(Candidate.HRStatus.choices):
                return Response({"detail": "Invalid status."}, status=status.HTTP_400_BAD_REQUEST)
            count = qs.update(hr_status=new_status)
        elif action_type == "soft_delete":
            count = qs.update(is_deleted=True, deleted_at=timezone.now())
        else:
            return Response({"detail": "Unsupported bulk action."}, status=status.HTTP_400_BAD_REQUEST)

        AuditLog.objects.create(
            organization=getattr(request.user, "organization", None),
            actor=request.user,
            action=f"BULK_{action_type.upper()}",
            target_type="Candidate",
            target_id=",".join(str(i) for i in ids[:20]),
            ip_address=_client_ip(request),
            details={"count": count},
        )
        return Response({"updated_count": count})

    @action(detail=True, methods=["post"])
    def notes(self, request, pk=None):
        cand = self.get_object()
        serializer = HRNoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(candidate=cand, author=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="soft-delete")
    def soft_delete(self, request, pk=None):
        """GDPR/Retention compliant candidate deletion workflow."""
        cand = self.get_object()
        cand.is_deleted = True
        cand.deleted_at = timezone.now()
        cand.save(update_fields=["is_deleted", "deleted_at"])
        AuditLog.objects.create(
            organization=cand.organization,
            actor=request.user,
            action="CANDIDATE_DELETED",
            target_type="Candidate",
            target_id=str(cand.id),
            ip_address=_client_ip(request),
            details={"candidate_code": cand.candidate_code, "reason": request.data.get("reason", "HR Deletion")},
        )
        return Response({"detail": "Candidate removed and audit logged."}, status=status.HTTP_200_OK)

    def _resolve_resume_bytes_and_mime(self, resume):
        """
        Resolves resume binary from protected disk storage, DB fallback (for ephemeral
        cloud filesystems like Render Free Tier), or builds a clean PDF from extracted_text
        if legacy binary was cleared.
        """
        abs_path = get_protected_resume_abs_path(resume.stored_path) if resume.stored_path else None
        if abs_path and abs_path.exists():
            mime, _ = mimetypes.guess_type(resume.original_filename)
            return abs_path.read_bytes(), (mime or resume.mime_type or "application/octet-stream"), resume.original_filename

        if resume.file_content:
            raw = bytes(resume.file_content)
            if abs_path:
                try:
                    abs_path.parent.mkdir(parents=True, exist_ok=True)
                    abs_path.write_bytes(raw)
                except OSError:
                    pass
            mime, _ = mimetypes.guess_type(resume.original_filename)
            return raw, (mime or resume.mime_type or "application/octet-stream"), resume.original_filename

        if resume.extracted_text:
            import pymupdf as fitz

            doc = fitz.open()
            page = doc.new_page(width=595, height=842)
            y = 48
            lines = [
                f"{resume.candidate.full_name} — {resume.original_filename}",
                "(Reconstructed from archived extracted text; original file was cleared on ephemeral host storage)",
                "",
            ] + resume.extracted_text.splitlines()
            for raw_line in lines:
                wrapped = [raw_line[i : i + 92] for i in range(0, len(raw_line), 92)] or [""]
                for ln in wrapped:
                    if y > 790:
                        page = doc.new_page(width=595, height=842)
                        y = 48
                    page.insert_text((42, y), ln, fontsize=9.5, fontname="helv")
                    y += 13
            pdf_bytes = doc.tobytes()
            doc.close()
            pdf_name = f"{resume.original_filename.rsplit('.', 1)[0]}.pdf"
            return pdf_bytes, "application/pdf", pdf_name

        return None, None, None

    @action(detail=True, methods=["get"], url_path=r"resumes/(?P<resume_id>\d+)/download")
    def download_resume(self, request, pk=None, resume_id=None):
        cand = self.get_object()
        resume = Resume.objects.filter(id=resume_id, candidate=cand).first()
        if not resume:
            return Response({"detail": "Resume not found."}, status=status.HTTP_404_NOT_FOUND)
        content_bytes, mime, filename = self._resolve_resume_bytes_and_mime(resume)
        if content_bytes is None:
            return Response({"detail": "Stored resume file missing on disk."}, status=status.HTTP_404_NOT_FOUND)
        AuditLog.objects.create(
            organization=cand.organization,
            actor=request.user,
            action="RESUME_DOWNLOADED",
            target_type="Resume",
            target_id=str(resume.id),
            ip_address=_client_ip(request),
            details={"filename": filename, "candidate_code": cand.candidate_code},
        )
        return FileResponse(
            io.BytesIO(content_bytes),
            as_attachment=True,
            filename=filename,
            content_type=mime or "application/octet-stream",
        )

    @action(detail=True, methods=["get"], url_path=r"resumes/(?P<resume_id>\d+)/preview")
    def preview_resume(self, request, pk=None, resume_id=None):
        cand = self.get_object()
        resume = Resume.objects.filter(id=resume_id, candidate=cand).first()
        if not resume:
            return Response({"detail": "Resume not found."}, status=status.HTTP_404_NOT_FOUND)
        content_bytes, mime, filename = self._resolve_resume_bytes_and_mime(resume)
        if content_bytes is None:
            return Response({"detail": "Stored resume file missing."}, status=status.HTTP_404_NOT_FOUND)
        resp = FileResponse(io.BytesIO(content_bytes), content_type=mime or "application/pdf")
        resp["Content-Disposition"] = f'inline; filename="{filename}"'
        return resp

    @action(detail=False, methods=["get"], url_path="export-excel")
    def export_excel(self, request):
        qs = _apply_candidate_filters(request, self.get_queryset())
        wb = Workbook()
        ws = wb.active
        ws.title = "Diamond Talent Candidates"

        headers = [
            "Candidate ID",
            "Full Name",
            "Phone",
            "Email",
            "Location",
            "Current Company",
            "Designation (AI)",
            "Manual Designation",
            "Assigned HOD",
            "Department",
            "Reporting Manager",
            "Total Exp (Yrs)",
            "Diamond Exp (Yrs)",
            "Jewellery Exp (Yrs)",
            "Classification",
            "AI Score",
            "Confidence (%)",
            "Skills",
            "Certifications",
            "HR Status",
            "Source",
            "Received Date",
        ]
        ws.append(headers)
        header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
        header_font = Font(color="F8FAFC", bold=True)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center")

        for c in qs:
            ws.append(
                [
                    c.candidate_code,
                    c.full_name,
                    c.phone,
                    c.email,
                    c.location,
                    c.current_company,
                    c.current_designation,
                    c.manual_designation,
                    c.assigned_hod.name if c.assigned_hod else "",
                    c.assigned_hod.department if c.assigned_hod else "",
                    c.assigned_hod.reporting_manager if c.assigned_hod else "",
                    c.total_experience_years,
                    c.diamond_experience_years,
                    c.jewellery_experience_years,
                    c.effective_classification,
                    c.ai_screening_score,
                    c.screening_confidence,
                    ", ".join(s.skill_name for s in c.skills.all()),
                    ", ".join(cert.name for cert in c.certifications.all()),
                    c.hr_status,
                    c.source.name if c.source else "",
                    c.created_at.strftime("%Y-%m-%d %H:%M"),
                ]
            )

        for col in ws.columns:
            max_len = max((len(str(cell.value or "")) for cell in col), default=12)
            ws.column_dimensions[col[0].column_letter].width = min(42, max(14, max_len + 3))

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        AuditLog.objects.create(
            organization=getattr(request.user, "organization", None),
            actor=request.user,
            action="CANDIDATES_EXPORTED_EXCEL",
            target_type="Candidate",
            target_id="bulk",
            ip_address=_client_ip(request),
            details={"exported_rows": qs.count()},
        )
        response = HttpResponse(
            buf.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        response["Content-Disposition"] = 'attachment; filename="diamond_talent_candidates.xlsx"'
        return response

    @action(detail=False, methods=["post"])
    def compare(self, request):
        ids = request.data.get("candidate_ids", [])
        if len(ids) < 2:
            return Response({"detail": "Select at least 2 candidates to compare."}, status=status.HTTP_400_BAD_REQUEST)
        candidates = (
            Candidate.objects.filter(id__in=ids, is_deleted=False)
            .prefetch_related("skills", "certifications", "employment_history", "education", "screening_results")
        )
        jd_text = request.data.get("job_description", "").strip()
        jd_scores = {}
        if jd_text:
            jd_res = match_candidates_to_jd(jd_text, limit=200)
            jd_scores = {m["candidate_id"]: m for m in jd_res["matches"]}

        rows = []
        for c in candidates:
            detail = CandidateDetailSerializer(c).data
            detail["jd_match"] = jd_scores.get(c.id)
            rows.append(detail)
        return Response({"candidates": rows})

    @action(detail=False, methods=["get"], url_path="compare-report")
    def compare_report(self, request):
        raw_ids = request.GET.get("ids", "")
        ids = [int(x) for x in raw_ids.split(",") if x.strip().isdigit()]
        candidates = Candidate.objects.filter(id__in=ids, is_deleted=False).prefetch_related(
            "skills", "certifications", "employment_history"
        )
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "Candidate ID",
                "Name",
                "Classification",
                "AI Score",
                "Total Exp (Yrs)",
                "Diamond Exp (Yrs)",
                "Jewellery Exp (Yrs)",
                "Current Company",
                "Designation",
                "Certifications",
                "Skills",
                "HR Status",
            ]
        )
        for c in candidates:
            writer.writerow(
                [
                    c.candidate_code,
                    c.full_name,
                    c.effective_classification,
                    c.ai_screening_score,
                    c.total_experience_years,
                    c.diamond_experience_years,
                    c.jewellery_experience_years,
                    c.current_company,
                    c.current_designation,
                    "; ".join(cert.name for cert in c.certifications.all()),
                    "; ".join(sk.skill_name for sk in c.skills.all()),
                    c.hr_status,
                ]
            )
        resp = HttpResponse(buf.getvalue(), content_type="text/csv")
        resp["Content-Disposition"] = 'attachment; filename="candidate_comparison_report.csv"'
        return resp


class DashboardAnalyticsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        base_qs = Candidate.objects.filter(is_deleted=False)
        filtered_qs = _apply_candidate_filters(request, base_qs)

        total_received = filtered_qs.count()
        pending_processing = filtered_qs.filter(hr_status=Candidate.HRStatus.PENDING_PROCESSING).count()
        analyzed = total_received - pending_processing

        def cls_count(code):
            return filtered_qs.filter(
                Q(hr_override_classification=code)
                | (Q(hr_override_classification__isnull=True) & Q(classification=code))
            ).count()

        diamond_count = cls_count("A_DIAMOND")
        jewellery_count = cls_count("B_JEWELLERY")
        both_count = cls_count("C_BOTH")
        knowledge_count = cls_count("D_KNOWLEDGE")
        potential_count = cls_count("E_POTENTIAL")
        non_relevant_count = cls_count("F_NON_RELEVANT")
        shortlisted_count = filtered_qs.filter(hr_status=Candidate.HRStatus.SHORTLISTED).count()
        hired_count = filtered_qs.filter(hr_status=Candidate.HRStatus.HIRED).count()
        interview_count = filtered_qs.filter(hr_status=Candidate.HRStatus.INTERVIEW_SCHEDULED).count()
        avg_score = round(filtered_qs.aggregate(avg=Avg("ai_screening_score"))["avg"] or 0.0, 1)
        whatsapp_count = filtered_qs.filter(source__source_type="WHATSAPP").count()
        portal_count = filtered_qs.filter(source__source_type="PORTAL").count()

        kpis = {
            "total_resumes_received": total_received,
            "total_candidates_analyzed": analyzed,
            "diamond_industry_candidates": diamond_count,
            "jewellery_industry_candidates": jewellery_count,
            "both_industries_candidates": both_count,
            "diamond_knowledge_candidates": knowledge_count,
            "potential_candidates": potential_count,
            "non_relevant_candidates": non_relevant_count,
            "shortlisted_candidates": shortlisted_count,
            "pending_processing": pending_processing,
            "average_ai_score": avg_score,
            "hired_candidates": hired_count,
            "interview_scheduled_candidates": interview_count,
            "whatsapp_intake_count": whatsapp_count,
            "portal_intake_count": portal_count,
        }

        industry_distribution = [
            {"name": "Diamond Industry", "code": "A_DIAMOND", "value": diamond_count},
            {"name": "Jewellery Industry", "code": "B_JEWELLERY", "value": jewellery_count},
            {"name": "Both Industries", "code": "C_BOTH", "value": both_count},
            {"name": "Diamond Knowledge", "code": "D_KNOWLEDGE", "value": knowledge_count},
            {"name": "Potential (Verify)", "code": "E_POTENTIAL", "value": potential_count},
            {"name": "Non-Relevant", "code": "F_NON_RELEVANT", "value": non_relevant_count},
        ]

        diamond_vs_jewellery = [
            {
                "segment": "0-2 yrs",
                "diamond": filtered_qs.filter(diamond_experience_years__gt=0, diamond_experience_years__lte=2).count(),
                "jewellery": filtered_qs.filter(jewellery_experience_years__gt=0, jewellery_experience_years__lte=2).count(),
            },
            {
                "segment": "2-5 yrs",
                "diamond": filtered_qs.filter(diamond_experience_years__gt=2, diamond_experience_years__lte=5).count(),
                "jewellery": filtered_qs.filter(jewellery_experience_years__gt=2, jewellery_experience_years__lte=5).count(),
            },
            {
                "segment": "5-10 yrs",
                "diamond": filtered_qs.filter(diamond_experience_years__gt=5, diamond_experience_years__lte=10).count(),
                "jewellery": filtered_qs.filter(jewellery_experience_years__gt=5, jewellery_experience_years__lte=10).count(),
            },
            {
                "segment": "10+ yrs",
                "diamond": filtered_qs.filter(diamond_experience_years__gt=10).count(),
                "jewellery": filtered_qs.filter(jewellery_experience_years__gt=10).count(),
            },
        ]

        experience_ranges = [
            {"range": "0-1 yr", "count": filtered_qs.filter(total_experience_years__lt=1).count()},
            {"range": "1-3 yrs", "count": filtered_qs.filter(total_experience_years__gte=1, total_experience_years__lt=3).count()},
            {"range": "3-6 yrs", "count": filtered_qs.filter(total_experience_years__gte=3, total_experience_years__lt=6).count()},
            {"range": "6-10 yrs", "count": filtered_qs.filter(total_experience_years__gte=6, total_experience_years__lt=10).count()},
            {"range": "10+ yrs", "count": filtered_qs.filter(total_experience_years__gte=10).count()},
        ]

        cand_ids = list(filtered_qs.values_list("id", flat=True))
        from .models import CandidateSkill

        skill_distribution = list(
            CandidateSkill.objects.filter(candidate_id__in=cand_ids)
            .values("skill_name", "category")
            .annotate(count=Count("candidate_id", distinct=True))
            .order_by("-count")[:12]
        )

        employer_distribution = list(
            filtered_qs.exclude(current_company="")
            .values("current_company")
            .annotate(count=Count("id"))
            .order_by("-count")[:10]
        )

        monthly_qs = (
            filtered_qs.annotate(month=TruncMonth("created_at"))
            .values("month")
            .annotate(count=Count("id"))
            .order_by("month")
        )
        monthly_intake = [
            {"month": row["month"].strftime("%Y-%m") if row["month"] else "Unknown", "count": row["count"]}
            for row in monthly_qs
        ]

        pipeline_stages = [
            Candidate.HRStatus.NEW,
            Candidate.HRStatus.SCREENED,
            Candidate.HRStatus.UNDER_REVIEW,
            Candidate.HRStatus.SHORTLISTED,
            Candidate.HRStatus.INTERVIEW_SCHEDULED,
            Candidate.HRStatus.OFFERED,
            Candidate.HRStatus.HIRED,
        ]
        recruitment_pipeline = [
            {"stage": st.replace("_", " ").title(), "status": st, "count": filtered_qs.filter(hr_status=st).count()}
            for st in pipeline_stages
        ]

        return Response(
            {
                "kpis": kpis,
                "charts": {
                    "industry_distribution": industry_distribution,
                    "diamond_vs_jewellery": diamond_vs_jewellery,
                    "experience_ranges": experience_ranges,
                    "skill_distribution": skill_distribution,
                    "employer_distribution": employer_distribution,
                    "monthly_intake": monthly_intake,
                    "recruitment_pipeline": recruitment_pipeline,
                },
            }
        )


class HODViewSet(viewsets.ModelViewSet):
    serializer_class = HODSerializer
    permission_classes = [IsRecruiterOrAbove]
    filter_backends = [df_filters.DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "designation", "department", "reporting_manager", "email", "phone"]
    ordering_fields = ["name", "department", "created_at"]

    def get_queryset(self):
        qs = HOD.objects.annotate(
            open_count=Count(
                "candidates",
                filter=Q(
                    candidates__is_deleted=False,
                    candidates__hr_status__in=["NEW", "PENDING_PROCESSING", "SCREENED"],
                ),
                distinct=True,
            ),
            in_progress_count=Count(
                "candidates",
                filter=Q(
                    candidates__is_deleted=False,
                    candidates__hr_status__in=[
                        "UNDER_REVIEW",
                        "SHORTLISTED",
                        "INTERVIEW_SCHEDULED",
                        "OFFERED",
                    ],
                ),
                distinct=True,
            ),
            hired_count=Count(
                "candidates",
                filter=Q(candidates__is_deleted=False, candidates__hr_status="HIRED"),
                distinct=True,
            ),
            total_candidates=Count(
                "candidates",
                filter=Q(candidates__is_deleted=False),
                distinct=True,
            ),
        )
        dept = self.request.query_params.get("department", "").strip()
        if dept:
            qs = qs.filter(department__iexact=dept)
        active_only = self.request.query_params.get("active_only", "").lower()
        if active_only in ("true", "1", "yes"):
            qs = qs.filter(is_active=True)
        return qs.order_by("name")

    def perform_create(self, serializer):
        serializer.save(organization=getattr(self.request.user, "organization", None))


class InterviewViewSet(viewsets.ModelViewSet):
    queryset = Interview.objects.select_related("candidate", "interviewer", "hod").all()
    serializer_class = InterviewSerializer
    permission_classes = [IsRecruiterOrAbove]
    filterset_fields = ["candidate", "stage", "status"]

    def perform_create(self, serializer):
        interview = serializer.save()
        if interview.candidate.hr_status not in (
            Candidate.HRStatus.INTERVIEW_SCHEDULED,
            Candidate.HRStatus.OFFERED,
            Candidate.HRStatus.HIRED,
        ):
            interview.candidate.hr_status = Candidate.HRStatus.INTERVIEW_SCHEDULED
            interview.candidate.save(update_fields=["hr_status"])


class JobDescriptionViewSet(viewsets.ModelViewSet):
    queryset = JobDescription.objects.all()
    serializer_class = JobDescriptionSerializer
    permission_classes = [IsRecruiterOrAbove]

    def perform_create(self, serializer):
        raw_text = serializer.validated_data.get("raw_text", "")
        reqs = extract_jd_requirements(raw_text)
        serializer.save(
            created_by=self.request.user,
            organization=getattr(self.request.user, "organization", None),
            extracted_requirements=reqs,
        )

    @action(detail=False, methods=["post"])
    def match(self, request):
        jd_text = request.data.get("raw_text", "").strip()
        jd_id = request.data.get("job_description_id")
        if jd_id and not jd_text:
            jd_obj = JobDescription.objects.filter(id=jd_id).first()
            if jd_obj:
                jd_text = jd_obj.raw_text
        if not jd_text:
            return Response({"detail": "Provide job description text or ID."}, status=status.HTTP_400_BAD_REQUEST)

        # Optionally save JD if title provided
        title = request.data.get("title", "").strip()
        saved_jd = None
        if title:
            saved_jd = JobDescription.objects.create(
                organization=getattr(request.user, "organization", None),
                title=title,
                department=request.data.get("department", ""),
                location=request.data.get("location", ""),
                raw_text=jd_text,
                extracted_requirements=extract_jd_requirements(jd_text),
                created_by=request.user,
            )

        result = match_candidates_to_jd(jd_text, limit=int(request.data.get("limit", 30)))
        if saved_jd:
            result["saved_job_id"] = saved_jd.id
        return Response(result)


class NotificationListView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.all()[:30]


class NotificationMarkReadView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        nid = request.data.get("id")
        if nid:
            Notification.objects.filter(id=nid).update(is_read=True)
        else:
            Notification.objects.filter(is_read=False).update(is_read=True)
        return Response({"status": "ok"})


class AuditLogListView(generics.ListAPIView):
    serializer_class = AuditLogSerializer
    permission_classes = [IsAdminOrHRManager]

    def get_queryset(self):
        return AuditLog.objects.select_related("actor").all()[:100]


class PublicApplyView(APIView):
    """
    Free public candidate self-service resume portal endpoint (/apply/).
    Accepts a candidate's resume without authentication, validates file/consent,
    runs AI screening, and returns only a safe public confirmation (no internal scores).
    """

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    parser_classes = [MultiPartParser, FormParser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "upload"

    def post(self, request):
        file_obj = request.FILES.get("file")
        if not file_obj:
            return Response({"detail": "Please attach your resume file (PDF, DOCX, or image)."}, status=status.HTTP_400_BAD_REQUEST)

        consent_raw = str(request.data.get("consent", "")).strip().lower()
        if consent_raw not in ("true", "1", "yes", "on"):
            return Response(
                {"detail": "Please confirm recruitment data processing consent before submitting."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        full_name = request.data.get("full_name", "").strip()
        phone = request.data.get("phone", "").strip()
        email = request.data.get("email", "").strip()
        target_role = request.data.get("target_role", "").strip()

        try:
            cand = ingest_and_screen_resume(
                filename=file_obj.name,
                content_bytes=file_obj.read(),
                source_type="PORTAL",
                uploaded_by=None,
                override_phone=phone,
                override_name=full_name,
                consent_source=f"Public Candidate Portal ({phone or email or 'Web'})",
            )
            if email and not cand.email:
                cand.email = email
                cand.save(update_fields=["email"])
            if target_role:
                HRNote.objects.create(
                    candidate=cand,
                    author=None,
                    note=f"Candidate applied via Public Portal for role: {target_role}",
                )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            {
                "status": "received",
                "candidate_code": cand.candidate_code,
                "message": "Thank you! Your resume has been securely received by our HR recruitment team.",
            },
            status=status.HTTP_201_CREATED,
        )

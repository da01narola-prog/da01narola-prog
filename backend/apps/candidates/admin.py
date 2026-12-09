from django.contrib import admin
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

admin.site.register(HOD)
admin.site.register(CandidateSource)
admin.site.register(Candidate)
admin.site.register(Resume)
admin.site.register(EmploymentHistory)
admin.site.register(Education)
admin.site.register(CandidateSkill)
admin.site.register(Certification)
admin.site.register(ScreeningResult)
admin.site.register(HRNote)
admin.site.register(Interview)
admin.site.register(ConsentRecord)
admin.site.register(AuditLog)
admin.site.register(JobDescription)
admin.site.register(Notification)

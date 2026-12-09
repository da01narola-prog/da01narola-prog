from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    AuditLogListView,
    CandidateViewSet,
    DashboardAnalyticsView,
    HODViewSet,
    InterviewViewSet,
    JobDescriptionViewSet,
    NotificationListView,
    NotificationMarkReadView,
    PublicApplyView,
)

router = DefaultRouter()
router.register("list", CandidateViewSet, basename="candidate")
router.register("hods", HODViewSet, basename="hod")
router.register("interviews", InterviewViewSet, basename="interview")
router.register("jobs", JobDescriptionViewSet, basename="job-description")

urlpatterns = [
    path("public-apply/", PublicApplyView.as_view(), name="public-apply"),
    path("dashboard/", DashboardAnalyticsView.as_view(), name="dashboard-analytics"),
    path("notifications/", NotificationListView.as_view(), name="notifications-list"),
    path("notifications/mark-read/", NotificationMarkReadView.as_view(), name="notifications-read"),
    path("audit-logs/", AuditLogListView.as_view(), name="audit-logs"),
    path("", include(router.urls)),
]

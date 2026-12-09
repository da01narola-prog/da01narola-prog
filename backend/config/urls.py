from django.contrib import admin
from django.http import HttpResponse, JsonResponse
from django.urls import include, path, re_path
from django.views.generic import TemplateView


def health_check(_request):
    return JsonResponse({"status": "ok", "service": "Diamond Talent Intelligence API"})


def favicon_empty(_request):
    return HttpResponse(status=204)


urlpatterns = [
    path("admin/", admin.site.urls),
    path("favicon.ico", favicon_empty),
    path("api/health/", health_check, name="health-check"),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/taxonomy/", include("apps.taxonomy.urls")),
    path("api/candidates/", include("apps.candidates.urls")),
    path("api/screening/", include("apps.screening.urls")),
    path("api/whatsapp/", include("apps.whatsapp.urls")),
    # Public Free Candidate Application Portal (shareable in WhatsApp Business Auto-Greeting)
    path("apply/", TemplateView.as_view(template_name="apply.html"), name="public-apply-page"),
    # SPA entry point (serves built React app if present, or built-in Enterprise Web UI)
    re_path(r"^(?!api/|admin/|static/|apply/).*$", TemplateView.as_view(template_name="index.html"), name="spa-entry"),
]

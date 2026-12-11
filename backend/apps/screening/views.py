import os

from django.conf import settings
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.screening.parser import resolve_tesseract_cmd
from apps.taxonomy.models import ScoringConfig


class ScreeningStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        cfg = ScoringConfig.objects.filter(is_active=True).first()
        openai_configured = bool(getattr(settings, "OPENAI_API_KEY", ""))
        tess_cmd = resolve_tesseract_cmd()
        ocr_engine = (
            f"Tesseract ({tess_cmd})"
            if tess_cmd
            else ("Windows Built-in OCR (Fallback Active)" if os.name == "nt" else "Unavailable")
        )
        return Response(
            {
                "openai_configured": openai_configured,
                "active_model": (cfg.openai_model if cfg else settings.OPENAI_MODEL)
                if openai_configured
                else "diamond-deterministic-v2 (Local Offline Engine)",
                "whatsapp_mock_mode": settings.WHATSAPP_MOCK_MODE or not bool(settings.WHATSAPP_ACCESS_TOKEN),
                "ocr_tesseract_cmd": ocr_engine,
            }
        )

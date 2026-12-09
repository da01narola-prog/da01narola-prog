import uuid

from django.conf import settings
from django.http import HttpResponse
from rest_framework import generics, permissions, serializers, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.permissions import IsRecruiterOrAbove
from .client import verify_webhook_signature
from .models import WhatsAppMessage
from .services import ingest_webhook_payload, process_whatsapp_message


class WhatsAppMessageSerializer(serializers.ModelSerializer):
    candidate_name = serializers.CharField(source="candidate.full_name", read_only=True)
    candidate_code = serializers.CharField(source="candidate.candidate_code", read_only=True)
    ai_score = serializers.FloatField(source="candidate.ai_screening_score", read_only=True)
    classification = serializers.CharField(source="candidate.effective_classification", read_only=True)

    class Meta:
        model = WhatsAppMessage
        fields = [
            "id",
            "wa_message_id",
            "sender_phone",
            "sender_name",
            "message_type",
            "caption",
            "media_id",
            "media_mime_type",
            "original_filename",
            "processing_status",
            "retry_count",
            "error_message",
            "candidate",
            "candidate_name",
            "candidate_code",
            "ai_score",
            "classification",
            "is_mock",
            "received_at",
            "processed_at",
        ]


class WhatsAppWebhookView(APIView):
    """
    Official WhatsApp Business Cloud API Webhook Endpoint.
    GET: Meta webhook verification challenge.
    POST: Incoming WhatsApp message webhook notifications.
    """

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "webhook"

    def get(self, request):
        mode = request.GET.get("hub.mode")
        token = request.GET.get("hub.verify_token")
        challenge = request.GET.get("hub.challenge")
        if mode == "subscribe" and token == settings.WHATSAPP_VERIFY_TOKEN:
            return HttpResponse(challenge or "", status=200, content_type="text/plain")
        return Response({"detail": "Webhook verification failed."}, status=status.HTTP_403_FORBIDDEN)

    def post(self, request):
        sig = request.META.get("HTTP_X_HUB_SIGNATURE_256", "")
        if not verify_webhook_signature(request.body, sig):
            return Response({"detail": "Invalid webhook signature."}, status=status.HTTP_403_FORBIDDEN)
        results = ingest_webhook_payload(request.data, is_mock=False)
        return Response({"status": "accepted", "messages": results}, status=status.HTTP_200_OK)


class WhatsAppMessageListView(generics.ListAPIView):
    queryset = WhatsAppMessage.objects.select_related("candidate").all()
    serializer_class = WhatsAppMessageSerializer
    permission_classes = [permissions.IsAuthenticated]


class WhatsAppMockSimulateView(APIView):
    """
    Simulates an incoming WhatsApp Business document message without live Meta credentials.
    Accepts an uploaded resume file + sender phone/name/caption and runs the full pipeline.
    """

    permission_classes = [IsRecruiterOrAbove]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        file_obj = request.FILES.get("file")
        if not file_obj:
            return Response({"detail": "Resume file is required for WhatsApp simulation."}, status=status.HTTP_400_BAD_REQUEST)

        sender_phone = request.data.get("sender_phone", "+919820012345").strip()
        sender_name = request.data.get("sender_name", "WhatsApp Applicant").strip()
        caption = request.data.get("caption", "Applying for Diamond & Jewellery role via WhatsApp").strip()
        wa_id = f"wamid.MOCK_{uuid.uuid4().hex[:16]}"
        media_id = f"media_mock_{uuid.uuid4().hex[:12]}"

        payload = {
            "object": "whatsapp_business_account",
            "entry": [
                {
                    "id": "MOCK_WABA_ID",
                    "changes": [
                        {
                            "field": "messages",
                            "value": {
                                "messaging_product": "whatsapp",
                                "contacts": [{"wa_id": sender_phone, "profile": {"name": sender_name}}],
                                "messages": [
                                    {
                                        "id": wa_id,
                                        "from": sender_phone,
                                        "type": "document",
                                        "document": {
                                            "id": media_id,
                                            "mime_type": file_obj.content_type or "application/pdf",
                                            "filename": file_obj.name,
                                            "caption": caption,
                                        },
                                    }
                                ],
                            },
                        }
                    ],
                }
            ],
        }

        ingest_webhook_payload(payload, is_mock=True)
        wa_msg = WhatsAppMessage.objects.get(wa_message_id=wa_id)
        process_whatsapp_message(wa_msg.id, mock_file_bytes=file_obj.read(), sync=True)
        wa_msg.refresh_from_db()
        return Response(WhatsAppMessageSerializer(wa_msg).data, status=status.HTTP_201_CREATED)


class WhatsAppRetryView(APIView):
    permission_classes = [IsRecruiterOrAbove]

    def post(self, request, pk):
        wa_msg = WhatsAppMessage.objects.filter(id=pk).first()
        if not wa_msg:
            return Response({"detail": "Message not found."}, status=status.HTTP_404_NOT_FOUND)
        if wa_msg.is_mock:
            return Response({"detail": "Mock messages cannot re-download remote WhatsApp media."}, status=status.HTTP_400_BAD_REQUEST)
        process_whatsapp_message(wa_msg.id, sync=False)
        return Response({"status": "retry_queued"})

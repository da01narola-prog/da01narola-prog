from django.urls import path
from .views import (
    WhatsAppMessageListView,
    WhatsAppMockSimulateView,
    WhatsAppRetryView,
    WhatsAppWebhookView,
)

urlpatterns = [
    path("webhook/", WhatsAppWebhookView.as_view(), name="whatsapp-webhook"),
    path("messages/", WhatsAppMessageListView.as_view(), name="whatsapp-messages"),
    path("simulate/", WhatsAppMockSimulateView.as_view(), name="whatsapp-simulate"),
    path("messages/<int:pk>/retry/", WhatsAppRetryView.as_view(), name="whatsapp-retry"),
]

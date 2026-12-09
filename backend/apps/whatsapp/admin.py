from django.contrib import admin
from .models import WhatsAppMessage

@admin.register(WhatsAppMessage)
class WhatsAppMessageAdmin(admin.ModelAdmin):
    list_display = ["wa_message_id", "sender_phone", "original_filename", "processing_status", "is_mock", "received_at"]
    list_filter = ["processing_status", "is_mock"]

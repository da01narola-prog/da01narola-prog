from django.db import models


class WhatsAppMessage(models.Model):
    class ProcessingStatus(models.TextChoices):
        RECEIVED = "RECEIVED", "Received"
        DOWNLOADING = "DOWNLOADING", "Downloading Media"
        PARSING = "PARSING", "Parsing Resume"
        SCREENING = "SCREENING", "AI Screening"
        COMPLETED = "COMPLETED", "Completed"
        DUPLICATE = "DUPLICATE", "Duplicate Skipped"
        IGNORED = "IGNORED", "Non-Resume Ignored"
        FAILED = "FAILED", "Failed"
        RETRYING = "RETRYING", "Retrying"

    organization = models.ForeignKey(
        "accounts.Organization", on_delete=models.CASCADE, null=True, blank=True
    )
    wa_message_id = models.CharField(max_length=128, unique=True, db_index=True)
    sender_phone = models.CharField(max_length=40, db_index=True)
    sender_name = models.CharField(max_length=255, blank=True)
    message_type = models.CharField(max_length=30, default="document")
    caption = models.TextField(blank=True)
    media_id = models.CharField(max_length=128, blank=True)
    media_mime_type = models.CharField(max_length=120, blank=True)
    original_filename = models.CharField(max_length=255, blank=True)
    raw_payload = models.JSONField(default=dict)

    processing_status = models.CharField(
        max_length=25, choices=ProcessingStatus.choices, default=ProcessingStatus.RECEIVED, db_index=True
    )
    retry_count = models.PositiveSmallIntegerField(default=0)
    max_retries = models.PositiveSmallIntegerField(default=3)
    error_message = models.TextField(blank=True)

    candidate = models.ForeignKey(
        "candidates.Candidate",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="whatsapp_messages",
    )
    resume = models.ForeignKey(
        "candidates.Resume",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="whatsapp_messages",
    )
    is_mock = models.BooleanField(default=False)
    received_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-received_at"]

    def __str__(self) -> str:
        return f"WA {self.wa_message_id} from {self.sender_phone} [{self.processing_status}]"

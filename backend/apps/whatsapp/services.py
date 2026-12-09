"""
WhatsApp Webhook Message Processor with Background Execution, Duplicate Detection, and Retry.
"""

import logging
import threading
import time
from typing import Optional

from django.db import close_old_connections
from django.utils import timezone

from apps.accounts.models import Organization
from apps.candidates.models import AuditLog, Notification
from apps.screening.pipeline import ingest_and_screen_resume
from .client import download_whatsapp_media, send_whatsapp_text_message
from .models import WhatsAppMessage

logger = logging.getLogger(__name__)


def process_whatsapp_message(
    wa_msg_id: int,
    mock_file_bytes: Optional[bytes] = None,
    sync: bool = False,
) -> None:
    """Processes a WhatsAppMessage record (downloads media if live, parses & screens resume)."""

    def _run():
        close_old_connections()
        msg = WhatsAppMessage.objects.filter(id=wa_msg_id).first()
        if not msg:
            return

        if msg.message_type != "document" or not msg.media_id:
            msg.processing_status = WhatsAppMessage.ProcessingStatus.IGNORED
            msg.processed_at = timezone.now()
            msg.save(update_fields=["processing_status", "processed_at"])
            return

        attempts = 0
        last_error = ""
        while attempts < msg.max_retries:
            attempts += 1
            try:
                msg.processing_status = WhatsAppMessage.ProcessingStatus.DOWNLOADING
                msg.retry_count = attempts - 1
                msg.save(update_fields=["processing_status", "retry_count"])

                if mock_file_bytes is not None:
                    content_bytes = mock_file_bytes
                else:
                    content_bytes, detected_mime = download_whatsapp_media(msg.media_id)
                    if detected_mime and not msg.media_mime_type:
                        msg.media_mime_type = detected_mime

                msg.processing_status = WhatsAppMessage.ProcessingStatus.SCREENING
                msg.save(update_fields=["processing_status", "media_mime_type"])

                filename = msg.original_filename or f"whatsapp_{msg.wa_message_id}.pdf"
                candidate = ingest_and_screen_resume(
                    filename=filename,
                    content_bytes=content_bytes,
                    source_type="WHATSAPP",
                    organization=msg.organization or Organization.objects.first(),
                    override_phone=msg.sender_phone,
                    override_name=msg.sender_name,
                    consent_source=f"WhatsApp Business ({msg.sender_phone})",
                )

                resume = candidate.resumes.first()
                msg.candidate = candidate
                msg.resume = resume
                msg.processing_status = WhatsAppMessage.ProcessingStatus.COMPLETED
                msg.error_message = ""
                msg.processed_at = timezone.now()
                msg.save()

                Notification.objects.create(
                    organization=msg.organization,
                    title=f"WhatsApp Resume Received: {candidate.full_name}",
                    message=(
                        f"Received '{filename}' from {msg.sender_phone}. "
                        f"Classification: {candidate.classification} | Score: {candidate.ai_screening_score}/100."
                    ),
                    level="WHATSAPP",
                    candidate=candidate,
                )

                # Optional polite acknowledgment back to candidate (only sends live if configured)
                try:
                    send_whatsapp_text_message(
                        msg.sender_phone,
                        f"Thank you {candidate.full_name}. Your resume ({filename}) has been received by our HR recruitment team.",
                    )
                except Exception as ack_exc:
                    logger.warning("WhatsApp acknowledgment failed: %s", ack_exc)

                return
            except Exception as exc:
                last_error = str(exc)
                logger.exception("Error processing WhatsApp message %s (attempt %s)", msg.wa_message_id, attempts)
                msg.processing_status = WhatsAppMessage.ProcessingStatus.RETRYING
                msg.error_message = last_error
                msg.retry_count = attempts
                msg.save(update_fields=["processing_status", "error_message", "retry_count"])
                if not sync and attempts < msg.max_retries:
                    time.sleep(min(2 * attempts, 5))

        msg.processing_status = WhatsAppMessage.ProcessingStatus.FAILED
        msg.error_message = last_error
        msg.processed_at = timezone.now()
        msg.save(update_fields=["processing_status", "error_message", "processed_at"])
        AuditLog.objects.create(
            organization=msg.organization,
            action="WHATSAPP_PROCESSING_FAILED",
            target_type="WhatsAppMessage",
            target_id=str(msg.id),
            details={"wa_message_id": msg.wa_message_id, "error": last_error},
        )

    if sync:
        _run()
    else:
        t = threading.Thread(target=_run, daemon=True)
        t.start()


def ingest_webhook_payload(payload: dict, is_mock: bool = False) -> list[dict]:
    """Parses an official Meta WhatsApp Cloud API webhook payload and queues document messages."""
    results = []
    org = Organization.objects.first()

    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {})
            contacts = {c.get("wa_id"): c.get("profile", {}).get("name", "") for c in value.get("contacts", [])}
            for m in value.get("messages", []):
                wa_id = m.get("id")
                if not wa_id:
                    continue
                if WhatsAppMessage.objects.filter(wa_message_id=wa_id).exists():
                    results.append({"wa_message_id": wa_id, "status": "DUPLICATE"})
                    continue

                sender = m.get("from", "")
                msg_type = m.get("type", "text")
                doc = m.get("document", {}) if msg_type == "document" else {}
                wa_msg = WhatsAppMessage.objects.create(
                    organization=org,
                    wa_message_id=wa_id,
                    sender_phone=sender,
                    sender_name=contacts.get(sender, ""),
                    message_type=msg_type,
                    caption=doc.get("caption", "") or m.get("text", {}).get("body", ""),
                    media_id=doc.get("id", ""),
                    media_mime_type=doc.get("mime_type", ""),
                    original_filename=doc.get("filename", ""),
                    raw_payload=m,
                    processing_status=(
                        WhatsAppMessage.ProcessingStatus.RECEIVED
                        if (msg_type == "document" and doc.get("id"))
                        else WhatsAppMessage.ProcessingStatus.IGNORED
                    ),
                    processed_at=None if (msg_type == "document" and doc.get("id")) else timezone.now(),
                    is_mock=is_mock,
                )
                if not is_mock and msg_type == "document" and doc.get("id"):
                    process_whatsapp_message(wa_msg.id, sync=False)
                results.append({"id": wa_msg.id, "wa_message_id": wa_id, "status": wa_msg.processing_status})
    return results

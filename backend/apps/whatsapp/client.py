"""
Official WhatsApp Business Cloud API Client.
Strictly uses Meta's official Graph API endpoints — no unofficial scraping or personal automation.
"""

import hashlib
import hmac
import logging
from typing import Tuple

import requests
from django.conf import settings

logger = logging.getLogger(__name__)


def verify_webhook_signature(raw_body: bytes, signature_header: str) -> bool:
    """Verifies X-Hub-Signature-256 HMAC header when WHATSAPP_APP_SECRET is configured."""
    app_secret = getattr(settings, "WHATSAPP_APP_SECRET", "")
    if not app_secret:
        return True  # Not enforced when secret is unset in local dev
    if not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = hmac.new(app_secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    received = signature_header.split("sha256=", 1)[1].strip()
    return hmac.compare_digest(expected, received)


def download_whatsapp_media(media_id: str) -> Tuple[bytes, str]:
    """
    Downloads media bytes from the official WhatsApp Business Cloud API:
    Step 1: GET https://graph.facebook.com/{version}/{media_id}
    Step 2: GET returned temporary media URL with Bearer token.
    """
    token = settings.WHATSAPP_ACCESS_TOKEN
    version = settings.WHATSAPP_API_VERSION
    if not token:
        raise RuntimeError("WHATSAPP_ACCESS_TOKEN is not configured.")

    headers = {"Authorization": f"Bearer {token}"}
    meta_url = f"https://graph.facebook.com/{version}/{media_id}"
    meta_resp = requests.get(meta_url, headers=headers, timeout=20)
    meta_resp.raise_for_status()
    meta_json = meta_resp.json()
    download_url = meta_json.get("url")
    mime_type = meta_json.get("mime_type", "application/octet-stream")
    if not download_url:
        raise RuntimeError("WhatsApp media metadata did not return a download URL.")

    file_resp = requests.get(download_url, headers=headers, timeout=45)
    file_resp.raise_for_status()
    return file_resp.content, mime_type


def send_whatsapp_text_message(to_phone: str, body_text: str) -> dict:
    """Sends a text notification via the official WhatsApp Business Cloud API (or logs in mock mode)."""
    if settings.WHATSAPP_MOCK_MODE or not settings.WHATSAPP_ACCESS_TOKEN or not settings.WHATSAPP_PHONE_NUMBER_ID:
        logger.info("[WhatsApp MOCK OUTBOUND] To=%s | Message=%s", to_phone, body_text)
        return {"mock": True, "to": to_phone, "status": "logged"}

    url = f"https://graph.facebook.com/{settings.WHATSAPP_API_VERSION}/{settings.WHATSAPP_PHONE_NUMBER_ID}/messages"
    headers = {
        "Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN}",
        "Content-Type": "application/json",
    }
    payload = {
        "messaging_product": "whatsapp",
        "to": to_phone,
        "type": "text",
        "text": {"body": body_text},
    }
    resp = requests.post(url, headers=headers, json=payload, timeout=15)
    resp.raise_for_status()
    return resp.json()

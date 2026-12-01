"""Notification clients (optional). Messages are redacted before sending; failures never
affect trading (fire-and-forget with logging)."""
from __future__ import annotations

import json
import smtplib
import urllib.request
from email.message import EmailMessage

from ats.security.sanitize import get_secret, redact


class Notifier:
    def send(self, subject: str, body: str) -> bool:  # pragma: no cover - interface
        raise NotImplementedError


class TelegramNotifier(Notifier):
    def __init__(self):
        self.token, self.chat = get_secret("TELEGRAM_BOT_TOKEN", True), get_secret("TELEGRAM_CHAT_ID", True)

    def send(self, subject, body):
        data = json.dumps({"chat_id": self.chat, "text": redact(f"{subject}\n\n{body}")[:4000]}).encode()
        req = urllib.request.Request(f"https://api.telegram.org/bot{self.token}/sendMessage", data,
                                     {"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=10) as r:
                return r.status == 200
        except Exception:
            return False


class EmailNotifier(Notifier):
    def send(self, subject, body):
        msg = EmailMessage()
        msg["Subject"], msg["From"], msg["To"] = subject, get_secret("SMTP_USER", True), get_secret("NOTIFY_EMAIL_TO", True)
        msg.set_content(redact(body))
        try:
            with smtplib.SMTP_SSL(get_secret("SMTP_HOST", True), 465, timeout=15) as s:
                s.login(get_secret("SMTP_USER", True), get_secret("SMTP_PASSWORD", True))
                s.send_message(msg)
            return True
        except Exception:
            return False


class NullNotifier(Notifier):
    def __init__(self):
        self.sent = []

    def send(self, subject, body):
        self.sent.append((subject, redact(body)))
        return True

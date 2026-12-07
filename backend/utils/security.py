"""Security helpers: path confinement, URL safety, PII redaction, and rate limiting."""

import ipaddress
import re
from pathlib import Path
from urllib.parse import urlparse

from slowapi import Limiter
from slowapi.util import get_remote_address


limiter = Limiter(key_func=get_remote_address)


def safe_resolve_path(base_dir: Path, filename: str) -> Path:
    """Prevent path traversal by ensuring resolved path stays inside base_dir."""
    clean_name = re.sub(r"[^a-zA-Z0-9_.-]", "_", Path(filename).name)[:120]
    resolved = (base_dir / clean_name).resolve()
    base_resolved = base_dir.resolve()
    if base_resolved not in resolved.parents and resolved != base_resolved:
        raise ValueError("Unsafe filesystem path detected.")
    return resolved


def is_safe_external_url(url: str) -> bool:
    """Block javascript:/data: schemes and private/loopback SSRF targets."""
    try:
        parsed = urlparse(url)
    except Exception:
        return False

    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        return False

    host = parsed.hostname.lower()
    if host in {"localhost", "127.0.0.1", "0.0.0.0", "::1"}:
        return False

    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            return False
    except ValueError:
        pass

    return True


def redact_sensitive_text(text: str) -> str:
    """Redact emails and phone numbers before emitting diagnostic logs."""
    redacted = re.sub(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", "[REDACTED_EMAIL]", text)
    redacted = re.sub(r"\+?\d[\d\s\-()]{7,}\d", "[REDACTED_PHONE]", redacted)
    return redacted

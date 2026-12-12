"""UTC timestamps compatible with the existing timezone-naive SQLite columns."""

from datetime import datetime, timezone


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)

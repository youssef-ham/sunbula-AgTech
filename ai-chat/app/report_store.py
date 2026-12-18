from uuid import uuid4
from typing import Any


_reports: dict[str, dict[str, Any]] = {}


def store_report(report: dict[str, Any]) -> str:
    """Store a field report and return its unique ID."""
    report_id = uuid4().hex
    _reports[report_id] = report
    return report_id


def get_report(report_id: str | None) -> dict[str, Any] | None:
    """Retrieve a previously stored field report."""
    if not report_id:
        return None

    return _reports.get(report_id)
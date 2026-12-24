"""Correct single events that the model credited to the wrong person."""

import csv
import re
from collections.abc import Iterable
from dataclasses import dataclass

_PARTIES = ("actor", "recipient")
_TEXTS = ("eventDescription", "flagReasoning", "traffickingIndicators")
_NAMES = "entitiesFound"


@dataclass(frozen=True)
class Correction:
    id: str
    field: str
    old: str
    new: str
    reason: str


def load_corrections(path: str) -> list[Correction]:
    with open(path, encoding="utf-8", newline="") as fh:
        return [Correction(**row) for row in csv.DictReader(fh)]


def _replace(value: str, fix: Correction) -> str:
    """Return the corrected value, or the same value when the old text is not there."""
    if fix.field in _PARTIES:
        return fix.new if value.strip() == fix.old else value
    if fix.field in _TEXTS:
        return value.replace(fix.old, fix.new)
    entry = re.compile(rf"(?:^|(?<=; )){re.escape(fix.old)}( \((?:ENT_\d+|null)\)(?:; |$))")
    return entry.sub(lambda m: fix.new + m[1] if fix.new else "", value)


def apply_corrections(events: Iterable[dict], corrections: Iterable[Correction]) -> list[dict]:
    """Return corrected copies. Party and text corrections name an event; name-list ones a thread.

    A correction that changes nothing is an error, so the file cannot go stale unnoticed.
    """
    events = [dict(e) for e in events]
    for fix in corrections:
        if not fix.reason or not fix.old or fix.field not in (*_PARTIES, *_TEXTS, _NAMES):
            raise ValueError(f"{fix.id}: incomplete correction or unknown field")
        key = "threadId" if fix.field == _NAMES else "eventId"
        changed = False
        for event in (e for e in events if e[key] == fix.id):
            corrected = _replace(event[fix.field], fix)
            if corrected == event[fix.field]:
                continue
            event[fix.field] = corrected
            changed = True
            if fix.field != _NAMES and fix.reason not in event.get("correction", ""):
                event["correction"] = f"{event.get('correction', '')} {fix.reason}".strip()
        if not changed:
            raise ValueError(f"{fix.id}: the {fix.field} correction does not match the event")
    return events

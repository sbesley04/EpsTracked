"""Build the site's dataset from the frozen paper dataset and the reviewed names.

Run `python -m pipeline.build_dataset` with EPSTRACKED_PRIVATE_NAMES set.
"""

import csv
import json
import os
import re
import sys
from collections import Counter, defaultdict
from collections.abc import Callable
from itertools import combinations

from pipeline.corrections import apply_corrections, load_corrections
from pipeline.names import PROFILE_KINDS, NameRow, load_names, load_withheld_terms, slugify
from pipeline.quotes import match_quote

FROZEN = "data/frozen/paper_dataset.json"
THREADS = "scripts/data/filtered_relevant.csv"
NAMES = "data/curation/names.csv"
CORRECTIONS = "data/curation/event_corrections.csv"
OUTPUT = "epstracked-ui/src/data/dataset.json"

WITHHELD_TEXT = "[name withheld]"
TRUNCATION_MARK = "[... truncated"
LEGACY_SHARE = 0.9
ROLES = ("actor", "recipient")
_DROPPED = {"actorEntityId", "recipientEntityId", "entitiesFound"}
_FOUND = re.compile(r"(.+?) \((?:ENT_\d+|null)\)(?:; |$)")


def _withholder(terms: list[str]) -> Callable[[str], str]:
    """Return a function that replaces the terms in a text.

    A term starting with "!" is a phrase to leave alone, for a longer name that
    contains a withheld word.
    """
    if not terms:
        return lambda text: text
    keep = {t[1:].lower() for t in terms if t.startswith("!")}
    phrases = sorted((t.removeprefix("!") for t in terms), key=len, reverse=True)
    pattern = re.compile(r"\b(?:" + "|".join(map(re.escape, phrases)) + r")\b", re.I)
    return lambda text: pattern.sub(lambda m: m[0] if m[0].lower() in keep else WITHHELD_TEXT, text)


def _ids(row: NameRow) -> list[str]:
    return [slugify(name) for name in row.canonical]


def _named_in_thread(found: str, names: dict[str, NameRow], withhold: Callable[[str], str]) -> list[dict]:
    listed: dict[str, str | None] = {}
    for name in _FOUND.findall(found):
        row = names.get(name.strip())
        if row and row.kind in ("unnamed", "unknown"):
            continue
        shown = withhold(row.display if row else name.strip())
        if WITHHELD_TEXT not in shown:
            listed[shown] = _ids(row)[0] if row and len(row.canonical) == 1 else listed.get(shown)
    return [{"name": name, "id": slug} for name, slug in listed.items()]


def _build_event(old: dict, source: str, names: dict[str, NameRow], withhold: Callable[[str], str]) -> dict:
    event = {k: withhold(v) if isinstance(v, str) else v for k, v in old.items() if k not in _DROPPED}
    # Ids and links must stay as they are; only prose is changed.
    event |= {k: old[k] for k in ("eventId", "threadId", "duplicateOf") if k in old}
    for role in ROLES:
        row = names[old[role].strip()]
        event[role] = row.display
        event[f"{role}Ids"] = _ids(row)
    event["quoteMatch"] = match_quote(old["quotedEvidence"], source)
    event["sourceTruncated"] = TRUNCATION_MARK in source
    event["namedInThread"] = _named_in_thread(old["entitiesFound"], names, withhold)
    return event


def _build_profiles(events: list[dict], names: dict[str, NameRow]) -> tuple[list[dict], list[dict]]:
    known = {slugify(n): (n, r.kind) for r in names.values() if r.kind in PROFILE_KINDS for n in r.canonical}
    by_entity: dict[str, list[dict]] = defaultdict(list)
    pairs: Counter = Counter()
    flagged_pairs: Counter = Counter()
    partners: dict[str, set[str]] = defaultdict(set)
    for event in events:
        present = sorted({*event["actorIds"], *event["recipientIds"]})
        for slug in present:
            by_entity[slug].append(event)
        for pair in combinations(present, 2):
            pairs[pair] += 1
            flagged_pairs[pair] += event["traffickingFlag"]
            partners[pair[0]].add(pair[1])
            partners[pair[1]].add(pair[0])

    entities = [
        {
            "id": slug,
            "name": known[slug][0],
            "kind": known[slug][1],
            "asActor": sum(slug in e["actorIds"] for e in own),
            "asRecipient": sum(slug in e["recipientIds"] for e in own),
            "totalEvents": len(own),
            "flaggedEvents": sum(e["traffickingFlag"] for e in own),
            "connectionCount": len(partners[slug]),
            "connections": sorted(partners[slug]),
            "eventTypes": dict(sorted(Counter(e["eventType"] for e in own).items())),
        }
        for slug, own in sorted(by_entity.items())
    ]
    connections = [
        {"source": a, "target": b, "count": count, "flaggedCount": flagged_pairs[a, b]}
        for (a, b), count in sorted(pairs.items())
    ]
    return entities, connections


def _legacy_ids(original: dict, events: list[dict], names: dict[str, NameRow]) -> dict[str, str]:
    """Map an old id to a new one when nearly all its links were to the party it was named after."""
    named_after = {e["id"]: names.get(e["name"].strip()) for e in original["entities"]}
    links: dict[str, Counter] = defaultdict(Counter)
    for old, new in zip((e for e in original["events"] if e["eventId"]), events):
        for role in ROLES:
            if old[f"{role}EntityId"]:
                links[old[f"{role}EntityId"]][tuple(new[f"{role}Ids"])] += 1
    legacy = {}
    for old_id, targets in sorted(links.items()):
        ids, count = targets.most_common(1)[0]
        row = named_after.get(old_id)
        if len(ids) == 1 and count >= LEGACY_SHARE * targets.total() and row and ids[0] in _ids(row):
            legacy[old_id] = ids[0]
    return legacy


def build(original: dict, sources: dict[str, str], names: dict[str, NameRow], withheld: list[str]) -> dict:
    withhold = _withholder(withheld)
    old_events = [e for e in original["events"] if e["eventId"]]
    events = [_build_event(e, sources[e["threadId"]], names, withhold) for e in old_events]
    entities, connections = _build_profiles(events, names)
    with_profile = {e["id"] for e in entities}
    for listed in (n for e in events for n in e["namedInThread"]):
        if listed["id"] not in with_profile:
            listed["id"] = None
    return {
        "events": events,
        "entities": entities,
        "connections": connections,
        "summary": {
            "totalEvents": len(events),
            "flaggedEvents": sum(e["traffickingFlag"] for e in events),
            "totalEntities": len(entities),
            "totalThreads": len({e["threadId"] for e in events}),
            "eventTypes": dict(sorted(Counter(e["eventType"] for e in events).items())),
            "quoteMatches": dict(sorted(Counter(e["quoteMatch"] for e in events).items())),
            "truncatedThreads": len({e["threadId"] for e in events if e["sourceTruncated"]}),
        },
        "legacyIds": _legacy_ids(original, events, names),
    }


def load_inputs(private_path: str) -> tuple[dict, dict[str, str], dict[str, NameRow], list[str]]:
    with open(FROZEN, encoding="utf-8") as fh:
        original = json.load(fh)
    csv.field_size_limit(sys.maxsize)
    with open(THREADS, encoding="utf-8", newline="") as fh:
        sources = {row["thread_id"]: row["full_thread_text"] for row in csv.DictReader(fh)}
    kept = [e for e in original["events"] if e["eventId"]]
    original["events"] = apply_corrections(kept, load_corrections(CORRECTIONS))
    return original, sources, load_names(NAMES, private_path), load_withheld_terms(private_path)


def main() -> None:
    private_path = os.environ.get("EPSTRACKED_PRIVATE_NAMES")
    if not private_path:
        sys.exit("Set EPSTRACKED_PRIVATE_NAMES to the private name file. See data/curation/README.md.")
    data = build(*load_inputs(private_path))
    with open(OUTPUT, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False)
        fh.write("\n")
    print(f"Wrote {OUTPUT}: {data['summary']}")


if __name__ == "__main__":
    main()

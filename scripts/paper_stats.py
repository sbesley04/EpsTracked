"""Corpus-level statistics reported in the paper.

Reads the relevance-filter output (scripts/data/filtered_relevant.csv) and the
final pipeline output used by the web interface
(epstracked-ui/src/data/dataset.json) and prints one JSON object.

Usage:
    python scripts/paper_stats.py scripts/data/filtered_relevant.csv epstracked-ui/src/data/dataset.json
"""

import csv
import json
import sys
from collections import Counter

EPSTEIN = "ENT_000001"
MAXWELL = "ENT_000015"
MIN_EVENTS_FOR_RANKING = 20  # entities with fewer events are not ranked


def is_flagged(event):
    return event.get("traffickingFlag") in (True, "True", "true", 1)


def ids(field):
    return set((field or "").split("|"))


def entity_profile(entity):
    return {
        "events": entity["totalEvents"],
        "as_actor": entity["asActor"],
        "flagged": entity["flaggedEvents"],
        "flag_share": round(entity["flaggedEvents"] / entity["totalEvents"], 4),
        "mean_likelihood": entity["avgTraffickingLikelihood"],
    }


def main():
    filtered_path, dataset_path = sys.argv[1], sys.argv[2]
    csv.field_size_limit(10**9)
    with open(filtered_path, encoding="utf-8") as fh:
        filtered = list(csv.DictReader(fh))
    with open(dataset_path, encoding="utf-8") as fh:
        data = json.load(fh)
    events = data["events"]
    entities = {e["id"]: e for e in data["entities"]}

    type_counts = Counter(e["eventType"] or "untyped" for e in events)
    flagged_by_type = Counter((e["eventType"] or "untyped") for e in events if is_flagged(e))
    n_events = len(events)
    n_flagged = sum(1 for e in events if is_flagged(e))

    ranked = [e for e in data["entities"] if e["totalEvents"] >= MIN_EVENTS_FOR_RANKING]
    top_by_likelihood = max(ranked, key=lambda e: e["avgTraffickingLikelihood"])

    shared = [e for e in events if {EPSTEIN, MAXWELL} <= ids(e["actorEntityId"]) | ids(e["recipientEntityId"])]

    result = {
        "filter": {
            "threads_retained": len(filtered),
            "score_3": sum(1 for r in filtered if r["score"] == "3"),
            "score_4": sum(1 for r in filtered if r["score"] == "4"),
            "score_5": sum(1 for r in filtered if r["score"] == "5"),
        },
        "corpus": {
            "threads_with_events": len({e["threadId"] for e in events}),
            "events": n_events,
            "entities": len(data["entities"]),
            "flagged": n_flagged,
            "flagged_share": round(n_flagged / n_events, 4),
            "mean_event_likelihood": round(sum(e["traffickingLikelihood"] for e in events) / n_events, 4),
            "untyped_events": type_counts.get("untyped", 0),
            "reported_or_communicative_share": round(
                (type_counts["reported_allegation"] + type_counts["communicative"]) / n_events, 4),
        },
        "event_types": {t: type_counts[t] for t in sorted(type_counts)},
        "flagged_by_type": {t: flagged_by_type.get(t, 0) for t in sorted(type_counts)},
        "flag_rate_by_type": {
            t: round(flagged_by_type.get(t, 0) / type_counts[t], 4) for t in sorted(type_counts) if t != "untyped"
        },
        "entities": {
            "epstein": entity_profile(entities[EPSTEIN]),
            "maxwell": entity_profile(entities[MAXWELL]),
            "highest_mean_likelihood": top_by_likelihood["name"],
            "epstein_maxwell_shared_events": len(shared),
        },
    }
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()

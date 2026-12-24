import csv
import json
from collections import Counter

from pipeline.quotes import match_quote

SRC = "Please book the flight for Tuesday.\nI will meet you at the house, as we discussed."


def test_ignores_case_punctuation_and_line_breaks():
    assert match_quote("book the flight for tuesday I will meet you", SRC) == "exact"


def test_joined_passages_are_exact():
    assert match_quote("book the flight ... meet you at the house", SRC) == "exact"


def test_one_changed_word_in_a_long_quote_is_close():
    src = " ".join(f"word{i}" for i in range(40))
    assert match_quote(src.replace("word39", "other"), src) == "close"


def test_invented_or_empty_quote_is_unmatched():
    assert match_quote("send the money to the other account", SRC) == "unmatched"
    assert match_quote("", SRC) == "unmatched"


def test_counts_on_real_data():
    csv.field_size_limit(10**9)
    with open("scripts/data/filtered_relevant.csv", encoding="utf-8") as fh:
        text = {r["thread_id"]: r["full_thread_text"] for r in csv.DictReader(fh)}
    with open("data/frozen/paper_dataset.json", encoding="utf-8") as fh:
        events = [e for e in json.load(fh)["events"] if e["eventId"]]
    counts = Counter(
        match_quote(e["quotedEvidence"], e["subject"] + "\n" + text[e["threadId"]]) for e in events
    )
    assert counts == {"exact": 2379, "close": 126, "unmatched": 93}

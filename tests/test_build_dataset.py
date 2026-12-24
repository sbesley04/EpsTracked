"""Checks on the site's dataset, built from the real inputs."""

import json
import os
import re

import pytest

PRIVATE = os.environ.get("EPSTRACKED_PRIVATE_NAMES")
if not PRIVATE:
    pytest.skip("needs the private name file", allow_module_level=True)

from pipeline.build_dataset import build, load_inputs
from pipeline.names import slugify

ORIGINAL, SOURCES, NAMES, WITHHELD = load_inputs(PRIVATE)
ORIGINAL_EVENTS = [e for e in ORIGINAL["events"] if e["eventId"]]
DATA = build(ORIGINAL, SOURCES, NAMES, WITHHELD)


def test_totals():
    s = DATA["summary"]
    assert (s["totalEvents"], s["flaggedEvents"], s["totalThreads"]) == (2598, 1025, 786)
    assert s["totalEntities"] == len(DATA["entities"])
    assert sum(e["sourceTruncated"] for e in DATA["events"]) == 318


def test_every_link_comes_from_the_name_on_the_event():
    for old, new in zip(ORIGINAL_EVENTS, DATA["events"]):
        for role in ("actor", "recipient"):
            expected = [slugify(n) for n in NAMES[old[role].strip()].canonical]
            assert new[f"{role}Ids"] == expected


def test_merged_profiles_are_separated():
    by_id = {e["id"]: e for e in DATA["entities"]}
    assert by_id["john-sullivan"]["totalEvents"] == 1
    assert by_id["reid-weingarten"]["totalEvents"] >= 45
    assert "unnamed-accuser" not in by_id


def test_group_events_reach_each_person():
    event = next(n for o, n in zip(ORIGINAL_EVENTS, DATA["events"])
                 if o["recipient"].strip() == "Alan Dershowitz; Martin G. Weinberg")
    assert event["recipientIds"] == ["alan-dershowitz", "martin-g-weinberg"]


def test_old_ids_redirect_only_when_safe():
    assert DATA["legacyIds"]["ENT_000001"] == "jeffrey-epstein"
    for old_id in ("ENT_000000", "ENT_000007", "ENT_000011", "ENT_000012"):
        assert old_id not in DATA["legacyIds"]


def count_leaks(text):
    """How many withheld names are in the text. Only a number, so a failure prints no name."""
    for phrase in (t[1:] for t in WITHHELD if t.startswith("!")):
        text = re.sub(f"{re.escape(phrase)}|{slugify(phrase)}", "", text, flags=re.I)
    return sum(bool(re.search(rf"\b{re.escape(t)}\b", text, re.I)) for t in WITHHELD if not t.startswith("!"))


def test_withheld_names_do_not_appear():
    assert count_leaks(json.dumps(DATA, ensure_ascii=False)) == 0
    assert count_leaks(json.dumps(ORIGINAL, ensure_ascii=False)) > 0


def test_accusers_have_no_profile():
    shown = {slugify(r.display) for r in NAMES.values() if r.kind == "accuser"}
    assert not shown & {e["id"] for e in DATA["entities"]}


def test_no_person_level_scores():
    assert all("avgTraffickingLikelihood" not in e for e in DATA["entities"])


def test_build_is_repeatable_and_committed():
    assert build(ORIGINAL, SOURCES, NAMES, WITHHELD) == DATA
    assert json.load(open("epstracked-ui/src/data/dataset.json", encoding="utf-8")) == DATA

"""Checks on the reviewed name table itself."""

import json
import os
import re

import pytest

from pipeline.corrections import load_corrections
from pipeline.names import load_names, slugify

PRIVATE = os.environ.get("EPSTRACKED_PRIVATE_NAMES")
NAMES = load_names("data/curation/names.csv", PRIVATE)
PROFILE_KINDS = {"person", "organization"}

def words(s): return set(re.findall(r"[^\W\d_]{3,}", s.lower()))

@pytest.mark.skipif(not PRIVATE, reason="needs the private name file")
def test_every_name_in_the_data_has_exactly_one_row():
    with open("data/frozen/paper_dataset.json", encoding="utf-8") as fh:
        events = [e for e in json.load(fh)["events"] if e["eventId"]]
    in_events = {e[k].strip() for e in events for k in ("actor", "recipient")}
    in_corrections = {c.new for c in load_corrections("data/curation/event_corrections.csv")
                      if c.field in ("actor", "recipient")}
    assert set(NAMES) == in_events | in_corrections
    assert len(in_events) == 702

def test_only_identified_parties_have_a_canonical_name():
    for row in NAMES.values():
        assert bool(row.canonical) == (row.kind in PROFILE_KINDS), row

def test_a_canonical_name_sharing_no_word_with_its_surface_is_explained():
    for row in NAMES.values():
        for name in row.canonical:
            assert words(name) & words(row.surface) or row.note, row

@pytest.mark.skipif(not PRIVATE, reason="needs the private name file")
@pytest.mark.parametrize("surface", ["Michael", "Leon", "J", "Mike"])
def test_single_names_are_not_guessed(surface):
    assert NAMES[surface].kind == "ambiguous"

def test_known_decisions():
    assert NAMES["Reid Weingarten"].canonical == ("Reid Weingarten",)
    assert NAMES["Alan M. Dershowitz"].canonical == ("Alan Dershowitz",)
    assert NAMES["jeevacation"].canonical == ("Jeffrey Epstein",)
    assert NAMES["Jeffrey Sloman"].canonical == ("Jeffrey Sloman",)
    assert NAMES["Alan Dershowitz; Martin G. Weinberg"].canonical == ("Alan Dershowitz", "Martin G. Weinberg")
    assert NAMES[""].display == "Unknown"

def test_unnamed_people_stay_unnamed():
    for row in NAMES.values():
        if row.kind == "unnamed":
            assert "(" not in row.display, row

def test_slugs_are_unique():
    canon = {n for r in NAMES.values() for n in r.canonical}
    assert len({slugify(n) for n in canon}) == len(canon)

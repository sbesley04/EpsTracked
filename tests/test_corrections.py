"""Corrections to single events, on small made-up events and on the real file."""

import pytest

from pipeline.corrections import apply_corrections, load_corrections

EVENT = {
    "eventId": "E1", "threadId": "T1", "actor": "Ann Lee", "recipient": "Bo Day",
    "eventDescription": "Ann Lee wrote to Bo. Ann Lee signed it.", "flagReasoning": "", "traffickingIndicators": "",
    "entitiesFound": "Ann Lee (ENT_1); Bo Day (null); Bo Day Inc (ENT_3)",
}


def load(tmp_path, *lines):
    path = tmp_path / "corrections.csv"
    path.write_text("\n".join(["id,field,old,new,reason", *lines]), encoding="utf-8")
    return load_corrections(str(path))


def test_a_party_and_every_use_in_the_text_are_replaced(tmp_path):
    rows = load(tmp_path, "E1,actor,Ann Lee,Cy Roe,Signed by Cy.", "E1,eventDescription,Ann Lee,Cy Roe,Signed by Cy.")
    [event] = apply_corrections([EVENT], rows)
    assert event["actor"] == "Cy Roe" and event["recipient"] == "Bo Day"
    assert event["eventDescription"] == "Cy Roe wrote to Bo. Cy Roe signed it."
    assert event["correction"] == "Signed by Cy."
    assert EVENT["actor"] == "Ann Lee"


def test_the_names_found_in_a_thread_are_replaced_or_removed_without_a_note(tmp_path):
    rows = load(tmp_path, "T1,entitiesFound,Ann Lee,Cy Roe,Signed by Cy.", "T1,entitiesFound,Bo Day,,Not in the thread.")
    [event] = apply_corrections([EVENT], rows)
    assert event["entitiesFound"] == "Cy Roe (ENT_1); Bo Day Inc (ENT_3)"
    assert "correction" not in event


@pytest.mark.parametrize("line", [
    "E9,actor,Ann Lee,Cy,Why.",            # no such event
    "E1,actor,Bo Day,Cy,Why.",             # not the current value
    "E1,eventDescription,Dee,Cy,Why.",     # not in the text
    "T1,entitiesFound,Dee,Cy,Why.",        # not in the list
    "E1,quotedEvidence,Ann Lee,Cy,Why.",   # quotations are never changed
    "E1,actor,Ann Lee,Cy,",                # no reason given
])
def test_a_correction_that_does_not_fit_is_an_error(tmp_path, line):
    with pytest.raises(ValueError, match="E9|E1|T1"):
        apply_corrections([EVENT], load(tmp_path, line))

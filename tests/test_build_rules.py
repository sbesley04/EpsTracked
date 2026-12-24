"""Build rules on small made-up events, which need no private file."""

from pipeline.build_dataset import build
from pipeline.names import NameRow


def name(surface, *canonical, display=None, kind="person"):
    return NameRow(surface, display or surface, canonical, kind, "")


NAMES = {
    r.surface: r
    for r in (
        name("Ann Lee", "Ann Lee"),
        name("A. Lee", "Ann Lee", display="Ann Lee"),
        name("Bo Day", "Bo Day"),
        name("Ann Lee; Bo Day", "Ann Lee", "Bo Day"),
        name("Cy", display="unnamed woman", kind="unnamed"),
    )
}


def event(number, actor, recipient, **changes):
    return {
        "eventId": f"E{number}", "threadId": "T1", "subject": "", "eventType": "relational",
        "actor": actor, "actorEntityId": "ENT_1", "recipient": recipient, "recipientEntityId": "ENT_2",
        "eventDescription": "", "quotedEvidence": "", "flagReasoning": "", "traffickingIndicators": "",
        "traffickingFlag": False, "entitiesFound": "",
    } | changes


def run(*events, withheld=(), source="hello there"):
    return build({"events": list(events), "entities": []}, {"T1": source}, NAMES, list(withheld))


def test_both_spellings_and_a_joint_name_reach_one_profile():
    data = run(event(1, "Ann Lee", "Bo Day", traffickingFlag=True), event(2, "A. Lee", "Cy"),
               event(3, "Ann Lee; Bo Day", "Ann Lee"))
    ann = next(e for e in data["entities"] if e["id"] == "ann-lee")
    assert (ann["totalEvents"], ann["asActor"], ann["asRecipient"], ann["flaggedEvents"]) == (3, 3, 1, 1)
    assert data["connections"] == [{"source": "ann-lee", "target": "bo-day", "count": 2, "flaggedCount": 1}]
    assert ann["connections"] == ["bo-day"]


def test_withheld_words_go_from_every_text_field_after_the_quote_check():
    data = run(event(1, "Cy", "Bo Day", quotedEvidence="Cy Young met CY.", eventDescription="Cy's note; cycle",
                     entitiesFound="Cy (ENT_1); Bo Day (ENT_2); Cy Young (ENT_3)"),
               withheld=["Cy", "!Cy Young"], source="Cy Young met CY. [... truncated 9 chars]")
    e = data["events"][0]
    assert e["quoteMatch"] == "exact" and e["sourceTruncated"]
    assert e["quotedEvidence"] == "Cy Young met [name withheld]."
    assert e["eventDescription"] == "[name withheld]'s note; cycle"
    assert e["actor"] == "unnamed woman" and e["actorIds"] == []


def test_names_in_the_thread_are_listed_once_and_withheld_ones_left_out():
    data = run(event(1, "Ann Lee", "Bo Day",
                     entitiesFound="Ann Lee (ENT_1); A. Lee (ENT_4); Cy (ENT_2); Dee Roe (ENT_3); Hidden (ENT_5)"),
               withheld=["Hidden"])
    assert data["events"][0]["namedInThread"] == [
        {"name": "Ann Lee", "id": "ann-lee"}, {"name": "Dee Roe", "id": None}]


def test_the_record_with_no_id_is_dropped():
    assert run(event(1, "Ann Lee", "Bo Day"), event(2, "Ann Lee", "Bo Day", eventId=""))["summary"]["totalEvents"] == 1


def test_an_old_id_redirects_only_to_the_party_it_was_named_after():
    events = [event(1, "Ann Lee", "Cy")]
    for old_name, expected in (("A. Lee", {"ENT_1": "ann-lee"}), ("Bo Day", {}), ("Someone Else", {})):
        original = {"events": events, "entities": [{"id": "ENT_1", "name": old_name}]}
        assert build(original, {"T1": ""}, NAMES, [])["legacyIds"] == expected


def test_a_corrected_event_carries_the_reason():
    data = run(event(1, "Ann Lee", "Bo Day", correction="Signed by Ann."), event(2, "Ann Lee", "Bo Day"))
    assert data["events"][0]["correction"] == "Signed by Ann."
    assert "correction" not in data["events"][1]


def test_a_name_in_the_thread_links_only_to_a_profile_that_exists():
    data = run(event(1, "Ann Lee", "Cy", entitiesFound="Ann Lee (ENT_1); Bo Day (ENT_2)"))
    assert data["events"][0]["namedInThread"] == [{"name": "Ann Lee", "id": "ann-lee"}, {"name": "Bo Day", "id": None}]

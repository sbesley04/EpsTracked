# Stage 1: Data Corrections Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every event on the site appears only under the people it names, with its quote checked against the source.

**Architecture:** A small Python package, `pipeline/`, turns the original dataset plus a reviewed name table into a corrected `dataset.json`. The original is frozen for the paper. The site reads the corrected file through the existing `src/lib/data.ts`. Task 1 is a stopgap that can go live alone.

**Tech Stack:** Python 3.10+ (standard library, pytest), Next.js 16, TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-24-corpus-expansion-design.md`

## Global Constraints

- Victims and accusers never get a profile or a flagged count. Names withheld under the design's victim policy live only in a private file, never in the repository, a commit message or test output.
- No model or network calls in `pipeline/`. The same inputs must give a byte-identical output.
- `data/frozen/paper_dataset.json` is never edited (sha256 `ff74c8b98b5d43b0775d1b5442f590365a272a54d11cd9764303d4f7f858b755`).
- An old `ENT_` id is never evidence of who someone is. Only the name on the event is.
- No per-person averages or risk scores in the output or on the site.
- The trafficking-focused headline, navigation and flagged view stay as they are.
- Site checks: `cd epstracked-ui && npx tsc --noEmit && npm run lint && npm run build`.

## Review Focus

1. Two people with the same first name ("Michael", "Leon") must not merge: shown as text, no profile (Task 3).
2. A name with several people ("Alan Dershowitz; Martin Weinberg") must appear on each person's profile (Task 4).
3. An old shared link such as `/entities/ENT_000011` must not open a different person's profile (Task 5).
4. A quote joined with "..." from two real passages counts as exact, not as missing (Task 2).
5. An event whose actor and recipient are both unidentified must still open and read sensibly (Task 5).

## Files

| File | Responsibility |
|---|---|
| `data/frozen/paper_dataset.json` | Original dataset, input to the paper and to the rebuild |
| `data/curation/names.csv` | Reviewed decision for every name in the data |
| `pipeline/quotes.py` | Compare a quote with its source |
| `pipeline/names.py` | Load the name table and resolve names |
| `pipeline/build_dataset.py` | Build the corrected dataset |
| `tests/` | Unit tests, and checks on the real data |

---

### Task 1: Take down the wrong profiles

**Files:**
- Modify: `epstracked-ui/src/lib/data.ts`, `epstracked-ui/src/app/narrative/page.tsx`

**Interfaces:**
- Produces: `WITHHELD_ENTITY_IDS: ReadonlySet<string>` in `data.ts`; Task 5 deletes it.

- [x] **Step 1: Add the set**, with exactly these ids: `ENT_000000`, `ENT_000003`, `ENT_000007`, `ENT_000011`, `ENT_000012`, `ENT_000015`, `ENT_000048`, `ENT_000054`, `ENT_000107`, `ENT_000255`, `ENT_000284`, `null`. Comment: these profiles mix events about different people.
- [x] **Step 2: Apply it.** `getEntityById` returns `undefined`, and `getAllEntities` and `getConnectionsForEntity` leave out, any withheld id. The overview, entity list and thread sidebar then follow without changes.
- [x] **Step 3: Remove links to withheld profiles.** In the event page's "Named in this thread" list, show a name as plain text when `getEntityById(id)` is undefined.
- [x] **Step 4: Edit the narrative page.** Delete the John Sullivan section. The Maxwell section disappears through `getEntityById`. Remove sentences that cite "the unnamed accuser". Change "five people" to "people".
- [x] **Step 5: Verify.** Run the site checks, then `npm run start` and confirm `/entities/ENT_000011` and `/entities/null` return 404, `/entities/ENT_000001` returns 200, and `/narrative` does not contain "Sullivan".
- [x] **Step 6: Commit** as `Withhold entity profiles that mix different people`.

### Task 2: Freeze the paper's inputs and check quotes

**Files:**
- Create: `data/frozen/paper_dataset.json`, `pipeline/__init__.py`, `pipeline/quotes.py`, `tests/test_quotes.py`
- Modify: `README.md` (reproduction section), `scripts/paper_stats.py` (usage text), `requirements.txt` (add `pytest`), `results/corpus_stats.json` (regenerated)

**Interfaces:**
- Produces: `match_quote(quote: str, source: str) -> Literal["exact", "close", "unmatched"]`

- [ ] **Step 1: Copy** `epstracked-ui/src/data/dataset.json` to `data/frozen/paper_dataset.json` and confirm the sha256 in Global Constraints.
- [ ] **Step 2: Point the paper at the copy.** Change the dataset path in the README commands and the script's usage text. Regenerate `results/corpus_stats.json` with the README's `osaudit run` command.
- [ ] **Step 3: Verify the paper is unchanged.** `git diff results/corpus_stats.json` changes only the `provenance` block, and `osaudit` exits 0.
- [ ] **Step 4: Write the failing tests**

```python
import csv, json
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
    counts = Counter(match_quote(e["quotedEvidence"], e["subject"] + "\n" + text[e["threadId"]]) for e in events)
    assert counts == {"exact": 2379, "close": 126, "unmatched": 93}
```

- [ ] **Step 5: Run** `python -m pytest tests/test_quotes.py -v`. Expected: FAIL, no module `pipeline.quotes`.
- [ ] **Step 6: Implement `match_quote`.** Normalize both sides: runs of `\W` become one space, then lowercase and strip. Rules in order: empty is `unmatched`; a substring is `exact`; split the raw quote on `...`, `…`, `|`, ` / ` and `;`, drop normalized pieces of 8 characters or fewer, and if any remain and all are substrings it is `exact`; if at least 80% of the quote's 4-word windows are substrings it is `close` (a quote under 4 words is one window); otherwise `unmatched`.
- [ ] **Step 7: Run the tests.** Expected: 5 passed.
- [ ] **Step 8: Commit** as `Freeze paper dataset and add quote checking`.

### Task 3: The reviewed name table

**Files:**
- Create: `data/curation/names.csv`, `data/curation/README.md`, `pipeline/names.py`, `tests/test_names.py`

**Interfaces:**
- Produces:
  - `NameRow(surface: str, display: str, canonical: tuple[str, ...], kind: str, note: str)`, a frozen dataclass
  - `load_names(path: str, private_path: str | None = None) -> dict[str, NameRow]`, keyed by `surface`, combining both files; raises `ValueError` on a duplicate surface or unknown kind
  - `load_withheld_terms(private_path: str) -> list[str]`, the names to remove from free text
  - `slugify(name: str) -> str`, for example `"Marie Villafaña"` to `"marie-villafana"`

**The table.** Columns: `surface,display,canonical,kind,note`. One row for each distinct stripped `actor` or `recipient` value in the frozen dataset: 702 rows, including the blank one.

| kind | Use for | canonical | Profile |
|---|---|---|---|
| `person`, `organization` | An identified party | Full name; several joined with `\|` | Yes |
| `accuser` | A victim or accuser who has publicly identified themselves; `display` is their name | empty | No |
| `unnamed` | A described but unidentified person or group ("unnamed woman", "Jane Doe") | empty | No |
| `unknown` | Blank, "unknown sender" and similar | empty | No |
| `ambiguous` | A single name or fragment that could be several people ("Michael", "Leon", "J") | empty | No |

**Private file.** Rows whose surface names a victim or accuser who has not publicly identified themselves go in a CSV outside the repository, at the path in `EPSTRACKED_PRIVATE_NAMES`. It has the same columns plus `withheld_terms` (joined with `|`). Those rows are `unnamed`, with a `display` such as "unnamed accuser". `*.private.csv` is added to `.gitignore`. Tests that need the full table skip when the variable is unset; the author's run must not skip them.

- [ ] **Step 1: Write the failing tests**

```python
import json, os, re
import pytest
from pipeline.names import load_names, slugify

PRIVATE = os.environ.get("EPSTRACKED_PRIVATE_NAMES")
NAMES = load_names("data/curation/names.csv", PRIVATE)
PROFILE_KINDS = {"person", "organization"}

def words(s): return set(re.findall(r"[^\W\d_]{3,}", s.lower()))

@pytest.mark.skipif(not PRIVATE, reason="needs the private name file")
def test_every_name_in_the_data_has_exactly_one_row():
    with open("data/frozen/paper_dataset.json", encoding="utf-8") as fh:
        events = [e for e in json.load(fh)["events"] if e["eventId"]]
    assert set(NAMES) == {e[k].strip() for e in events for k in ("actor", "recipient")}
    assert len(NAMES) == 702

def test_only_identified_parties_have_a_canonical_name():
    for row in NAMES.values():
        assert bool(row.canonical) == (row.kind in PROFILE_KINDS), row

def test_a_canonical_name_sharing_no_word_with_its_surface_is_explained():
    for row in NAMES.values():
        for name in row.canonical:
            assert words(name) & words(row.surface) or row.note, row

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
    assert slugify("A. Marie Villafaña") == "a-marie-villafana"
    assert len({slugify(n) for n in canon}) == len(canon)
```

- [ ] **Step 2: Run** `python -m pytest tests/test_names.py -v`. Expected: FAIL, no module `pipeline.names`.
- [ ] **Step 3: Implement `pipeline/names.py`** to the interfaces above.
- [ ] **Step 4: Fill in the table.** Decide each row from its name and events, reading the thread when unsure. Merge spelling variants of one person ("Alexander Acosta" and "Alex Acosta") only when the threads agree, and say so in `note`. When still unsure, use `ambiguous`. For `unnamed` rows, `display` drops anything in parentheses, because some of those contain names. Ignore the old ids.
- [ ] **Step 5: Document** the columns and rules in `data/curation/README.md`.
- [ ] **Step 6: Run the tests.** Expected: all pass.
- [ ] **Step 7: Author review.** List for the author every `person` row with 5 or more events, every merge of differing names, and every `accuser` row. Apply their corrections before continuing.
- [ ] **Step 8: Commit** as `Add reviewed name table`.

### Task 4: Build the corrected dataset

**Files:**
- Create: `pipeline/build_dataset.py`, `tests/test_build_dataset.py`
- Modify: `epstracked-ui/src/data/dataset.json` (generated)

**Interfaces:**
- Consumes: `match_quote`, `load_names`, `slugify`
- Produces: `build(original: dict, sources: dict[str, str], names: dict[str, NameRow], withheld: list[str]) -> dict`, and the command `python -m pipeline.build_dataset`, which writes the site's dataset with `ensure_ascii=False`
- Output keys: `events`, `entities`, `connections`, `summary`, `legacyIds`

**Output changes**

- Event: drops `actorEntityId`, `recipientEntityId` and `entitiesFound`. Adds `actorIds: string[]`, `recipientIds: string[]`, `quoteMatch`, `sourceTruncated: boolean`, and `namedInThread: {name: string, id: string | null}[]`. `actor` and `recipient` become the row's `display`.
- `namedInThread` comes from the names in `entitiesFound`. `id` is set only when the name is a table row with one canonical name.
- `sourceTruncated` is true when the thread text contains `[... truncated`.
- Entity: `id` (slug), `name`, `kind`, `asActor`, `asRecipient`, `totalEvents` (distinct events), `flaggedEvents`, `connectionCount`, `connections`, `eventTypes`. No average likelihood.
- Connection: one per pair of different entities in the same event, `source < target`, with `count` and `flaggedCount`.
- `legacyIds`: old id to slug, only when at least 90% of that id's links resolve to that one slug.
- Quotes are compared first. Then each withheld term is replaced with "[name withheld]" in every text field, matching whole words in any case.
- The command stops with an error when `EPSTRACKED_PRIVATE_NAMES` is unset.
- The record with an empty `eventId` is dropped. Lists are sorted by id, events in original order.

- [ ] **Step 1: Write the failing tests**, using a module fixture `DATA` that calls `build` on the real inputs. The module skips when `EPSTRACKED_PRIVATE_NAMES` is unset

```python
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

def test_withheld_names_do_not_appear():
    text = json.dumps(DATA, ensure_ascii=False)
    leaks = sum(bool(re.search(rf"\b{re.escape(t)}\b", text, re.I)) for t in WITHHELD)
    assert leaks == 0  # a count, so a failure does not print a name

def test_accusers_have_no_profile():
    shown = {slugify(r.display) for r in NAMES.values() if r.kind == "accuser"}
    assert not shown & {e["id"] for e in DATA["entities"]}

def test_no_person_level_scores():
    assert all("avgTraffickingLikelihood" not in e for e in DATA["entities"])

def test_build_is_repeatable_and_committed():
    assert build(ORIGINAL, SOURCES, NAMES, WITHHELD) == DATA
    assert json.load(open("epstracked-ui/src/data/dataset.json", encoding="utf-8")) == DATA
```

- [ ] **Step 2: Run them.** Expected: FAIL, no module `pipeline.build_dataset`.
- [ ] **Step 3: Implement `build` and the command.**
- [ ] **Step 4: Run** `python -m pipeline.build_dataset`, then all tests. Expected: all pass. Leave the commit to Task 5, because the site does not compile against the new shape yet.

### Task 5: Show the corrected data

**Files:**
- Modify: `epstracked-ui/src/lib/types.ts`, `src/lib/data.ts`, `src/app/entities/[entityId]/page.tsx`, `src/app/events/[eventId]/page.tsx`, `src/app/threads/[threadId]/page.tsx`, `src/components/Quote.tsx`, `src/components/EventsTable.tsx`, `src/app/narrative/page.tsx`, and any other file `tsc` reports

**Interfaces:**
- Consumes: the Task 4 output
- Produces: `entityIdsOf(event: EpsEvent): string[]` (distinct, actors first) and `resolveLegacyId(id: string): string | undefined`, both in `data.ts`

- [ ] **Step 1: Update the types** to match Task 4, and delete `WITHHELD_ENTITY_IDS`.
- [ ] **Step 2: Use `entityIdsOf`** wherever a page compares or collects the old id fields.
- [ ] **Step 3: Narrative ids.** Change the `ENT_` ids in `narrative/page.tsx` to slugs. `tsc` cannot catch these, and the page silently drops a person it cannot find.
- [ ] **Step 4: Old links.** On an entity page, an id found by `resolveLegacyId` calls `permanentRedirect` to the new page. Any other unknown id is a 404.
- [ ] **Step 5: Names without a profile** show as plain text everywhere, including "Named in this thread".
- [ ] **Step 6: Label quotes** wherever one is shown. `exact`: no label. `close`: "Wording differs slightly from the source." `unmatched`: no quotation styling, and "Model's paraphrase. These words were not found in the source text."
- [ ] **Step 7: Label cut threads** on thread and event pages: "Only the first 4,000 characters of this thread were analyzed."
- [ ] **Step 8: Verify.** Run the site checks. Then with `npm run start` and Playwright, confirm:
  - `/entities/ENT_000001` ends at `/entities/jeffrey-epstein`
  - `/entities/ENT_000011` returns 404
  - `/entities/john-sullivan` shows 1 event
  - `/narrative` shows a section for every person listed in the file
  - an event with two unidentified parties, one `unmatched` quote and one cut thread each show the right text
  - no page scrolls sideways at 390 px wide
- [ ] **Step 9: Commit** the dataset, builder, tests and site together as `Rebuild entity profiles from the names on each event`.

### Task 6: Correct the written claims

**Files:**
- Modify: `epstracked-ui/src/app/narrative/page.tsx`, `epstracked-ui/src/app/methodology/page.tsx`, `README.md`

- [ ] **Step 1: Narrative.** Restore Ghislaine Maxwell with her corrected events. Compute every number from the data when the page renders, and keep the paragraphs free of typed-in counts. Check each remaining sentence against the corrected events, and delete any that no longer holds.
- [ ] **Step 2: Methodology.** Add a dated "Corrections" section: some profiles had combined events about different people; profiles were rebuilt from the names on each event; quotes are now checked, with the three counts; 60 of the threads shown were analyzed only in part.
- [ ] **Step 3: README.** Update the totals from `summary`, and document `python -m pipeline.build_dataset` and `python -m pytest`. State that the paper's numbers come from the frozen dataset.
- [ ] **Step 4: Verify.** All Python tests and site checks pass, `osaudit` exits 0, and `grep -rn "unnamed accuser" epstracked-ui/src --include=*.tsx` finds nothing.
- [ ] **Step 5: Commit** as `Correct narrative and document the data corrections`.

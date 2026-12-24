# EpsTracked expansion: design

Date: 2026-12-24. Status: direction approved; this document records it.

## Intent

EpsTracked covers one release of one file type: House Oversight emails from November 2025. This
expansion adds the other released files, handles new releases as they appear, and adds features that
make the larger corpus useful to journalists, researchers and the public.

**The site stays presented as a trafficking-focused tool.** Its headline, navigation, flagged view and
methodology keep that framing. Other material supports it: every document becomes searchable, but only
documents that pass the relevance filter get full event extraction and scoring.

## Goals

- Correct what is wrong in the published data before adding to it.
- Cover DOJ Data Sets 1-12, court filings, House Oversight transcripts, financial records and flight logs.
- Notice new, changed and removed files within a day, and publish results only after review.
- Let a reader get from any claim to the official source page.

## Non-goals

- Full event extraction on every document.
- Hosting source PDFs, images, audio or video. The site links to the official copy.
- Person-level risk scores or rankings.

## Anti-goals (any of these is a failure even if the software works)

- An event shown on the profile of someone it is not about.
- A victim's name published because a redaction failed upstream.
- A quotation that is not in the source.
- Identifying people from their faces in photos or video.

## What is wrong today

Measured on `epstracked-ui/src/data/dataset.json` (2,599 events).

| Problem | Extent | Cause |
|---|---|---|
| Different people merged into one profile | About 300 of 3,856 profile links. "John Sullivan": 146 of 147. "Thorbjon Jagland": 91 of 97. "Bill Clinton": about 40 of 143. "Ghislaine Maxwell": 17 of 127, including 6 that are about an accuser | `EntityRegistry.get_or_create` matches on any alias, and stage 1 returned pronouns ("I", "he", "my") as aliases |
| Unidentified people merged into one "unnamed accuser" | 1,265 links, 422 of them blank | Every unresolved name was given `ENT_000000` |
| Quotes not found in the stored source | 93 not found, 126 close but not verbatim | Model paraphrase; no check after extraction |
| Threads cut at 4,000 characters | 65 of 896 threads; 318 events come from cut threads | `truncate_text(..., max_chars=4000)` in the filter output, which extraction then read |
| An empty record | 1 | Failed extraction kept as an event |
| Dataset builder missing from the repository | - | The step from extraction output to `dataset.json` was never committed |

Each event still carries the actor and recipient names the model wrote, so profiles can be rebuilt from
those names without new model calls. The flag evaluation (precision, recall, F1) is per event and does
not depend on profiles. The preprint's entity figures do depend on them.

## Sources

| Source | What it adds | Notes |
|---|---|---|
| `kabasshouse/epstein-data` (Hugging Face, CC BY 4.0) | Text of 1,430,678 documents, including DOJ Data Sets 1-12 and 11,145 court filings; 49,770 extracted transactions | Pin a commit. Its card lists known errors, and `document_type` is empty for 480,823 re-read documents |
| `justice.gov/epstein` | Official copy and link for each `EFTA` document | Authority on what is currently published |
| `oversight.house.gov` | Transcripts (Ruemmler, July 2026; Staley, August 2026), reports, estate releases | |
| CourtListener | New filings in the tracked dockets | |

No date is set for the next DOJ release. The second transparency law, reported as enacted on
2026-12-17, sets none, so the design watches for releases and does not plan around a date.

## Stages

Each stage gets its own plan and can ship alone.

### Stage 1: correct the live data

Take down the wrong profiles, rebuild profiles from a reviewed name table, check every quote, label
cut threads, and commit the missing builder. No model calls. Plan:
`docs/superpowers/plans/2026-12-24-stage-1-data-corrections.md`.

### Stage 2: storage and DOJ emails

- A database replaces the bundled JSON file. Each document records its source, release, type, official
  URL, page count, text hash, status and the date last seen.
- One pipeline package replaces the per-person extraction scripts: filter, extract, normalize, score,
  check quotes, resolve names. It is resumable, uses batch requests, and records model and prompt version.
- Documents are split, never truncated.
- Name resolution never uses pronouns or single words as aliases, and proposes merges for review.
- The 65 cut threads are re-extracted in full.
- A pilot of 500 emails sets the real cost and quality before the full run.

### Stage 3: transcripts and court filings

Split by speaker turn (transcripts) or numbered section (filings). Record who is speaking, whether it is
sworn testimony, allegation, ruling or argument, and the page and line.

### Stage 4: financial records and flight logs

Structured tables, not narrative events: date, parties, amount, account type; or date, route, aircraft,
passengers as written. Searchable, linked to people and to nearby events. Not scored for trafficking.

### Stage 5: release watcher

A daily job checks the DOJ, House Oversight and court sources, and records new, changed and removed
files. New files run through the pipeline into a "pending" state. Nothing pending is public until
approved. A file removed at the source is hidden on the site the same day.

### Stage 6: photos, handwriting, audio and video

Handwriting and photos get text and a neutral description; audio and video get transcripts. No face
identification and no display of the media.

### Features, delivered with the stage that makes them possible

- Stage 2: full-text search, filters by file type and release, source link on every document.
- Stage 3: page-and-line citations, and speaker filter.
- Stage 4: money and travel views.
- Stage 5: a "what's new" page per release, and an update feed.
- After Stage 3: a timeline that groups events described in several documents, showing how many
  independent documents support each one and whether they only repeat one another.

## Rules for every stage

- **Victim privacy.** Do not process documents DOJ has removed. Before publishing a document's results,
  confirm it is still listed officially. Screen results for victim names; the list used for screening
  is never committed to the repository.
- **Quality gate.** A new document type goes public only after about 100 hand-labeled events reach
  F1 >= 0.75, the target used in the paper. A model change repeats this check on the existing labels.
- **Allegations stay labeled as allegations,** with their source.
- **Every quote is checked** against the source text, and labeled when it is not exact.

## Cost

About $170 to filter the whole archive and $160 to extract from the relevant share, with Claude Haiku
5.5 at batch prices. This assumes email-length documents, the token use of the current scripts and the
current 18% relevance rate. Long filings and model reasoning raise it. The Stage 2 pilot replaces this
estimate with a measured one.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **Search everything, extract from what is relevant (chosen)** | Broad coverage and a clear focus; needs a database |
| Extract events from everything | Several times the cost, and most events would be irrelevant to the site's purpose |
| Keep adding to the bundled file | Least work, but the 5 MB file is already loaded whole and cannot support search at this size |

## Left to the builder

Database product and schema, job runner, search ranking, and page layouts within the current visual style.

## Open question for the author

The preprint's entity figures (515 entities; Maxwell in 127 events and 48 shared with Epstein) come from
the merged profiles. Stage 1 keeps the paper's inputs frozen so its numbers still reproduce. Whether to
revise the paper is the author's decision.

# EpsTracked — Document Analysis Dashboard

An interactive NLP pipeline and web dashboard for exploring extracted events, entities, and indicators from the publicly released Epstein document corpus.

**Live app:** [eps-tracked.vercel.app](https://eps-tracked.vercel.app)

---

## Overview

EpsTracked processes thousands of documents from the U.S. House Oversight Committee's Epstein document release (sourced via HuggingFace) and surfaces structured, searchable insights through a full-stack web application.

The pipeline extracts discrete events, identifies named entities, classifies event types, and assigns probabilistic trafficking likelihood scores — all surfaced through an interactive React dashboard.

**At a glance:**
- 2,598 extracted events across 786 document threads
- 263 people and organizations with a profile
- 1,025 flagged events (39% of total)

---

## Features

### Backend (Python)
- **LLM-based event extraction** — uses large language model prompting to identify and structure discrete events from raw document text, capturing actor, recipient, description, and event type
- **Entity resolution** — identifies and deduplicates named entities (people, organizations) across the full corpus
- **Event classification** — categorizes events into six types: Communicative, Reported Allegation, Concealment, Relational, Realized, and Financial
- **Trafficking likelihood scoring** — assigns each event a probabilistic score based on content signals
- **Corpus ingestion pipeline** — loads and preprocesses documents from HuggingFace datasets, handling OCR artifacts and document metadata

### Frontend (TypeScript / React)
- **Overview** — every event drawn as one mark, regrouped by year, type, or likelihood
- **Events view** — browsable, filterable list of all extracted events with actor/recipient, description, type, and likelihood score; each opens in place to show its quoted source text
- **Entities view** — all 263 people and organizations with connection counts, event totals, and flagging rates
- **Flagged view** — the 1,025 events the model flagged
- **Threads view** — source document thread browser, with a page per thread showing its quoted evidence
- **Methodology view** — the pipeline, how accurate the flag is, and how to read it
- **Sharing and export** — filters are kept in the URL, and any filtered list downloads as CSV
- **Narrative view** — synthesized narrative across the corpus

---

## Tech Stack

| Layer | Technology |
|---|---|
| NLP / Data pipeline | Python, LLM-based extraction (OpenAI / Anthropic APIs) |
| Data processing | pandas, Jupyter Notebook |
| Data source | HuggingFace Datasets |
| Frontend | React, TypeScript |
| Deployment | Vercel |

---

## Project Context

Built as a Computational Linguistics course project (CS/QTM/LING 329) at Emory University, Spring 2026. The goal was to apply modern NLP techniques — specifically LLM-based structured extraction — to a large, real-world document corpus and make the results accessible through a purpose-built interface.

The project demonstrates an end-to-end pipeline from raw document ingestion through structured extraction, entity resolution, and interactive visualization — built and deployed solo.

---

## Repository Structure

```
EpsTracked/
├── scripts/          # Python pipeline: ingestion, extraction, scoring
├── pipeline/         # Builds the site's dataset from the frozen one
├── data/             # Frozen paper dataset, reviewed name table, hand labels
├── tests/            # Tests for pipeline/
├── epstracked-ui/    # React/TypeScript frontend (current)
├── epstracked-ui-v1/ # Initial frontend iteration
└── README.md
```

---

## Author

**Sam Besley** — [github.com/sbesley04](https://github.com/sbesley04) · [linkedin.com/in/sbesley](https://www.linkedin.com/in/sbesley)  
B.S. Data Science, International Studies — Emory University '26

---

## Building the site's dataset

`epstracked-ui/src/data/dataset.json` is generated, so do not edit it by hand:

```bash
pip install -r requirements.txt
export EPSTRACKED_PRIVATE_NAMES=/path/to/names.private.csv
python -m pipeline.build_dataset
python -m pytest
```

The build starts from `data/frozen/paper_dataset.json`, corrects the events in
`data/curation/event_corrections.csv`, links each event to profiles through the reviewed
names in `data/curation/names.csv`, checks every quotation against its source
thread, and withholds the names of victims who have not spoken publicly. The private file is
described in `data/curation/README.md`. Without it the build stops, and the tests that need it
are skipped.

The paper's numbers come from the frozen dataset, so its counts of people differ from the site's.

---

## Reproducing the paper's numbers

The preprint's LaTeX source is in `paper/`. Every number in its Results section comes from a
committed results file, produced from committed data by a committed script, and the
repository is checked with [osaudit](https://github.com/ASSERT-KTH/osaudit) (`osaudit.toml`).

| Paper | Produced by | Data |
|---|---|---|
| §4.1–4.3 corpus counts, event types, flag rates, entity figures | `python scripts/paper_stats.py scripts/data/filtered_relevant.csv data/frozen/paper_dataset.json` | `results/corpus_stats.json` |
| Table 2 (precision, recall, F1), Round 7 agreement (Cohen's κ) | `python scripts/eval_metrics.py data/annotations` | `results/trafficking_eval.json` |
| Figure 1 | `python scripts/make_figures.py results/corpus_stats.json paper/figures` | `paper/figures/*.pdf` |

Results files are written through `osaudit run`, which records the command, the sha256 of each
input and the commit in a `provenance` block:

```bash
pip install -r requirements.txt
osaudit run --input scripts/data/filtered_relevant.csv --input data/frozen/paper_dataset.json \
  -o results/corpus_stats.json -- python3 scripts/paper_stats.py scripts/data/filtered_relevant.csv data/frozen/paper_dataset.json
osaudit run --input data/annotations -o results/trafficking_eval.json -- python3 scripts/eval_metrics.py data/annotations
osaudit            # silent and exit 0 when every number is traced
```

**Data.** The emails come from the U.S. House Oversight Committee's November 12, 2025 release
of Epstein estate documents, as threaded by the Hugging Face dataset
`notesbymuneeb/epstein-emails` (`scripts/sample_data.py`). The relevance filter
(`scripts/filtering_prompt.py`) kept the 896 threads in `scripts/data/filtered_relevant.csv`;
the extraction pipeline (`scripts/Entity Extraction/Jason_entity_extraction_Round4.py`,
Claude Haiku 4.5) produced the final events in `data/frozen/paper_dataset.json`.

**Hand labels.** `data/annotations/round{3,4,6,7}_trafficking_labels.xlsx` are the annotation
workbooks for the evaluated calibration rounds, exported from the team's shared drive; the
labeling criteria are in the paper. `data/annotations/evaluation_results_as_reported.csv` is the
team's original summary sheet, kept for transparency: some of its values differ from those
recomputed by `scripts/eval_metrics.py`, and the paper reports the recomputed ones.

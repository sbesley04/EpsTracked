"""Trafficking-flag evaluation: precision, recall and F1 of the model's
trafficking_flag against the annotators' hand labels, for each evaluated
calibration round, plus inter-annotator agreement for Round 7.

Reads the annotation workbooks exported from the team's Google Drive
(data/annotations/round*_trafficking_labels.xlsx) and prints one JSON object.

Usage:
    python scripts/eval_metrics.py data/annotations

Events whose model flag or hand label is missing or not TRUE/FALSE
(e.g. "?", "ERROR", "NULL") are excluded from that annotator's scores.
"""

import json
import sys
from pathlib import Path

import openpyxl

# (round, workbook, sheet, hand-label column index (0-based), annotator)
SOURCES = [
    ("round3", "round3_trafficking_labels.xlsx", "extraction_results_round3（EF)", 9, "annotator_1"),
    ("round4", "round4_trafficking_labels.xlsx", "(BW) extraction_results_round4", 12, "annotator_2"),
    ("round6", "round6_trafficking_labels.xlsx", "(EF) extraction_results_round6_", 19, "annotator_1"),
    ("round7", "round7_trafficking_labels.xlsx", "工作表1", 13, "annotator_2"),
    ("round7", "round7_trafficking_labels.xlsx", "工作表1", 14, "annotator_1"),
]


def as_bool(value):
    text = "" if value is None else str(value).strip().upper()
    if text == "TRUE":
        return True
    if text == "FALSE":
        return False
    return None


def load(folder: Path, workbook: str, sheet: str, label_col: int):
    ws = openpyxl.load_workbook(folder / workbook, read_only=True, data_only=True)[sheet]
    rows = ws.iter_rows(values_only=True)
    header = list(next(rows))
    flag_col = header.index("trafficking_flag")
    out = []
    for row in rows:
        if not row or not row[0]:
            continue
        out.append({"thread": row[0], "model": as_bool(row[flag_col]), "human": as_bool(row[label_col])})
    return out


def scores(items):
    pairs = [(x["model"], x["human"]) for x in items if x["model"] is not None and x["human"] is not None]
    tp = sum(1 for m, h in pairs if m and h)
    fp = sum(1 for m, h in pairs if m and not h)
    fn = sum(1 for m, h in pairs if h and not m)
    tn = len(pairs) - tp - fp - fn
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return {
        "events": len(items),
        "threads": len({x["thread"] for x in items}),
        "labeled": len(pairs),
        "tp": tp, "fp": fp, "fn": fn, "tn": tn,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
    }


def kappa(a, b):
    pairs = [(x["human"], y["human"]) for x, y in zip(a, b) if x["human"] is not None and y["human"] is not None]
    n = len(pairs)
    agree = sum(1 for x, y in pairs if x == y)
    pa = sum(1 for x, _ in pairs if x) / n
    pb = sum(1 for _, y in pairs if y) / n
    pe = pa * pb + (1 - pa) * (1 - pb)
    return {"events": n, "agree": agree, "agreement": round(agree / n, 4), "kappa": round((agree / n - pe) / (1 - pe), 4)}


def main():
    folder = Path(sys.argv[1])
    result = {}
    loaded = {}
    for rnd, wb, sheet, col, who in SOURCES:
        items = load(folder, wb, sheet, col)
        loaded[(rnd, who)] = items
        result.setdefault(rnd, {})[who] = scores(items)
    r7 = result["round7"]
    names = [k for k in r7 if k.startswith("annotator")]
    r7["mean"] = {m: round(sum(r7[a][m] for a in names) / len(names), 4) for m in ("precision", "recall", "f1")}
    r7["agreement"] = kappa(loaded[("round7", "annotator_1")], loaded[("round7", "annotator_2")])
    result["best_f1"] = max(v["f1"] for r in ("round3", "round4", "round6", "round7") for k, v in result[r].items() if k.startswith("annotator"))
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()

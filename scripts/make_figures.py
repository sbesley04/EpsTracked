"""Draw Figure 1 of the paper from results/corpus_stats.json.

Usage:
    python scripts/make_figures.py results/corpus_stats.json paper/figures
"""

import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

LABELS = {
    "reported_allegation": "Reported\nallegation",
    "communicative": "Communicative",
    "relational": "Relational",
    "realized": "Realized",
    "concealment": "Concealment",
    "financial": "Financial",
}


def bar(ax, keys, values, fmt, xlabel, xmax):
    ax.barh([LABELS[k] for k in keys][::-1], values[::-1], color="#4a6fa5")
    for i, v in enumerate(values[::-1]):
        ax.text(v + xmax * 0.012, i, fmt(v), va="center", fontsize=7)
    ax.set_xlabel(xlabel, fontsize=8)
    ax.tick_params(labelsize=7)
    ax.spines[["top", "right"]].set_visible(False)
    ax.set_xlim(0, xmax)


def main():
    stats = json.loads(Path(sys.argv[1]).read_text())
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)

    counts = {k: v for k, v in stats["event_types"].items() if k in LABELS}
    keys = sorted(counts, key=counts.get, reverse=True)
    fig, ax = plt.subplots(figsize=(3.3, 2.3))
    bar(ax, keys, [counts[k] for k in keys], str, "Extracted events", 1200)
    fig.tight_layout()
    fig.savefig(out / "event_counts.pdf")

    rates = stats["flag_rate_by_type"]
    keys = sorted(rates, key=rates.get, reverse=True)
    fig, ax = plt.subplots(figsize=(3.3, 2.3))
    bar(ax, keys, [rates[k] for k in keys], lambda v: f"{v:.2f}", "Share of events flagged", 0.7)
    fig.tight_layout()
    fig.savefig(out / "flag_rate.pdf")


if __name__ == "__main__":
    main()

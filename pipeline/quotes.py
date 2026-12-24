"""Compare a quotation with the text it is supposed to come from."""

import re
from typing import Literal

QuoteMatch = Literal["exact", "close", "unmatched"]

_JOINS = re.compile(r"\.\.\.|…|\|| / |;")
_WINDOW = 4  # words
_CLOSE_SHARE = 0.8
_MIN_PIECE = 8  # characters; shorter pieces match almost anywhere


def _normalize(text: str) -> str:
    return re.sub(r"\W+", " ", text or "").lower().strip()


def match_quote(quote: str, source: str) -> QuoteMatch:
    """Say whether `quote` is in `source`, ignoring case, punctuation and spacing.

    A quote that joins several real passages ("first ... second") is exact.
    """
    wanted, text = _normalize(quote), _normalize(source)
    if not wanted:
        return "unmatched"
    if wanted in text:
        return "exact"

    pieces = [p for p in map(_normalize, _JOINS.split(quote)) if len(p) > _MIN_PIECE]
    if pieces and all(p in text for p in pieces):
        return "exact"

    words = wanted.split()
    windows = [" ".join(words[i : i + _WINDOW]) for i in range(max(1, len(words) - _WINDOW + 1))]
    found = sum(w in text for w in windows)
    return "close" if found / len(windows) >= _CLOSE_SHARE else "unmatched"

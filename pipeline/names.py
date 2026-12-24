"""Load the reviewed table of who each name in the data refers to."""

import csv
import re
import unicodedata
from dataclasses import dataclass

PROFILE_KINDS = frozenset({"person", "organization"})
KINDS = PROFILE_KINDS | {"accuser", "unnamed", "unknown", "ambiguous"}

# Letters that Unicode does not split into a base letter and an accent.
_LETTERS = str.maketrans({"ø": "o", "Ø": "O", "ł": "l", "Ł": "L", "ß": "ss", "æ": "ae", "Æ": "AE"})


@dataclass(frozen=True)
class NameRow:
    surface: str
    display: str
    canonical: tuple[str, ...]
    kind: str
    note: str


def _split(value: str | None) -> tuple[str, ...]:
    return tuple(part.strip() for part in (value or "").split("|") if part.strip())


def _read(path: str) -> list[dict[str, str]]:
    with open(path, encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def load_names(path: str, private_path: str | None = None) -> dict[str, NameRow]:
    """Return the rows of both files keyed by surface.

    Errors give a file and row number, never a name, because one of the files
    is private.
    """
    names: dict[str, NameRow] = {}
    for source in filter(None, (path, private_path)):
        for number, row in enumerate(_read(source), start=1):
            if row["kind"] not in KINDS:
                raise ValueError(f"{source}, row {number}: unknown kind")
            if row["surface"] in names:
                raise ValueError(f"{source}, row {number}: this surface already has a row")
            names[row["surface"]] = NameRow(
                row["surface"], row["display"], _split(row["canonical"]), row["kind"], row["note"]
            )
    return names


def load_withheld_terms(private_path: str) -> list[str]:
    """Return the names to remove from free text, in file order."""
    return list(dict.fromkeys(term for row in _read(private_path) for term in _split(row["withheld_terms"])))


def slugify(name: str) -> str:
    plain = unicodedata.normalize("NFKD", name.translate(_LETTERS)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")

import pytest
from pipeline.names import load_names, load_withheld_terms, slugify

HEADER = "surface,display,canonical,kind,note"

def write(path, *rows, header=HEADER):
    path.write_text("\n".join((header, *rows)) + "\n", encoding="utf-8")
    return str(path)

def test_private_rows_are_combined_and_their_terms_loaded(tmp_path):
    public = write(tmp_path / "a.csv", "Ann Lee,Ann Lee,Ann Lee,person,")
    private = write(tmp_path / "b.csv", "Real Name,unnamed accuser,,unnamed,,Real Name|R. Name",
                    header=HEADER + ",withheld_terms")
    assert set(load_names(public, private)) == {"Ann Lee", "Real Name"}
    assert load_withheld_terms(private) == ["Real Name", "R. Name"]

def test_a_repeated_surface_is_refused_without_printing_it(tmp_path):
    row = "Ann Lee,Ann Lee,Ann Lee,person,"
    with pytest.raises(ValueError) as error:
        load_names(write(tmp_path / "a.csv", row), write(tmp_path / "b.csv", row))
    assert "Ann Lee" not in str(error.value)

def test_an_unknown_kind_is_refused(tmp_path):
    with pytest.raises(ValueError):
        load_names(write(tmp_path / "a.csv", "Ann Lee,Ann Lee,Ann Lee,persn,"))

def test_slugs_drop_accents_and_punctuation():
    assert slugify("A. Marie Villafaña") == "a-marie-villafana"
    assert slugify("Thorbjørn Jagland") == "thorbjorn-jagland"

"""Cross-system themes, SOURCES for Prompt 3 and the six_ai validator. Runs on real engine readings."""
import json
import re

import pytest

import six_ai
import six_text
import themes
from test_six_text import BASE, reading


@pytest.fixture(scope="module")
def lib():
    return six_text.load_library(require_approved=False)


@pytest.fixture(scope="module")
def tags():
    return themes.load_tags(require_approved=False)


def norm(s):
    return re.sub(r"\s+", " ", s.lower())


def test_every_tag_is_approved_and_quotes_its_approved_text(lib, tags):
    ok = {t for t in lib["main"]["theme"] if not t.startswith("_")}
    texts = {"dayMaster": lambda k: lib["bazi"]["dayMaster"][k]["text"],
             "nakshatra": lambda k: lib["vedic"]["nakshatra"][k]["text"],
             "mainStar": lambda k: lib["ziwei"]["mainStar"][k]["text"]}
    for group, get in texts.items():
        src = {"dayMaster": lib["bazi"]["dayMaster"], "nakshatra": lib["vedic"]["nakshatra"],
               "mainStar": lib["ziwei"]["mainStar"]}[group]
        assert set(tags[group]) == {k for k in src if not k.startswith("_")}, group
        for key, row in tags[group].items():
            assert set(row["themes"]) <= ok and len(row["themes"]) <= 3, (group, key)
            assert set(row["evidence"]) == set(row["themes"]), (group, key)
            for tag, quote in row["evidence"].items():
                assert norm(quote) in norm(get(key)), (group, key, tag)


def test_sources_hold_no_birth_data(tmp_path, lib, tags):
    r = reading(tmp_path)
    six = six_ai.sources(r, lib, tags)
    blob = json.dumps(six, ensure_ascii=False)
    for v in (BASE["name"], "Nowak", BASE["date"], BASE["time"], BASE["place"], "1990", "50.06"):
        assert v not in blob
    assert six["years"] == [2024, 2025, 2026, 2027, 2028]
    assert 1 <= len(six["shared"]) <= six_ai.MAX_SHARED
    for t in six["shared"]:
        assert f"six:theme.{t}" in six["sources"]


@pytest.mark.parametrize("over", [{"time": None}, {"gender": ...}, {"time": None, "gender": ...}])
def test_sources_without_time_or_gender(tmp_path, lib, tags, over):
    six = six_ai.sources(reading(tmp_path, **over), lib, tags)
    assert "six:systems" in six["sources"]
    assert not any(".ziwei" in k for k in six["sources"])  # no Zi Wei chart without hour and gender
    assert "Zi Wei" not in six["sources"]["six:systems"]["text"]


def test_shared_needs_two_systems(tmp_path, lib, tags):
    for t in themes.shared(reading(tmp_path), lib["main"], tags):
        assert len({b["system"] for b in t["by"]}) >= 2


def good_content(six):
    t = six["shared"][0]
    secs = [{"id": "summary", "sentences": [
        {"text": f"Several parts of your reading share a theme of {t}.", "src": [f"six:theme.{t}"]},
        {"text": "Each system shows it in its own way.", "src": ["six:systems"]}]}]
    second = ["Home matters more now.", "Friends ask for time.", "Work feels lighter.",
              "Rest gets easier.", "Old plans come back."]
    for y, w in zip(six["years"], second):
        secs.append({"id": f"year.{y}", "sentences": [
            {"text": f"In {y} the pace may change.", "src": [f"six:year.{y}.numerology"]},
            {"text": w, "src": [f"six:year.{y}.ziwei"]}]})
    return {"sections": secs}


def test_check_accepts_clean_content(tmp_path, lib, tags):
    six = six_ai.sources(reading(tmp_path), lib, tags)
    res = six_ai.check(six, good_content(six), lib)
    assert res.errors == [], res.errors


@pytest.mark.parametrize("text,src,want", [
    ("Your Sun in Taurus brings calm.", ["six:systems"], "'Taurus' is not in the cited sources"),
    ("This year brings joy in 2031.", None, "year 2031 does not belong here"),
    ("You will meet someone new this year.", None, "prediction"),
    ("What a year this is going to be!", None, "exclamation point"),
    ("This year has a new feel.", ["six:nothing"], "source not found"),
    ("This year has a new feel.", [], "no src"),
    ("Your Friends palace lights up.", ["six:systems"], "'Friends palace' is not in the cited sources"),
    ("Your Tai Yang star shines in this year.", None, "'Tai Yang' is not in the cited sources"),
])
def test_check_rejects(tmp_path, lib, tags, text, src, want):
    six = six_ai.sources(reading(tmp_path), lib, tags)
    c = good_content(six)
    y = six["years"][2]
    sec = next(s for s in c["sections"] if s["id"] == f"year.{y}")
    sec["sentences"][0] = {"text": text, "src": [f"six:year.{y}.numerology"] if src is None else src}
    errors = six_ai.check(six, c, lib).errors
    assert any(want in e for e in errors), errors


def test_check_rejects_unshared_theme_and_cross_year_source(tmp_path, lib, tags):
    six = six_ai.sources(reading(tmp_path), lib, tags)
    c = good_content(six)
    other = next(t for t in lib["main"]["theme"] if not t.startswith("_") and t not in six["shared"])
    c["sections"][0]["sentences"][1] = {"text": f"They also share a theme of {other}.", "src": ["six:systems"]}
    y0, y1 = six["years"][:2]
    c["sections"][1]["sentences"][1]["src"] = [f"six:year.{y1}.numerology"]
    errors = six_ai.check(six, c, lib).errors
    assert any(f"theme '{other}' is not shared" in e for e in errors), errors
    assert any("may cite only its own year" in e for e in errors), errors

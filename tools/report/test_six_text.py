"""Six-system printed text: runs on real engine readings (node engines/src/cli.ts)."""
import json
import random
import re
import subprocess
from pathlib import Path

import pytest

import six_text

ROOT = Path(__file__).resolve().parents[2]
BASE = {"name": "Alex Nowak", "gender": "female", "date": "1990-05-17", "time": "14:25", "place": "Krakow",
        "lat": 50.0614, "lon": 19.9366, "tz": "Europe/Warsaw", "options": {"anchorYear": 2026}}


def reading(tmp_path, **over):
    inp = {**BASE, **over}
    inp = {k: v for k, v in inp.items() if v is not ...}
    f, out = tmp_path / "in.json", tmp_path / "out.json"
    f.write_text(json.dumps(inp), encoding="utf-8")
    subprocess.run(["node", str(ROOT / "engines/src/cli.ts"), str(f), str(out)], check=True, cwd=ROOT)
    return json.loads(out.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def lib():
    return six_text.load_library(require_approved=False)


def sentences(doc):
    for s in doc["sections"]:
        for b in s["blocks"]:
            if b["kind"] != "h":
                yield from (x for x in re.split(r"(?<=[.?])\s+", b["text"]) if x)


def check_doc(doc):
    for s in doc["sections"]:
        for b in s["blocks"]:
            assert b["text"].strip(), (s["id"], b)
            assert b["kind"] == "h" or b["src"], (s["id"], b)
            assert not re.search(r"\{\w+\}", b["text"]), b
            assert "!" not in b["text"] and "—" not in b["text"] and "–" not in b["text"], b
    seen = {}
    for x in sentences(doc):
        if len(x.split()) >= 6:  # short labels like "Numerology: personal year 3." may repeat by year
            assert x not in seen, f"said twice: {x}"
            seen[x] = 1
    text = six_text.plain_text(doc)
    assert "Obstacle" not in text and "Army Breaker" not in text
    return text


@pytest.mark.parametrize("over", [{}, {"time": None}, {"gender": ...}, {"time": None, "gender": ...}])
def test_cases(tmp_path, lib, over):
    r = reading(tmp_path, **over)
    text = check_doc(six_text.assemble(r, lib))
    assert text.startswith("This reading is for entertainment and self-reflection only.")
    if over:
        assert "we leave this chart out" in text
    if "time" in over:
        assert "Without a birth time" in text


def test_many_random_births(tmp_path, lib):
    rnd = random.Random(5)
    for i in range(40):
        y, m, d = rnd.randint(1930, 2015), rnd.randint(1, 12), rnd.randint(1, 28)
        r = reading(tmp_path, date=f"{y}-{m:02d}-{d:02d}", time=f"{rnd.randint(0, 23):02d}:{rnd.randint(0, 59):02d}",
                    gender=rnd.choice(["male", "female"]), name=rnd.choice(["Ana Li", "Michael O'Brien", "Zoe Kowalska"]))
        check_doc(six_text.assemble(r, lib))


def test_draft_gate(monkeypatch, tmp_path):
    bad = tmp_path / "drafts"
    bad.mkdir()
    for name in six_text.DRAFT_FILES.values():
        (bad / name).write_text(json.dumps({"_about": "DRAFT"}), encoding="utf-8")
    monkeypatch.setattr(six_text, "DRAFTS", bad)
    with pytest.raises(six_text.LibraryError):
        six_text.load_library()

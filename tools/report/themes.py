"""Cross-system themes: which of the 14 approved theme tags two or more systems share.

Code decides the shared themes. The AI summary may only write about these (see PROMPT.md, SUMMARY).
Tags: library.json (Sun sign, life path, rune; approved 2026-10-27) and drafts/themes-v1.json
(BaZi day master, Vedic Moon nakshatra, Zi Wei Life palace main stars).
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
OPPOSITE = 6  # an empty Life palace is read through the opposite palace (approved Zi Wei rule)


def load_tags(require_approved=True):
    data = json.loads((HERE / "drafts" / "themes-v1.json").read_text(encoding="utf-8"))
    if require_approved and "APPROVED" not in data["_about"]:
        raise ValueError("themes-v1.json is not approved by the owner yet")
    return data


def life_stars(zw):
    """The Zi Wei main stars the report prints for the Life palace."""
    pal = zw["palaces"]
    i = next(n for n, p in enumerate(pal) if p["name"] == "Life")
    stars = pal[i]["mainStars"] or pal[(i + OPPOSITE) % 12]["mainStars"]
    return [s["key"] for s in stars]


def holders(reading, lib, tags):
    """[(system, label, fact id, themes)] for every system that has data in this reading."""
    ok = lambda k: reading["status"][k]["status"] != "unavailable" and reading.get(k)  # noqa: E731
    out = []
    if ok("western"):
        sun = reading["western"]["planets"]["Sun"]["sign"]
        out.append(("western", f"Sun in {sun}", "fact:western.planets.Sun.sign", lib["sign"][sun]["themes"]))
    if ok("numerology"):
        n = str(reading["numerology"]["lifePath"]["number"])
        out.append(("numerology", f"life path {n}", "fact:numerology.lifePath.number", lib["lifePath"][n]["themes"]))
    if ok("rune"):
        ru = reading["rune"]["rune"]
        out.append(("rune", ru, "fact:rune.rune", lib["rune"][ru]["themes"]))
    if ok("bazi"):
        dm = reading["bazi"]["dayMaster"]["stem"]
        out.append(("bazi", f"day master {dm}", "fact:bazi.dayMaster", tags["dayMaster"][dm]["themes"]))
    if ok("vedic"):
        nk = reading["vedic"]["moonNakshatra"]["nakshatra"]
        out.append(("vedic", nk, "fact:vedic.moonNakshatra", tags["nakshatra"][nk]["themes"]))
    if ok("ziwei"):
        keys = life_stars(reading["ziwei"])
        th = sorted({t for k in keys for t in tags["mainStar"][k]["themes"]})
        out.append(("ziwei", " and ".join(keys), "fact:ziwei.palaces.Life", th))
    return out


def shared(reading, lib, tags, min_systems=2):
    """Themes held by min_systems or more systems, most systems first, then in library order."""
    hs = holders(reading, lib, tags)
    order = [t for t in lib["theme"] if not t.startswith("_")]
    res = [{"theme": t, "meaning": lib["theme"][t],
            "by": [{"system": s, "what": w, "fact": f} for s, w, f, th in hs if t in th]} for t in order]
    res = [r for r in res if len(r["by"]) >= min_systems]
    return sorted(res, key=lambda r: -len(r["by"]))

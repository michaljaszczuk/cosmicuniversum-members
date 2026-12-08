"""The AI parts of the six-system reading that are not Western: the cross-system summary and the
five yearly themes (PROMPT.md, Prompt 3 and Prompt 4).

sources(reading, lib) builds SOURCES, the only text the AI may use: approved library texts and
engine facts, each under an id like "six:year.2026.vedic.maha". check(six, content) is the
validator: every sentence cites ids that exist, and every name it uses is in the cited sources.
No birth data goes in SOURCES: no name, date, time or place.
"""
import json
import re

import six_text
import themes
import validate

MAX_SHARED = 3  # the summary names at most this many shared themes (most systems first)
SYSTEM_NAMES = {"western": "Western astrology", "numerology": "Numerology", "rune": "the birth rune",
                "bazi": "BaZi", "vedic": "Vedic astrology", "ziwei": "Zi Wei"}


def _src(text, *names):
    return {"text": text, "names": [n for n in names if n]}


def sources(reading, lib=None, tags=None):
    lib = lib or six_text.load_library()
    tags = tags or themes.load_tags()
    main, B, V, Z, N = lib["main"], lib["bazi"], lib["vedic"], lib["ziwei"], lib["numerology"]
    S = {}
    present = [SYSTEM_NAMES[k] for k in SYSTEM_NAMES if reading["status"][k]["status"] != "unavailable" and reading.get(k)]
    S["six:systems"] = _src("This reading looks at the birth through these systems: " + ", ".join(present) + ".")
    shared = themes.shared(reading, main, tags)[:MAX_SHARED]
    star = lambda k: Z["mainStar"][k]["label"]  # noqa: E731
    what = lambda b: (" and ".join(star(k) for k in themes.life_stars(reading["ziwei"]))  # noqa: E731
                      if b["system"] == "ziwei" else b["what"])
    for t in shared:
        by = "; ".join(f"{SYSTEM_NAMES[b['system']]} ({what(b)})" for b in t["by"])
        S[f"six:theme.{t['theme']}"] = _src(f"Shared theme '{t['theme']}', meaning {t['meaning']}. "
                                            f"Held by {len(t['by'])} systems: {by}.", t["theme"])
    # The items that carry the tags, with their approved text, so a summary sentence can say why.
    for sys_, what, fact, th in themes.holders(reading, main, tags):
        if not any(t in th for t in (x["theme"] for x in shared)):
            continue
        if sys_ == "western":
            sign = what.split()[-1]
            S["six:holder.western"] = _src(f"Sun in {sign}: {main['sign'][sign]['gift']}", "Sun", sign)
        elif sys_ == "numerology":
            n = what.split()[-1]
            S["six:holder.numerology"] = _src(f"Life path {n}: {main['lifePath'][n]['means']}", "life path", n)
        elif sys_ == "rune":
            S["six:holder.rune"] = _src(f"Birth rune {what}: {main['rune'][what]['means']}", what)
        elif sys_ == "bazi":
            dm = what.split()[-1]
            S["six:holder.bazi"] = _src(B["position"]["dayMaster"] + " " + B["dayMaster"][dm]["text"], "day master", dm)
        elif sys_ == "vedic":
            S["six:holder.vedic"] = _src(V["nakshatra"][what]["text"], what, "nakshatra")
        elif sys_ == "ziwei":
            keys = themes.life_stars(reading["ziwei"])
            S["six:holder.ziwei"] = _src("These main stars sit in your Life palace (or are read through it). " +
                                         " ".join(Z["mainStar"][k]["text"] for k in keys), "Life palace",
                                         *(Z["mainStar"][k]["label"] for k in keys))
    label = lambda g: B.get("tenGodLabel", {}).get(g, g)  # noqa: E731
    years = []
    for y in reading["window"]["years"]:
        yr, p = y["year"], f"six:year.{y['year']}"
        years.append(yr)
        n = str(y["numerology"]["personalYear"])
        S[f"{p}.numerology"] = _src(f"Personal year {n}. {N['personalYear'][n]['title']}. "
                                    f"{N['personalYear'][n]['text']}", "personal year", n)
        z = y["bazi"]
        god = z["stem"]["tenGod"]
        S[f"{p}.bazi"] = _src(f"The year of the {z['stem']['element']} {z['branch']['animal']} ({z['name']}). "
                              f"For this day master the year's sign is {label(god)}. {B['tenGod'][god]}",
                              z["stem"]["element"], z["branch"]["animal"], label(god), god)
        if y.get("vedic"):
            ma, an = y["vedic"]["mahadasha"], y["vedic"]["antardasha"]
            S[f"{p}.vedic.maha"] = _src(f"Main period: {ma}. {V['dasha'][ma]['text']}", ma, "period")
            S[f"{p}.vedic.antar"] = _src(f"Sub-period: {an}. {V['dasha'][an]['text']}", an, "sub-period")
        if y.get("ziwei"):
            pal = y["ziwei"]["annualPalace"]
            S[f"{p}.ziwei"] = _src(f"Zi Wei: this year lights up the {pal} palace. {Z['palace'][pal]}",
                                     f"{pal} palace", "Zi Wei")
    return {"shared": [t["theme"] for t in shared], "years": years, "sources": S}


def shared_table(reading, lib=None, tags=None):
    """The shared themes the summary writes about, for the PDF table: [{theme, meaning, by: [label]}]."""
    lib = lib or six_text.load_library()
    tags = tags or themes.load_tags()
    star = lambda k: lib["ziwei"]["mainStar"][k]["label"]  # noqa: E731
    out = []
    for t in themes.shared(reading, lib["main"], tags)[:MAX_SHARED]:
        by = []
        for b in t["by"]:
            what = (six_text.and_list([star(k) for k in themes.life_stars(reading["ziwei"])])
                    if b["system"] == "ziwei" else b["what"])
            by.append(f"{SYSTEM_NAMES[b['system']][0].upper()}{SYSTEM_NAMES[b['system']][1:]} ({what})")
        out.append({"theme": t["theme"], "meaning": t["meaning"], "by": by})
    return out


# ---------------------------------------------------------------- validator
NAMES = None
# Words that frame every year the same way ("Zi Wei lights up the ... palace", "both Numerology and Vedic
# astrology"): system names and the frame verbs do not count as repeated content.
FRAME_WORDS = frozenset("numerology bazi vedic astrology zi wei birth rune western systems system palace year "
                        "sign period sub main lights up points point gives shows both".split())


def _names(lib):
    """Every system name the AI could use. If a sentence uses one, its cited sources must hold it."""
    B, V, Z = lib["bazi"], lib["vedic"], lib["ziwei"]
    out = set(validate.SIGNS) | set(validate.RUNES) | {"Rising", "Moon", "Sun"}
    out |= {k for k in B["dayMaster"] if not k.startswith("_")}
    out |= {"Wood", "Fire", "Earth", "Metal", "Water"}
    out |= {k for k in B["animal"] if not k.startswith("_")}
    out |= {k for k in B["tenGod"]} | set(B.get("tenGodLabel", {}).values())
    out |= {k for k in V["nakshatra"]} | {k for k in V["dasha"]}
    out |= {f"{k} palace" for k in Z["palace"]}  # palace names are plain words too ("Friends", "Wealth")
    for s in Z["mainStar"].values():
        out |= {s["label"].split(",")[0]}
    out -= {"Friend"}  # a ten god, but also a plain word
    return sorted(out, key=len, reverse=True)


def check(six, content, lib=None):
    lib = lib or six_text.load_library()
    names = _names(lib)
    S = six["sources"]
    errors, all_text = [], []
    ids = {s["id"] for s in content["sections"]}
    for r in ["summary", *(f"year.{y}" for y in six["years"])]:
        if r not in ids:
            errors.append(f"missing section {r}")
    for sec in content["sections"]:
        sid = sec["id"]
        if sid not in ("summary", *(f"year.{y}" for y in six["years"])):
            errors.append(f"{sid}: unknown section")
            continue
        n = len(sec["sentences"])
        lo, hi = (2, 5) if sid == "summary" else (2, 4)
        if not lo <= n <= hi:
            errors.append(f"{sid}: {n} sentences (want {lo} to {hi})")
        for i, s in enumerate(sec["sentences"], 1):
            where, text, src = f"{sid}#{i}", s["text"], s.get("src", [])
            all_text.append(text)
            if not src:
                errors.append(f"{where}: no src")
            for ref in src:
                if ref not in S:
                    errors.append(f"{where}: source not found: {ref}")
                elif sid.startswith("year.") and not ref.startswith(f"six:{sid}."):
                    errors.append(f"{where}: a year sentence may cite only its own year ({ref})")
                elif sid == "summary" and ref.startswith("six:year."):
                    errors.append(f"{where}: the summary may not cite a year ({ref})")
            blob = " ".join(S[r]["text"] + " " + " ".join(S[r]["names"]) for r in src if r in S).lower()
            scan = text
            for name in names:
                pat = rf"\b{re.escape(name)}\b"
                if re.search(pat, scan):
                    if name.lower() not in blob:
                        errors.append(f"{where}: '{name}' is not in the cited sources")
                    scan = re.sub(pat, " ", scan)  # "Tai Yang" is not checked again as "Yang"
            for m in re.finditer(r"\b(1[89]\d\d|2\d\d\d)\b", text):
                if sid == "summary" or m.group(1) != sid.split(".")[1]:
                    errors.append(f"{where}: year {m.group(1)} does not belong here")
            for m in re.finditer(r"\bpersonal year(?: number)?(?: is)? (\d+)", text, re.I):
                if f"personal year {m.group(1)}." not in blob:
                    errors.append(f"{where}: personal year {m.group(1)} is not in the cited sources")
            if sid == "summary":
                for tag, label in validate.THEMES.items():
                    if tag in six["shared"]:
                        continue
                    if (label in text.lower() or
                            re.search(rf"\b(?:points? to|shares?|agrees? on|theme of) {tag}\b", text, re.I)):
                        errors.append(f"{where}: theme '{tag}' is not shared")
            errors += [f"{where}: {e}" for e in validate.style_errors(text)]
    if sid_cites := [s for s in content["sections"] if s["id"] == "summary"]:
        cited = {r for x in sid_cites[0]["sentences"] for r in x.get("src", []) if r.startswith("six:theme.")}
        if six["shared"] and not cited:
            errors.append("summary: cites no shared theme (six:theme.<tag>)")
    errors += validate.repeats(content, ignore=FRAME_WORDS)
    grade = validate.fk_grade(" ".join(all_text)) if all_text else 0.0
    if grade > 8.0:
        errors.append(f"reading grade {grade:.1f} (max 8.0)")
    return validate.Result(errors, [], grade, len(all_text))


if __name__ == "__main__":
    import sys
    from pathlib import Path
    r = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    draft = "--draft" in sys.argv
    print(json.dumps(sources(r, six_text.load_library(not draft), themes.load_tags(not draft)),
                     ensure_ascii=False, indent=1))

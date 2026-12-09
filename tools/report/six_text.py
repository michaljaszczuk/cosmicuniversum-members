"""Six-system reading: the parts printed by code, word for word from owner-approved texts (no AI).

Input: the engine reading (`node engines/src/cli.ts`, see engines/README.md).
Output: a list of sections. Each block carries `src`, the library keys it was printed from,
so a test (and the PDF debug trace) can show where every sentence came from.

The AI parts of the hybrid design (Western section, cross-system summary, yearly themes)
are NOT made here: see tools/report/PROMPT.md.
"""
import rune_draw
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
DRAFTS = HERE / "drafts"
DRAFT_FILES = {
    "numerology": "numerology-v1.json", "chenggu": "chenggu-v1.json", "runes": "runes-v2.json", "runes3": "runes-v3.json",
    "bazi": "bazi-v1.json", "vedic": "vedic-v1.json", "ziwei": "ziwei-v1.json", "glue": "glue-v1.json",
}
PILLARS = ("year", "month", "day", "hour")


class LibraryError(Exception):
    pass


def load_library(require_approved=True):
    lib = {"main": json.loads((HERE / "library.json").read_text(encoding="utf-8"))}
    for key, name in DRAFT_FILES.items():
        data = json.loads((DRAFTS / name).read_text(encoding="utf-8"))
        if require_approved and "APPROVED" not in data.get("_about", ""):
            raise LibraryError(f"{name} is not approved by the owner yet")
        lib[key] = data
    return lib


def fill(template, **kw):
    out = template
    for k, v in kw.items():
        out = out.replace("{" + k + "}", str(v))
    if re.search(r"\{\w+\}", out):
        raise LibraryError(f"unfilled slot in: {out}")
    return out


def and_list(xs):
    xs = list(xs)
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " and " + xs[-1]


def P(text, *src):
    return {"kind": "p", "text": text, "src": list(src)}


def LABEL(label, text, *src):
    return {"kind": "label", "label": label, "text": text, "src": list(src)}


def NOTE(text, *src):
    return {"kind": "note", "text": text, "src": list(src)}


def H(text):
    return {"kind": "h", "text": text, "src": []}


def section(sid, title, blocks, table=None):
    return {"id": sid, "title": title, "blocks": blocks, "table": table}


# ---------------------------------------------------------------- numerology
def numerology(r, lib):
    n, N, G, M = r["numerology"], lib["numerology"], lib["glue"]["numerology"], lib["main"]
    lp = str(n["lifePath"]["number"])
    row = M["lifePath"][lp]
    b = [P(G["intro"], "glue:numerology.intro"),
         P(fill(G["lifePath"], n=lp), "glue:numerology.lifePath", "fact:numerology.lifePath.number"),
         LABEL("Meaning", row["means"], f"lib:lifePath.{lp}.means"),
         LABEL("Gift", row["gift"], f"lib:lifePath.{lp}.gift"),
         LABEL("Watch for", row["shadow"], f"lib:lifePath.{lp}.shadow")]
    names = n.get("names")
    if names:
        for k, title in (("expression", "Expression"), ("soulUrge", "Soul urge"), ("personality", "Personality"),
                         ("maturity", "Maturity")):
            v = str(names[k])
            b += [H(f"{title} number {v}"),
                  P(N["position"][k], f"lib:numerology.position.{k}"),
                  P(N[k][v], f"lib:numerology.{k}.{v}")]
    day = str(n["birthday"]["day"])
    b += [H(f"Birthday number {day}"), P(N["position"]["birthday"], "lib:numerology.position.birthday"),
          P(N["birthday"][day], f"lib:numerology.birthday.{day}")]
    return section("numerology", "Numerology", b)


# ---------------------------------------------------------------- Cheng Gu
def chenggu(r, lib):
    c, G, V = r["chenggu"], lib["glue"]["chenggu"], lib["chenggu"]["verses"]
    b = []
    for n, (head, paras) in enumerate(G["about"]):
        b.append(H(head))
        b += [P(t, f"glue:chenggu.about[{n}]") for t in paras]
    b.append(H("Your bone weight"))
    if c["total"]:
        q = str(c["total"]["qian"])
        v = V[q]
        b += [P(fill(G["weight"], weight=c["total"]["text"]), "glue:chenggu.weight", "fact:chenggu.total"),
              H(v["title"]), P(v["gentle"], f"lib:chenggu.verses.{q}.gentle")]
    else:
        lo, hi = c["range"]["min"], c["range"]["max"]
        txt = lambda q: f"{q // 10} liang {q % 10} qian"  # noqa: E731
        b.append(NOTE(fill(G["noTime"], min=txt(lo), max=txt(hi)), "glue:chenggu.noTime", "fact:chenggu.range"))
    return section("chenggu", "Cheng Gu, the bone weight", b)


# ---------------------------------------------------------------- birth rune
def rune(r, lib):
    ru, G = r["rune"], lib["glue"]["rune"]
    name = ru["rune"]
    v2, main, v3 = lib["runes"][name], lib["main"]["rune"][name], lib["runes3"]
    b = [P(G["intro"], "glue:rune.intro"), P(fill(G["yours"], rune=name), "glue:rune.yours", "fact:rune.rune"),
         LABEL("Name", f"{v2['name']}, {v2['translation']}", f"lib:runes.{name}.name", f"lib:runes.{name}.translation")]
    sh = v3["shapes"]
    one = sh["rune"][name]
    b += [H(sh["title"]), P(sh["intro"], "lib:runes3.shapes.intro"),
          {"kind": "shapes", "cols": sh["cols"], "none": sh["none"],
           "items": [one["elder"], one["younger"], one["futhorc"]],
           "text": " ".join(" ".join(g) for g in (one["elder"], one["younger"], one["futhorc"]) if g),
           "src": [f"lib:runes3.shapes.rune.{name}"]},
          P(one["text"], f"lib:runes3.shapes.rune.{name}.text")]
    b += [H("What your rune means"), P(v3["meaning"][name], f"lib:runes3.meaning.{name}"),
         LABEL("Meaning", main["means"], f"lib:rune.{name}.means"),
         LABEL("Gift", main["gift"], f"lib:rune.{name}.gift"),
         LABEL("Watch for", main["shadow"], f"lib:rune.{name}.shadow")]
    if ru.get("edge"):
        b.append(NOTE(fill(G["edge"], other=and_list(ru["edge"]["other"])), "glue:rune.edge", "fact:rune.edge"))
    b += [H(v3["drawing"]["title"]), P(v3["drawing"]["text"], "lib:runes3.drawing"),
          H(v3["activate"]["title"]), P(v3["activate"]["text"], "lib:runes3.activate"),
          P(v3["activate"]["stepsIntro"], "lib:runes3.activate.stepsIntro"),
          {"kind": "steps", "items": v3["activate"]["steps"], "text": " ".join(v3["activate"]["steps"]),
           "src": ["lib:runes3.activate.steps"]}]
    drawn = sh["show"].get(name, one["elder"][:1])
    letters = "".join(dict.fromkeys(rune_draw.LETTER[k] for k in drawn))
    return section("rune", "Your birth rune", b,
                   table={"glyph": letters, "drawn": drawn, "rune": name, "copy": v3["copy"]})


# ---------------------------------------------------------------- BaZi
def bazi(r, lib):
    z, B, G = r["bazi"], lib["bazi"], lib["glue"]["bazi"]
    has_hour = z["pillars"]["hour"] is not None
    b = [P(B["position"]["fourPillars"], "lib:bazi.position.fourPillars")]
    if not has_hour:
        b.append(NOTE(B["position"]["noHour"], "lib:bazi.position.noHour"))
    names = [f"{k} {z['pillars'][k]['name']}" for k in PILLARS if z["pillars"][k]]
    b.append(P(fill(G["pillars"], pillars=and_list(names)), "glue:bazi.pillars", "fact:bazi.pillars"))
    table = [{"pillar": k, "name": p["name"], "zh": p["stem"]["zh"] + p["branch"]["zh"],
              "stemTenGod": p["stem"].get("tenGod"), "animal": p["branch"]["animal"]}
             for k in PILLARS if (p := z["pillars"][k])]

    dm = z["dayMaster"]["stem"]
    b += [H(B["dayMaster"][dm]["name"]), P(B["position"]["dayMaster"], "lib:bazi.position.dayMaster"),
          P(B["dayMaster"][dm]["text"], f"lib:bazi.dayMaster.{dm}.text")]

    b += [H("Your five elements"), P(B["position"]["elements"], "lib:bazi.position.elements")]
    count, total = z["elements"]["count"], z["elements"]["total"]
    need = B["elementPlentyThreshold"]["withHour" if has_hour else "noHour"]
    for el in ("Wood", "Fire", "Earth", "Metal", "Water"):
        b.append(LABEL(f"{el} {count[el]} of {total}", B["element"][el]["stands"], f"lib:bazi.element.{el}.stands",
                       f"fact:bazi.elements.count.{el}"))
        if count[el] >= need:
            b.append(P(B["element"][el]["plenty"], f"lib:bazi.element.{el}.plenty"))
        elif count[el] == 0:
            b.append(P(B["element"][el]["missing"], f"lib:bazi.element.{el}.missing"))

    s = z["strength"]
    b += [H("How strong your day master is"), P(B["position"]["strength"], "lib:bazi.position.strength")]
    txt = B["strength"][s["verdict"]]
    if "{balancing}" in txt:
        txt = fill(txt, balancing=and_list(s["balancingElements"]))
    b.append(P(txt, f"lib:bazi.strength.{s['verdict']}", "fact:bazi.strength"))

    gods = []
    for k in PILLARS:
        p = z["pillars"][k]
        if p and k != "day" and p["stem"]["tenGod"] not in gods:
            gods.append(p["stem"]["tenGod"])
    if gods:
        b += [H("Your ten gods"), P(B["position"]["tenGods"], "lib:bazi.position.tenGods")]
        for g in gods:
            b.append(LABEL(B["tenGodLabel"].get(g, g), B["tenGod"][g], f"lib:bazi.tenGod.{g}"))

    animal = z["pillars"]["year"]["branch"]["animal"]
    b += [H(f"Year of the {animal}"), P(B["position"]["yearAnimal"], "lib:bazi.position.yearAnimal"),
          P(B["animal"][animal], f"lib:bazi.animal.{animal}")]

    stars = [k for k, v in z["stars"].items() if v["in"]]
    if stars:
        b += [H("Your symbolic stars"), P(B["position"]["stars"], "lib:bazi.position.stars")]
        b += [P(B["star"][k], f"lib:bazi.star.{k}", f"fact:bazi.stars.{k}") for k in stars]
    if z["relations"]:
        b += [H("Clashes and harmonies"), P(B["position"]["relations"], "lib:bazi.position.relations")]
        for rel in z["relations"]:
            b.append(P(fill(B["relation"][rel["kind"]], a=rel["between"][0], b=rel["between"][1]),
                       f"lib:bazi.relation.{rel['kind']}", "fact:bazi.relations"))
    b += [H("Luck pillars"), P(B["position"]["luckPillars"], "lib:bazi.position.luckPillars")]
    luck = None
    if z["luck"]:
        luck = [{"name": p["name"], "fromAge": p["fromAge"], "fromYear": p["fromYear"]} for p in z["luck"]["pillars"]]
    return section("bazi", "BaZi, the Four Pillars", b, table={"pillars": table, "luck": luck})


# ---------------------------------------------------------------- Vedic
def _sign_labels(western, main, src):
    row = main["sign"][western]
    return [LABEL("Keywords", row["keywords"], f"lib:sign.{western}.keywords" + src),
            LABEL("Gift", row["gift"], f"lib:sign.{western}.gift" + src),
            LABEL("Watch for", row["shadow"], f"lib:sign.{western}.shadow" + src)]


RASHI_WESTERN = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius",
                 "Capricorn", "Aquarius", "Pisces"]


def vedic(r, lib, anchor_date):
    v, V, G, M = r["vedic"], lib["vedic"], lib["glue"]["vedic"], lib["main"]
    b = [P(V["position"]["sidereal"], "lib:vedic.position.sidereal"),
         P(V["position"]["moonFirst"], "lib:vedic.position.moonFirst")]
    if not r["input"]["hasTime"]:
        b.append(NOTE(V["position"]["noTime"], "lib:vedic.position.noTime"))
    moon = v["grahas"]["Moon"]
    w = RASHI_WESTERN[moon["rashiIndex"]]
    b += [H(f"Moon in {moon['rashi']}"), P(fill(G["moonSign"], rashi=moon["rashi"], western=w),
                                              "glue:vedic.moonSign", "fact:vedic.grahas.Moon.rashi")]
    b += _sign_labels(w, M, "")
    nk = v["moonNakshatra"]["nakshatra"]
    b += [H(f"Your nakshatra: {nk}"), P(V["position"]["nakshatra"], "lib:vedic.position.nakshatra"),
          P(V["nakshatra"][nk]["text"], f"lib:vedic.nakshatra.{nk}.text", "fact:vedic.moonNakshatra")]
    if v["lagna"]:
        lw = RASHI_WESTERN[v["lagna"]["rashiIndex"]]
        b += [H("Your Rising sign"), P(V["position"]["lagna"], "lib:vedic.position.lagna"),
              P(fill(G["lagnaSign"], rashi=v["lagna"]["rashi"], western=lw), "glue:vedic.lagnaSign", "fact:vedic.lagna")]
        b += _sign_labels(lw, M, "")
    b += [H("The nine grahas"), P(V["position"]["graha"], "lib:vedic.position.graha")]
    table = []
    for g, p in v["grahas"].items():
        b.append(LABEL(g, V["graha"][g], f"lib:vedic.graha.{g}"))
        if p["dignity"] in V["dignity"]:
            b.append(P(fill(V["dignity"][p["dignity"]], planet=g), f"lib:vedic.dignity.{p['dignity']}",
                       f"fact:vedic.grahas.{g}.dignity"))
        table.append({"graha": g, "rashi": p["rashi"], "western": RASHI_WESTERN[p["rashiIndex"]],
                      "nakshatra": p["nakshatra"], "house": p["house"], "dignity": p["dignity"], "retro": p["retro"]})
    b += [H("Your planet periods"), P(V["position"]["dasha"], "lib:vedic.position.dasha"),
          P(V["position"]["antardasha"], "lib:vedic.position.antardasha")]
    now = next((m for m in v["dasha"]["mahadashas"] if m["start"] <= anchor_date < m["end"]), None)
    if now:
        b += [P(fill(G["dashaNow"], start=now["start"][:4], lord=now["lord"], end=now["end"][:4]),
                "glue:vedic.dashaNow", "fact:vedic.dasha"),
              P(V["dasha"][now["lord"]]["text"], f"lib:vedic.dasha.{now['lord']}.text")]
    dashas = [{"lord": m["lord"], "start": m["start"], "end": m["end"]} for m in v["dasha"]["mahadashas"]]
    return section("vedic", "Vedic astrology", b, table={"grahas": table, "dashas": dashas})


# ---------------------------------------------------------------- Zi Wei
def ziwei(r, lib):
    Z, G = lib["ziwei"], lib["glue"]["ziwei"]
    b = [P(Z["position"]["intro"], "lib:ziwei.position.intro")]
    zw = r["ziwei"]
    if not zw:
        b.append(NOTE(Z["position"]["needs"], "lib:ziwei.position.needs"))
        return section("ziwei", "Zi Wei Dou Shu, the Purple Star", b)
    star_label = lambda s: Z["mainStar"][s["key"]]["label"]  # noqa: E731
    pal = {p["name"]: p for p in zw["palaces"]}
    order = [p["name"] for p in zw["palaces"]]

    def bright_group(level):
        return next(g for g, levels in (("bright", ("temple", "prosperous")), ("middle", ("gaining", "favourable", "neutral")),
                                        ("dim", ("weak", "fallen"))) if level in levels)

    life = pal["Life"]
    b += [H("Your Life palace"), P(Z["position"]["lifePalace"], "lib:ziwei.position.lifePalace"),
          P(Z["position"]["mainStars"], "lib:ziwei.position.mainStars")]
    shown = life
    if not life["mainStars"]:
        b.append(NOTE(Z["position"]["emptyPalace"], "lib:ziwei.position.emptyPalace"))
        shown = zw["palaces"][(order.index("Life") + 6) % 12]
    b.append(P(fill(G["lifeStars"], stars=and_list([star_label(s) for s in shown["mainStars"]])),
               "glue:ziwei.lifeStars", "fact:ziwei.palaces.Life"))
    for s in shown["mainStars"]:
        b.append(LABEL(star_label(s), Z["mainStar"][s["key"]]["text"], f"lib:ziwei.mainStar.{s['key']}.text"))
        if s["brightness"]:
            g = bright_group(s["brightness"])
            b.append(P(fill(Z["brightness"][g], star=s["pinyin"]), f"lib:ziwei.brightness.{g}",
                       f"fact:ziwei.palaces.{shown['name']}.mainStars.{s['key']}.brightness"))
    body = zw["bodyPalaceName"]
    b += [H("Your Body palace"), P(Z["position"]["bodyPalace"], "lib:ziwei.position.bodyPalace"),
          P(fill(G["bodyIn"], palace=body), "glue:ziwei.bodyIn", "fact:ziwei.bodyPalaceName"),
          P(Z["palace"][body], f"lib:ziwei.palace.{body}")]

    b += [H("Your four transformations"), P(Z["position"]["transformations"], "lib:ziwei.position.transformations")]
    for p in zw["palaces"]:
        for s in p["mainStars"] + p["auxStars"]:
            if s["transformation"]:
                t = Z["transformation"][s["transformation"]]
                lbl = Z["mainStar"][s["key"]]["label"] if s["key"] in Z["mainStar"] else s["pinyin"]
                b += [P(fill(G["transformation"], kind=t["label"], star=lbl, palace=p["name"]),
                        "glue:ziwei.transformation", f"fact:ziwei.palaces.{p['name']}"),
                      P(t["text"], f"lib:ziwei.transformation.{s['transformation']}")]

    b += [H("The other palaces")]
    used = {s["key"] for s in shown["mainStars"]}
    for p in zw["palaces"]:
        if p["name"] == "Life":
            continue
        if p["name"] != body:  # the Body palace text is already printed above
            b.append(LABEL(f"{p['name']} palace", Z["palace"][p["name"]], f"lib:ziwei.palace.{p['name']}"))
        elif p["mainStars"]:
            b.append(H(f"{p['name']} palace"))
        for s in p["mainStars"]:
            if s["key"] not in used:
                used.add(s["key"])
                b.append(LABEL(star_label(s), Z["mainStar"][s["key"]]["text"], f"lib:ziwei.mainStar.{s['key']}.text"))
    bu = zw["bureau"]
    b += [H("Your ten-year chapters"), P(fill(G["bureau"], element=bu["element"], n=bu["number"]),
                                         "glue:ziwei.bureau", "fact:ziwei.bureau"),
          P(Z["position"]["bureau"], "lib:ziwei.position.bureau"), P(Z["position"]["decades"], "lib:ziwei.position.decades")]
    table = [{"palace": p["name"], "branch": p["branch"], "stars": [star_label(s) for s in p["mainStars"]],
              "decade": p["decade"], "isBody": p["isBody"]} for p in zw["palaces"]]
    return section("ziwei", "Zi Wei Dou Shu, the Purple Star", b, table={"palaces": table})


# ---------------------------------------------------------------- five-year window (facts only; AI adds the theme)
def window(r, lib):
    W, N, Z = lib["glue"]["window"], lib["numerology"], lib["ziwei"]
    b = [P(fill(W["intro"], anchor=r["window"]["anchorYear"]), "glue:window.intro", "fact:window.anchorYear"),
         P(lib["bazi"]["position"]["annualPillar"], "lib:bazi.position.annualPillar")]
    if r["ziwei"]:
        b.append(P(Z["position"]["annual"], "lib:ziwei.position.annual"))
    years = []
    for y in r["window"]["years"]:
        n = str(y["numerology"]["personalYear"])
        py = N["personalYear"][n]
        yb = [H(f"{y['year']}: {py['title']}"),
              P(fill(W["personalYear"], n=n), "glue:window.personalYear", f"fact:window.{y['year']}.numerology"),
              P(py["text"], f"lib:numerology.personalYear.{n}.text")]
        z = y["bazi"]
        yb.append(P(fill(W["bazi"], element=z["stem"]["element"], animal=z["branch"]["animal"], pillar=z["name"]),
                    "glue:window.bazi", f"fact:window.{y['year']}.bazi"))
        if y.get("vedic"):
            yb.append(P(fill(W["vedic"], maha=y["vedic"]["mahadasha"], antar=y["vedic"]["antardasha"]),
                        "glue:window.vedic", f"fact:window.{y['year']}.vedic"))
        if y.get("ziwei"):
            pn = y["ziwei"]["annualPalace"]
            yb.append(P(fill(W["ziwei"], palace=pn), "glue:window.ziwei", f"fact:window.{y['year']}.ziwei"))
        years.append({"year": y["year"], "blocks": yb})
    for y in years:
        b += y["blocks"]
    return section("window", "Your five-year window", b)


SENT = re.compile(r"(?<=[.?])\s+(?=[A-Z\"])")


def say_once(sections):
    """Drop a sentence (6+ words) that the report already printed, so each thing is said once.

    Approved texts share some general sentences, e.g. two missing elements, two harmonies."""
    seen = set()
    for s in sections:
        keep = []
        for b in s["blocks"]:
            if b["kind"] == "h":
                keep.append(b)
                continue
            parts = []
            for x in SENT.split(b["text"]):
                if len(x.split()) >= 6 and x in seen:
                    continue
                seen.add(x)
                parts.append(x)
            if parts:
                keep.append({**b, "text": " ".join(parts)})
        s["blocks"] = keep
    return sections


def assemble(reading, lib=None):
    """All code-printed sections, in report order. The Western section and the AI summary are added elsewhere."""
    lib = lib or load_library()
    anchor = f"{reading['window']['anchorYear']}-07-01"
    out = [numerology(reading, lib), chenggu(reading, lib), rune(reading, lib), bazi(reading, lib),
           vedic(reading, lib, anchor), ziwei(reading, lib), window(reading, lib)]
    return {"disclaimer": lib["glue"]["disclaimer"], "sections": say_once(out), "glance": glance(reading, lib),
            "anchorYear": reading["window"]["anchorYear"]}


def glance(r, lib):
    """One short line per system for the PDF's 'at a glance' table: (section id, the key result)."""
    Z = lib["ziwei"]
    moon = r["vedic"]["grahas"]["Moon"]
    c = r["chenggu"]["total"]
    zw = r["ziwei"]
    out = [("numerology", f"Life path {r['numerology']['lifePath']['number']}"),
           ("chenggu", f"Bone weight {c['text']}" if c else "Needs an exact birth time"),
           ("rune", r["rune"]["rune"]),
           ("bazi", f"Day master {lib['bazi']['dayMaster'][r['bazi']['dayMaster']['stem']]['name']}"),
           ("vedic", f"Moon in {moon['rashi']} ({RASHI_WESTERN[moon['rashiIndex']]}), "
                     f"nakshatra {r['vedic']['moonNakshatra']['nakshatra']}")]
    if zw:
        import themes  # local: themes imports nothing from here, but keep six_text importable alone
        stars = and_list([Z["mainStar"][k]["label"] for k in themes.life_stars(zw)])
        out.append(("ziwei", f"Life palace: {stars}"))
    else:
        out.append(("ziwei", "Needs your gender"))
    return out


def plain_text(doc):
    """The whole printed text, one block per line (for tests and the checker trace)."""
    lines = [doc["disclaimer"]]
    for s in doc["sections"]:
        lines.append(f"## {s['title']}")
        for bl in s["blocks"]:
            lines.append(f"{bl['label']}: {bl['text']}" if bl["kind"] == "label" else bl["text"])
    return "\n".join(lines)


if __name__ == "__main__":
    import sys
    reading = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    print(plain_text(assemble(reading, load_library(require_approved="--draft" not in sys.argv))))

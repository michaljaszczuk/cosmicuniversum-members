"""Runes drawn as straight cut strokes, so every reader sees the same shape on every device.

Each shape is a list of polylines in a box where y runs 0 (bottom) to 1 (top) of the stave and
x is centred near 0. Owner request 2026-12-09: "the goal is to have original shape, not font dependent".

Geometry sources:
- Elder Futhark: rune knowledge base section 4 ("How to draw" column).
- Wikimedia Commons rune SVGs used by the Wikipedia rune articles (fetched 2026-12-09):
  Runic_letter_sowilo.svg (4 strokes) and _variant.svg (3 strokes), Runic_letter_jeran.svg,
  Runic_letter_pertho.svg, Runic_letter_iwaz.svg, Runic_letter_ingwaz.svg, Long-branch_Sol.svg,
  Long-branch_Oss.svg, Long-branch_Kaun.svg, Runic_letter_ar.svg, Long-branch_m_rune.svg (arch drawn
  angular, as cut in stone), Yr_rune.svg, Runic_letter_os.svg, Runic_letter_cen.svg,
  Runic_letter_ger.svg, Runic_letter_ior.svg.
- Hagall: a stave with an X across its middle (KB section 7, the Bluetooth bindrune of hagall + b).
- Anglo-Saxon ing: a diamond with crossed legs, two stacked Xs (KB section 4 and runedictionary.com).
"""
from reportlab.lib import colors
from reportlab.platypus import Flowable

STAVE = [(0, 0), (0, 1)]

SHAPES = {
    # ---- Elder Futhark
    "fehu": [STAVE, [(0, 0.70), (0.42, 0.98)], [(0, 0.42), (0.42, 0.70)]],
    "uruz": [STAVE, [(0, 1), (0.48, 0.66), (0.48, 0)]],
    "thurisaz": [STAVE, [(0, 0.74), (0.36, 0.5), (0, 0.26)]],
    "ansuz": [STAVE, [(0, 1), (0.42, 0.72)], [(0, 0.72), (0.42, 0.44)]],
    "raidho": [STAVE, [(0, 1), (0.40, 0.78), (0, 0.56), (0.42, 0)]],
    "kenaz": [[(0.30, 0.98), (0, 0.72), (0.30, 0.46)]],
    "gebo": [[(-0.34, 0), (0.34, 1)], [(-0.34, 1), (0.34, 0)]],
    "wunjo": [STAVE, [(0, 1), (0.36, 0.80), (0, 0.60)]],
    "hagalaz1": [STAVE, [(0.48, 0), (0.48, 1)], [(0, 0.66), (0.48, 0.34)]],
    "hagalaz2": [STAVE, [(0.48, 0), (0.48, 1)], [(0, 0.76), (0.48, 0.52)], [(0, 0.48), (0.48, 0.24)]],
    "nauthiz": [STAVE, [(-0.22, 0.66), (0.22, 0.34)]],
    "isa": [STAVE],
    "jera": [[(0.18, 1), (-0.18, 0.667), (0.18, 0.333)], [(0.16, 0.667), (0.52, 0.333), (0.16, 0)]],
    "eihwaz": [STAVE, [(0, 1), (0.30, 0.84)], [(0, 0), (-0.30, 0.16)]],
    "perthro": [STAVE, [(0, 1), (0.22, 0.82), (0.40, 1)], [(0, 0), (0.22, 0.18), (0.40, 0)]],
    "algiz": [STAVE, [(0, 0.56), (-0.34, 0.92)], [(0, 0.56), (0.34, 0.92)]],
    "sowilo3": [[(-0.22, 0), (0.22, 0.333), (-0.22, 0.667), (0.22, 1)]],
    "sowilo4": [[(0.22, 0), (-0.22, 0.25), (0.22, 0.5), (-0.22, 0.75), (0.22, 1)]],
    "tiwaz": [STAVE, [(-0.32, 0.72), (0, 1), (0.32, 0.72)]],
    "berkano": [STAVE, [(0, 1), (0.34, 0.76), (0, 0.5), (0.34, 0.24), (0, 0)]],
    "ehwaz": [[(0, 0), (0, 1), (0.26, 0.66), (0.52, 1), (0.52, 0)]],
    "mannaz": [STAVE, [(0.52, 0), (0.52, 1)], [(0, 1), (0.52, 0.56)], [(0.52, 1), (0, 0.56)]],
    "laguz": [STAVE, [(0, 1), (0.36, 0.76)]],
    "ingwaz": [[(0, 0.68), (0.20, 0.5), (0, 0.32), (-0.20, 0.5), (0, 0.68)]],
    "othala": [[(-0.36, 0), (0.24, 0.52), (0, 0.76), (-0.24, 0.52), (0.36, 0)]],
    "dagaz": [STAVE, [(0.62, 0), (0.62, 1)], [(0, 1), (0.62, 0)], [(0, 0), (0.62, 1)]],
    # ---- Younger Futhark (Viking Age), long-branch forms
    "as": [STAVE, [(-0.28, 0.80), (0.28, 0.60)], [(-0.28, 0.58), (0.28, 0.38)]],
    "kaun": [STAVE, [(0, 0.60), (0.38, 0.98)]],
    "hagall": [STAVE, [(-0.30, 0.74), (0.30, 0.26)], [(-0.30, 0.26), (0.30, 0.74)]],
    "ar": [STAVE, [(-0.25, 0.43), (0.25, 0.71)]],
    "sol": [[(0, 1), (0, 0.34)], [(0, 0.34), (0.42, 0.68)], [(0.42, 0.68), (0.42, 0)]],
    "madr": [STAVE, [(0, 0.70), (-0.30, 1)], [(0, 0.70), (0.30, 1)]],
    "yr": [STAVE, [(0, 0.44), (-0.34, 0.08)], [(0, 0.44), (0.34, 0.08)]],
    # ---- Anglo-Saxon runes (early England)
    "os": [STAVE, [(0, 0.96), (0.22, 0.80), (0.40, 0.96)], [(0, 0.76), (0.22, 0.58), (0.40, 0.74)]],
    "cen": [STAVE, [(0, 0.50), (0.42, 0.02)]],
    "gear": [STAVE, [(0, 0.67), (0.17, 0.5), (0, 0.33), (-0.17, 0.5), (0, 0.67)]],
    "ior": [STAVE, [(-0.17, 0.67), (0.17, 0.33)], [(-0.17, 0.33), (0.17, 0.67)]],
    "ing": [[(-0.30, 1), (0.30, 0.5), (-0.30, 0)], [(0.30, 1), (-0.30, 0.5), (0.30, 0)]],
}

# The Unicode letter for each drawn shape, for the copy line (a copied letter shows in the
# reader's own font).
LETTER = {
    "fehu": "ᚠ", "uruz": "ᚢ", "thurisaz": "ᚦ", "ansuz": "ᚨ", "raidho": "ᚱ", "kenaz": "ᚲ", "gebo": "ᚷ",
    "wunjo": "ᚹ", "hagalaz1": "ᚺ", "hagalaz2": "ᚻ", "nauthiz": "ᚾ", "isa": "ᛁ", "jera": "ᛃ", "eihwaz": "ᛇ",
    "perthro": "ᛈ", "algiz": "ᛉ", "sowilo3": "ᛊ", "sowilo4": "ᛊ", "tiwaz": "ᛏ", "berkano": "ᛒ",
    "ehwaz": "ᛖ", "mannaz": "ᛗ", "laguz": "ᛚ", "ingwaz": "ᛜ", "othala": "ᛟ", "dagaz": "ᛞ", "as": "ᚬ",
    "kaun": "ᚴ", "hagall": "ᚼ", "ar": "ᛅ", "sol": "ᛋ", "madr": "ᛘ", "yr": "ᛦ", "os": "ᚩ", "cen": "ᚳ",
    "gear": "ᛄ", "ior": "ᛡ", "ing": "ᛝ",
}


def bounds(key):
    xs = [x for line in SHAPES[key] for x, _ in line]
    return min(xs), max(xs)


class Runes(Flowable):
    """One or more drawn runes side by side, centred in the given width.
    height is the stave height in points; the stroke width follows it."""

    def __init__(self, keys, height, width, color=colors.HexColor("#1f1d3a"), gap=None):
        super().__init__()
        self.keys, self.h, self.w, self.color = list(keys), height, width, color
        self.lw = max(1.2, height * 0.085)
        self.gap = height * 0.45 if gap is None else gap
        self.pad = self.lw

    def wrap(self, aw, ah):
        return self.w, self.h + 2 * self.pad

    def draw(self):
        c, h = self.canv, self.h
        widths = [(bounds(k)[1] - bounds(k)[0]) * h for k in self.keys]
        total = sum(widths) + self.gap * (len(self.keys) - 1)
        x = (self.w - total) / 2
        c.saveState()
        c.setStrokeColor(self.color)
        c.setLineWidth(self.lw)
        c.setLineCap(1)
        c.setLineJoin(1)
        for k, wd in zip(self.keys, widths):
            lo = bounds(k)[0]
            for line in SHAPES[k]:
                p = c.beginPath()
                for i, (px, py) in enumerate(line):
                    X, Y = x + (px - lo) * h, self.pad + py * h
                    p.moveTo(X, Y) if i == 0 else p.lineTo(X, Y)
                c.drawPath(p, stroke=1, fill=0)
            x += wd + self.gap
        c.restoreState()

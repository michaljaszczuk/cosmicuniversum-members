"""Reference values from Swiss Ephemeris for the engine tests (test-only; Swiss Ephemeris is NOT
used or shipped by the engines). Needs: pip install pyswisseph, and the sepl_18.se1 / semo_18.se1
files in SE_EPHE_PATH. Run: python engines/tools/make-swiss-fixtures.py engines/test/fixtures"""
import json, os, random, sys
from datetime import datetime, timedelta
import swisseph as swe

out_dir = sys.argv[1]
swe.set_ephe_path(os.environ.get("SE_EPHE_PATH", "./ephe"))
random.seed(20261118)
P = {"Sun": 0, "Moon": 1, "Mercury": 2, "Venus": 3, "Mars": 4, "Jupiter": 5, "Saturn": 6, "Uranus": 7, "Neptune": 8, "Pluto": 9}
west, ved = [], []
for i in range(400):
    t = datetime(1900, 1, 1) + timedelta(seconds=random.randrange(0, 126 * 365 * 86400))
    lat, lon = round(random.uniform(-60, 60), 4), round(random.uniform(-180, 180), 4)
    jd = swe.julday(t.year, t.month, t.day, t.hour + t.minute / 60 + t.second / 3600)
    utc = t.strftime("%Y-%m-%dT%H:%M:%SZ")
    w = {"utc": utc, "lat": lat, "lon": lon, "planets": {}}
    for n, p in P.items():
        xx, fl = swe.calc_ut(jd, p, swe.FLG_SWIEPH | swe.FLG_SPEED)
        assert fl & swe.FLG_SWIEPH, "ephemeris files missing"
        w["planets"][n] = [round(xx[0], 7), round(xx[3], 7)]
    cusps, ascmc = swe.houses_ex(jd, lat, lon, b"P", 0)
    w["asc"], w["mc"], w["placidus"] = round(ascmc[0], 7), round(ascmc[1], 7), [round(c, 7) for c in cusps]
    west.append(w)
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    v = {"utc": utc, "lat": lat, "lon": lon, "ayanamsa": round(swe.get_ayanamsa_ut(jd), 7), "grahas": {}}
    for n in ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"]:
        v["grahas"][n] = round(swe.calc_ut(jd, P[n], swe.FLG_SWIEPH | swe.FLG_SIDEREAL)[0][0], 7)
    v["grahas"]["Rahu"] = round(swe.calc_ut(jd, swe.MEAN_NODE, swe.FLG_SWIEPH | swe.FLG_SIDEREAL)[0][0], 7)
    v["lagna"] = round(swe.houses_ex(jd, lat, lon, b"W", swe.FLG_SIDEREAL)[1][0], 7)
    ved.append(v)
json.dump(west, open(os.path.join(out_dir, "western-swiss.json"), "w"))
json.dump(ved, open(os.path.join(out_dir, "vedic-swiss.json"), "w"))
print("wrote", len(west), "western and", len(ved), "vedic cases")

# Six-system birth reading engines

One birth input in, one JSON file of chart facts out, for six systems:
Western astrology, BaZi (Four Pillars), Cheng Gu (bone weight), Numerology, Vedic astrology
and Zi Wei Dou Shu. Plus a five-year window (anchor year, two before, two after) with each
system's facts for every year.

The engines only compute. They write no reading text. The paid report pipeline
(`tools/report`, `tools/shop`) turns these facts into the PDF.

- **No Swiss Ephemeris.** Positions come from the site's own tables
  (`public/tools/data/ephem-1850-2150.bin`, built from NASA JPL DE440s, public domain).
- **No runtime dependencies.** TypeScript that Node 22.18+ runs directly (no build step).
- **Fast.** A full six-system reading takes about 1 ms after the tables load (about 100 ms
  for a cold start of the CLI).
- **Written from the traditional rules.** Nothing is copied from other astrology code. The one
  data table taken from another project (Zi Wei star brightness, from iztro, MIT) is credited
  in `THIRD-PARTY-NOTICES.md`.

## Run

```bash
node engines/src/cli.ts input.json out.json
node --test engines/test/engines.test.ts
```

`input.json`:

```json
{ "name": "Alex Nowak", "gender": "female", "date": "1990-05-17", "time": "14:25",
  "place": "Kraków", "lat": 50.0614, "lon": 19.9366, "tz": "Europe/Warsaw",
  "options": { "anchorYear": 2026 } }
```

`time` may be `null` (unknown). `gender` (`male` / `female`) is needed for the BaZi luck pillars
and the Zi Wei chart, because both traditions set the direction of the life periods by it.
`fold` (0 or 1) picks the earlier or later instant on a clock-change night.

From code: `buildReading(input, options)` in `src/reading.ts`.

## Accuracy (tests in `test/engines.test.ts`)

| Check | Reference | Result |
|---|---|---|
| Planets Sun-Pluto, 400 births 1900-2026 | Swiss Ephemeris 2.10 with its JPL files | max 1.1" |
| Asc, MC, all 12 Placidus cusps | Swiss Ephemeris `houses_ex` | max 1.1" |
| Lahiri ayanamsa, sidereal grahas, Rahu, Lagna | Swiss Ephemeris, `SIDM_LAHIRI` | ayanamsa < 0.5", others < 4" |
| Every lunar month start 1929-2100 (2,128 months) | lunar-javascript 1.7 | all equal except 2097-08 (see limits) |
| BaZi pillars, luck start age and first luck pillar, 500 charts | lunar-javascript `EightChar` | all equal |
| Zi Wei: palaces, 14 main stars, 18 other stars, transformations, brightness, decades, 200 charts | iztro 2.6 | all equal |

The reference libraries are used only to make the test fixtures (`tools/make-*.{py,mjs}`);
none of them is needed to run or test the engines.

## Conventions (and the options that change them)

**Western.** The base chart is the site engine's `buildChart`, unchanged, so a customer sees the
same placements as in the free tool and the current report: tropical, whole sign houses, mean
node, orbs from `tools/config/conventions.json`. `options.western.houseSystem` adds a second
set of cusps (`placidus` or `equal`), computed with true obliquity and apparent sidereal time.

**BaZi.**
- Year pillar changes at the exact instant of Start of Spring (Sun at 315°); month pillar from
  the Sun's longitude at birth. Both use the instant, not the date, so births on a term day are
  right.
- `options.bazi.time`: `true-solar` (default) uses the Sun's real position at the birth
  longitude (longitude and equation of time). `clock` uses the clock. When the two give
  different pillars, the output says so (`clockTimeChangesPillars`).
- `options.bazi.ziHour`: `next-day` (default) starts the next day at 23:00; `midnight` keeps the
  day until 00:00 (the "late Zi hour" school). The hour stem is the same either way.
- Luck pillars: forward for a yang year stem and a man, or a yin year stem and a woman. Start
  age = days to the next (forward) or from the previous (backward) month term ÷ 3, from the
  exact term instants.
- Day master strength is shown as its facts (season, roots, helping stems) with a simple
  points rule (`strength.score`): season prosperous +2, strong +1, otherwise −1; +1 per root
  (max 3); +1 per helping stem. 4 or more = strong, 2-3 = balanced, below 2 = weak.
- Stars: Peach Blossom and Traveling Horse (from year and day branch), Nobleman and Academic
  (from the day stem). Branch clashes and six harmonies, in the chart and for each year.

**Chinese calendar.** Solar terms and new moons from the ephemeris. Months follow the rules of
the official calendar (GB/T 33661-2017): China Standard Time (Beijing local mean time before
1929); the 11th month holds the winter solstice; in a 13-month year the first month without a
principal term is the leap month.

**Cheng Gu.** Traditional weights for the lunar year (by stem-branch), month, day and double
hour. The lunar year starts at Chinese New Year. The day and hour come from the BaZi birth
moment (same solar-time and Zi-hour options), so the two systems never disagree on the hour.
`options.chenggu.leapMonth`: `split-15` (default; days 16+ of a leap month count as the next
month) or `same-month`. Without a birth time the result is a range.

**Numerology.** Pythagorean letter values. Life path by the "reduce the parts" method, the same
as the current report. Expression, soul urge (vowels), personality (consonants), maturity,
birthday (the day as it is, 1-31; reduced value also given) and personal years. Master numbers 11, 22, 33 are kept, except in personal years: those run as a 9-year cycle and are always 1-9 (Decoz, Affinity Numerology). Accents are removed (é → E,
ł → L). Names in other scripts get no name numbers (warning `nameNotLatin`) instead of made-up
values. Y is a vowel when no vowel is next to it.

**Vedic.** Sidereal zodiac, Lahiri ayanamsa (23.245524743° at 1956-03-21, carried with IAU 2006
precession), whole sign houses from the Lagna, mean Rahu/Ketu, nakshatra and pada of every
graha, dignity (exalted, debilitated, own sign), Vimshottari dasha with antardashas from the
Moon. Dasha year = 365.25 days (`options.vedic.dashaYear`).

**Zi Wei.** Common placement rules; the four-transformation table most schools use (Geng year:
Tai Yang, Wu Qu, Tai Yin, Tian Tong). Lunar date and hour from the BaZi birth moment, leap
month as in Cheng Gu. Decades start at the five-element bureau number and run forward for a
yang year and a man or a yin year and a woman. Ages are nominal (1 at birth, +1 at each Chinese
New Year).

## Output

`buildReading` returns `{ engine, input, status, western, bazi, chenggu, numerology, vedic, ziwei, window }`.
`status.<system>` is `complete`, `partial` or `unavailable`, with reasons (for example no birth
time: no Ascendant, Lagna or hour pillar, Cheng Gu as a range, no Zi Wei chart). The report must
say what is missing rather than fill the gap.

Names are given in English or pinyin. Chinese characters are kept as `zh` fields for checking
only (the report fonts have no CJK glyphs).

## Limits

- Dates 1851-2149 (the ephemeris tables cover 1850-2150).
- Before 1929 the Chinese calendar of the time came from almanacs (until 1912 from the Qing
  court's own astronomy), which a modern ephemeris cannot always reproduce. Rarely, a lunar
  date before 1929 is one day off from the almanac. In 1929-2100 only one month differs from
  lunar-javascript: August 2097, where the new moon falls 109 s after midnight. Predicting
  the Earth's rotation that far ahead is uncertain by more than that.
- Polar births: no Ascendant or Lagna past the polar circles (about 66.5°), as in the site
  engine. The shop already refuses birth towns past 66°.
- The Western Placidus option is undefined at polar latitudes (warning `placidusUndefined`).
- BaZi and Zi Wei need a gender for life periods. Without it those parts are left out.

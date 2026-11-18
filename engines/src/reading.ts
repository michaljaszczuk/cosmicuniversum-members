// One call for the whole six-system reading: validated input -> chart facts for every system,
// plus a five-year window (anchor year, two before, two after) of each system's year facts.
// Output is plain JSON. No text is written here: the report writer works only from these facts.

import { loadEph, jdFromDate, type Eph } from './astro.ts';
import { normalize, type BirthInput, InputError } from './input.ts';
import { westernChart, type WesternOptions } from './western.ts';
import { bazi, annualPillar, type BaziOptions } from './bazi.ts';
import { chenggu, type ChengguOptions } from './chenggu.ts';
import { numerology } from './numerology.ts';
import { vedic, dashaAt, type VedicOptions } from './vedic.ts';
import { ziwei, ziweiYear } from './ziwei.ts';
import { signOf } from '../../public/tools/js/chart.js';
import { wholeSignHouse } from '../../public/tools/js/houses.js';
import { birthRune } from '../../tools/report/birthsigns.mjs';

export const ENGINE_VERSION = '1.0.0';

export interface ReadingOptions {
  /** Year the five-year window is centred on (default: the current year). */
  anchorYear?: number;
  yearsBefore?: number;
  yearsAfter?: number;
  western?: WesternOptions;
  bazi?: BaziOptions;
  chenggu?: ChengguOptions;
  vedic?: VedicOptions;
}

type Status = { status: 'complete' | 'partial' | 'unavailable'; reasons: string[] };

function run<T>(fn: () => T): { ok: true; value: T } | { ok: false; error: string } {
  try {
    return { ok: true, value: fn() };
  } catch (e) {
    if (e instanceof InputError) throw e;
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function buildReading(input: BirthInput, opt: ReadingOptions = {}, eph?: Eph) {
  const E = eph ?? (await loadEph());
  const b = normalize(input);
  const status: Record<string, Status> = {};

  const west = westernChart(E, b, opt.western);
  status.western = b.hasTime ? { status: 'complete', reasons: [] } : { status: 'partial', reasons: ['noBirthTime: no Ascendant or houses'] };

  const bz = bazi(E, b, opt.bazi);
  const bzReasons = [!b.hasTime && 'noBirthTime: no hour pillar', !b.gender && 'noGender: no luck pillars'].filter(Boolean) as string[];
  status.bazi = { status: bzReasons.length ? 'partial' : 'complete', reasons: bzReasons };

  const key = bz.countsOn;
  const cg = chenggu(E, key, key.hourBranch, opt.chenggu);
  status.chenggu = cg.total ? { status: 'complete', reasons: [] } : { status: 'partial', reasons: ['noBirthTime: weight given as a range'] };

  const anchor = opt.anchorYear ?? new Date().getUTCFullYear();
  const years: number[] = [];
  for (let y = anchor - (opt.yearsBefore ?? 2); y <= anchor + (opt.yearsAfter ?? 2); y++) years.push(y);

  const num = numerology(b.name, b.y, b.m, b.d, years);
  status.numerology = num.names ? { status: 'complete', reasons: [] } : { status: 'partial', reasons: num.warnings };

  // Birth rune: Nigel Pennick's modern runic half-month calendar (Elder Futhark), from the local
  // birth date, the same table as the current report. Meanings live in the report library.
  const rune = birthRune(b.m, b.d);
  status.rune = { status: 'complete', reasons: rune.edge ? ['calendarsDiffer: another calendar gives ' + rune.edge.other.join(', ')] : [] };

  const ved = vedic(E, b, opt.vedic);
  status.vedic = b.hasTime ? { status: 'complete', reasons: [] } : { status: 'partial', reasons: ['noBirthTime: no Lagna or houses; Moon nakshatra may be off near a boundary'] };

  let zw = null;
  if (key.hourBranch === null || !b.gender) {
    status.ziwei = { status: 'unavailable', reasons: [!b.hasTime && 'noBirthTime', !b.gender && 'noGender'].filter(Boolean) as string[] };
  } else {
    const r = run(() => ziwei(E, key, key.hourBranch!, b.gender!));
    if (r.ok) { zw = r.value; status.ziwei = { status: 'complete', reasons: [] }; }
    else status.ziwei = { status: 'unavailable', reasons: [r.error] };
  }

  // Five-year window.
  const window = years.map((y) => {
    const mid = new Date(Date.UTC(y, 6, 1));
    const jd = E.ttFromUtc(jdFromDate(mid));
    const slow: Record<string, { sign: string; house: number | null }> = {};
    for (const p of ['Jupiter', 'Saturn']) {
      const lon = E.lon(p, jd);
      slow[p] = { sign: signOf(lon), house: west.asc === null ? null : wholeSignHouse(lon, west.asc) };
    }
    return {
      year: y,
      western: { midYear: slow },
      bazi: annualPillar(bz, y),
      numerology: { personalYear: num.personalYears.find((p) => p.year === y)!.number },
      vedic: dashaAt(ved, `${y}-07-01`),
      ziwei: zw ? ziweiYear(zw, y, zw.lunar.year) : null,
    };
  });

  return {
    engine: { name: 'cosmic-six-systems', version: ENGINE_VERSION, ephemeris: 'NASA JPL DE440s (Chebyshev tables)' },
    input: {
      name: b.name, gender: b.gender ?? null, date: b.date, time: b.time ?? null, place: b.place ?? null,
      lat: b.lat, lon: b.lon, tz: b.tz, utc: b.utc.toISOString(), hasTime: b.hasTime,
    },
    status,
    western: west,
    bazi: bz,
    chenggu: cg,
    numerology: num,
    rune: { ...rune, calendar: 'Nigel Pennick runic half-months (modern), Elder Futhark' },
    vedic: ved,
    ziwei: zw,
    window: { anchorYear: anchor, years: window },
  };
}

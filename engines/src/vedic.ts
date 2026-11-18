// Vedic (Jyotish) chart: sidereal zodiac with the Lahiri (Chitrapaksha) ayanamsa, whole sign
// houses from the Lagna, nakshatra and pada of every graha, and Vimshottari dasha from the Moon.
//
// Lahiri: 23.245524743 deg at 1956-03-21 0h TT (Indian Calendar Reform Committee value),
// carried to other dates with the IAU 2006 general precession in longitude. Sidereal
// longitudes are measured from the mean equinox, so nutation is removed from the apparent
// tropical positions first.

import { type Eph, jdFromDate, mod360, nutation, meanNode, dateFromJd } from './astro.ts';
import { anglesAt } from './houses.ts';
import type { Birth } from './input.ts';

const T0 = 2435553.5;
const AYAN_T0 = 23.250182778 - 0.004658035;

const precession = (jdTT: number): number => {
  const T = (jdTT - 2451545) / 36525;
  return (5028.796195 * T + 1.1054348 * T * T + 0.00007964 * T ** 3 - 0.000023857 * T ** 4) / 3600;
};

/** Lahiri ayanamsa (mean), degrees. */
export const lahiri = (jdTT: number): number => AYAN_T0 + precession(jdTT) - precession(T0);

export const RASHI = [
  ['Mesha', 'Aries'], ['Vrishabha', 'Taurus'], ['Mithuna', 'Gemini'], ['Karka', 'Cancer'], ['Simha', 'Leo'],
  ['Kanya', 'Virgo'], ['Tula', 'Libra'], ['Vrischika', 'Scorpio'], ['Dhanu', 'Sagittarius'], ['Makara', 'Capricorn'],
  ['Kumbha', 'Aquarius'], ['Meena', 'Pisces'],
].map(([name, western]) => ({ name, western }));

export const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
  'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada',
  'Uttara Bhadrapada', 'Revati',
];

/** Vimshottari order and years; nakshatra i is ruled by DASHA[i % 9]. */
export const DASHA: [string, number][] = [
  ['Ketu', 7], ['Venus', 20], ['Sun', 6], ['Moon', 10], ['Mars', 7], ['Rahu', 18], ['Jupiter', 16], ['Saturn', 19], ['Mercury', 17],
];

const GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const;
const EXALT: Record<string, number> = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const OWN: Record<string, number[]> = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10] };

const NAK = 360 / 27;

export interface VedicOptions {
  /** Days in a dasha year: 365.25 (default, Julian year) or 365.2422 (tropical year). */
  dashaYear?: number;
}

function place(lon: number) {
  const L = mod360(lon);
  const ni = Math.floor(L / NAK);
  return {
    lon: +L.toFixed(6),
    rashi: RASHI[Math.floor(L / 30)].name, rashiIndex: Math.floor(L / 30), degree: +(L % 30).toFixed(4),
    nakshatra: NAKSHATRAS[ni], nakshatraLord: DASHA[ni % 9][0], pada: Math.floor((L % NAK) / (NAK / 4)) + 1,
  };
}

function dignity(graha: string, rashi: number): string {
  if (!(graha in EXALT)) return 'none';
  if (EXALT[graha] === rashi) return 'exalted';
  if ((EXALT[graha] + 6) % 12 === rashi) return 'debilitated';
  if (OWN[graha].includes(rashi)) return 'own';
  return 'none';
}

export function vedic(eph: Eph, b: Birth, opt: VedicOptions = {}) {
  const jdU = jdFromDate(b.utc);
  const jdTT = eph.ttFromUtc(jdU);
  const ayan = lahiri(jdTT);
  const { dpsi } = nutation(jdTT);
  const sid = (tropicalApparent: number) => mod360(tropicalApparent - dpsi - ayan);
  const grahas: Record<string, ReturnType<typeof place> & { retro: boolean; dignity: string; house: number | null }> = {};
  const warnings: string[] = [];

  const lagna = b.hasTime ? anglesAt(eph, b.utc, b.lat, b.lon).asc : null;
  if (!b.hasTime) warnings.push('noBirthTime');
  else if (lagna === null) warnings.push('lagnaUndefined');
  const lagnaRashi = lagna === null ? null : Math.floor(sid(lagna) / 30);
  const houseOf = (r: number) => (lagnaRashi === null ? null : ((r - lagnaRashi + 12) % 12) + 1);

  for (const g of GRAHAS) {
    const { lon, speed } = eph.longitude(g, jdTT);
    const p = place(sid(lon));
    grahas[g] = { ...p, retro: g !== 'Sun' && g !== 'Moon' && speed < 0, dignity: dignity(g, p.rashiIndex), house: houseOf(p.rashiIndex) };
  }
  // Rahu is the mean node (as in conventions.json). It is referred to the mean equinox already,
  // so only the ayanamsa is removed.
  const node = meanNode(jdTT);
  for (const [k, lon] of [['Rahu', node], ['Ketu', node + 180]] as const) {
    const p = place(mod360(lon - ayan));
    grahas[k] = { ...p, retro: true, dignity: 'none', house: houseOf(p.rashiIndex) };
  }

  // Vimshottari from the Moon.
  const moon = mod360(grahas.Moon.lon);
  const ni = Math.floor(moon / NAK);
  const passed = (moon % NAK) / NAK;
  const Y = opt.dashaYear ?? 365.25;
  const startIdx = ni % 9;
  const birthJd = jdU;
  const firstStart = birthJd - passed * DASHA[startIdx][1] * Y;
  const maha = [];
  let t = firstStart;
  for (let k = 0; k < 10; k++) {
    const [lord, yrs] = DASHA[(startIdx + k) % 9];
    const end = t + yrs * Y;
    const antar = [];
    let a = t;
    for (let j = 0; j < 9; j++) {
      const [al, ay] = DASHA[(startIdx + k + j) % 9];
      const len = (yrs * ay / 120) * Y;
      antar.push({ lord: al, start: dateFromJd(a).toISOString().slice(0, 10), end: dateFromJd(a + len).toISOString().slice(0, 10) });
      a += len;
    }
    maha.push({ lord, years: yrs, start: dateFromJd(t).toISOString().slice(0, 10), end: dateFromJd(end).toISOString().slice(0, 10), antar });
    t = end;
  }

  return {
    zodiac: 'sidereal', ayanamsa: { name: 'Lahiri', degrees: +ayan.toFixed(6) }, houses: 'whole-sign',
    lagna: lagna === null ? null : place(sid(lagna)),
    grahas,
    moonNakshatra: { ...place(moon), fractionPassed: +passed.toFixed(4) },
    dasha: { system: 'Vimshottari', yearDays: Y, balanceAtBirthYears: +((1 - passed) * DASHA[startIdx][1]).toFixed(3), mahadashas: maha },
    warnings,
  };
}

/** Mahadasha and antardasha running on a date (YYYY-MM-DD). */
export function dashaAt(chart: ReturnType<typeof vedic>, date: string) {
  const m = chart.dasha.mahadashas.find((x) => x.start <= date && date < x.end);
  const a = m?.antar.find((x) => x.start <= date && date < x.end);
  return m ? { mahadasha: m.lord, antardasha: a?.lord ?? null, mahaEnds: m.end } : null;
}

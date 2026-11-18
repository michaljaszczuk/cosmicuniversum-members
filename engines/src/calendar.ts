// Chinese calendar: stems and branches, the 24 solar terms and the lunisolar month calendar,
// all computed from the DE440 ephemeris (no lookup tables).
//
// Lunar months follow the rules of the official Chinese calendar (GB/T 33661-2017):
// times in China Standard Time (UTC+8; before 1929 Beijing local mean time, as the almanacs
// of the time did); a month starts on the civil day of the new moon;
// the 11th month holds the winter solstice; in a year with 13 months between two 11th months,
// the first month without a principal term (zhongqi) is the leap month and repeats the
// number of the month before it.

import { type Eph, mod360, sunCrossing, nextNewMoon, utcFromTT, dateFromJd } from './astro.ts';

export interface Stem { key: string; zh: string; element: Element; yin: boolean }
export interface Branch { key: string; zh: string; element: Element; yin: boolean; animal: string }
export type Element = 'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water';

export const STEMS: Stem[] = [
  ['Jia', '甲', 'Wood', false], ['Yi', '乙', 'Wood', true], ['Bing', '丙', 'Fire', false], ['Ding', '丁', 'Fire', true],
  ['Wu', '戊', 'Earth', false], ['Ji', '己', 'Earth', true], ['Geng', '庚', 'Metal', false], ['Xin', '辛', 'Metal', true],
  ['Ren', '壬', 'Water', false], ['Gui', '癸', 'Water', true],
].map(([key, zh, element, yin]) => ({ key, zh, element, yin }) as Stem);

export const BRANCHES: Branch[] = [
  ['Zi', '子', 'Water', false, 'Rat'], ['Chou', '丑', 'Earth', true, 'Ox'], ['Yin', '寅', 'Wood', false, 'Tiger'],
  ['Mao', '卯', 'Wood', true, 'Rabbit'], ['Chen', '辰', 'Earth', false, 'Dragon'], ['Si', '巳', 'Fire', true, 'Snake'],
  ['Wu', '午', 'Fire', false, 'Horse'], ['Wei', '未', 'Earth', true, 'Goat'], ['Shen', '申', 'Metal', false, 'Monkey'],
  ['You', '酉', 'Metal', true, 'Rooster'], ['Xu', '戌', 'Earth', false, 'Dog'], ['Hai', '亥', 'Water', true, 'Pig'],
].map(([key, zh, element, yin, animal]) => ({ key, zh, element, yin, animal }) as Branch);

/** A stem-branch pair as indexes: stem 0-9, branch 0-11. */
export interface GanZhi { stem: number; branch: number }

export const cycleIndex = (g: GanZhi): number => (6 * g.stem - 5 * g.branch + 60) % 60;
export const fromCycle = (i: number): GanZhi => ({ stem: ((i % 10) + 10) % 10, branch: ((i % 12) + 12) % 12 });
export const ganzhiName = (g: GanZhi): string => `${STEMS[g.stem].key} ${BRANCHES[g.branch].key}`;

/** The 24 solar terms; index k is at Sun longitude 15k (k = 0 is the spring equinox). */
export const SOLAR_TERMS = [
  'Spring Equinox', 'Pure Brightness', 'Grain Rain', 'Start of Summer', 'Grain Buds', 'Grain in Ear',
  'Summer Solstice', 'Minor Heat', 'Major Heat', 'Start of Autumn', 'End of Heat', 'White Dew',
  'Autumn Equinox', 'Cold Dew', 'Frost Descent', 'Start of Winter', 'Minor Snow', 'Major Snow',
  'Winter Solstice', 'Minor Cold', 'Major Cold', 'Start of Spring', 'Rain Water', 'Awakening of Insects',
];

const CST = 8 * 60; // China Standard Time, minutes east of UTC
const BEIJING_LMT = (116 + 25 / 60) * 4; // Beijing local mean time, used by the calendar before 1929
const JD_1929 = 2425612.5; // 1929-01-01

/** Calendar time zone (minutes east of UTC) in force at a TT Julian date. */
const calendarZone = (jdTT: number): number => (jdTT < JD_1929 ? BEIJING_LMT : CST);

/** Julian day number (integer day count) of a Gregorian date. */
export function jdn(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a, m2 = m + 12 * a - 3;
  return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
}

/** Civil day number in a fixed-offset zone for a TT Julian date. */
function civilDay(eph: Eph, jdTT: number, offsetMin: number): number {
  return Math.floor(utcFromTT(eph, jdTT) + 0.5 + offsetMin / 1440);
}

/** Day pillar of a civil date (JDN 0 is a Jia Zi day + 49; 2000-01-01 is Wu Wu). */
export function dayPillar(y: number, m: number, d: number): GanZhi {
  return fromCycle(jdn(y, m, d) + 49);
}

/** Year pillar for a year number counted from the start of that year (Jia Zi = 1984). */
export function yearPillar(year: number): GanZhi {
  return fromCycle(year - 4);
}

/** UTC instant of solar term k (0-23) in the given Gregorian year. */
export function solarTermDate(eph: Eph, year: number, k: number): Date {
  const lon = 15 * k;
  // Term k falls about (lon - 280)/0.9856 days after Jan 1 (Sun is near 280 deg then).
  const jd0 = 2451544.5 + (year - 2000) * 365.2422 + mod360(lon - 280) / 0.98561 - 8;
  return dateFromJd(utcFromTT(eph, sunCrossing(eph, lon, jd0)));
}

// ---------- lunisolar calendar ----------

interface LunarMonth { start: number; month: number; leap: boolean; year: number }

const yearCache = new Map<number, LunarMonth[]>();

/** Months from the 11th month before the lunar year `ly` to the 11th month of `ly` (start day numbers). */
function monthsOfSui(eph: Eph, ly: number): LunarMonth[] {
  const hit = yearCache.get(ly);
  if (hit) return hit;
  const ws = (y: number) => sunCrossing(eph, 270, 2451544.5 + (y - 2000) * 365.2422 + 330);
  const ws0 = ws(ly - 1), ws1 = ws(ly);
  const wsDay0 = civilDay(eph, ws0, calendarZone(ws0)), wsDay1 = civilDay(eph, ws1, calendarZone(ws1));
  // New moons from before the first solstice until after the second.
  const moons: number[] = [];
  let jd = nextNewMoon(eph, ws0 - 35);
  while (moons.length < 16) {
    moons.push(jd);
    jd = nextNewMoon(eph, jd + 20);
  }
  const days = moons.map((m) => civilDay(eph, m, calendarZone(m)));
  const i0 = days.findLastIndex((d) => d <= wsDay0);
  const i1 = days.findLastIndex((d) => d <= wsDay1);
  const n = i1 - i0; // 12 or 13 months
  // Principal terms (multiples of 30 deg) as civil days, to find a month without one.
  const zq: number[] = [];
  let z = ws0 - 1;
  for (let k = 0; k < 14; k++) {
    z = sunCrossing(eph, mod360(270 + 30 * k), z + (k ? 25 : 0));
    zq.push(civilDay(eph, z, calendarZone(z)));
  }
  const hasZhongqi = (i: number) => zq.some((q) => q >= days[i] && q < days[i + 1]);
  const out: LunarMonth[] = [];
  let num = 11, leapUsed = n === 12;
  for (let i = i0; i < i1; i++) {
    let leap = false;
    if (i > i0 && !leapUsed && !hasZhongqi(i)) {
      leap = true;
      leapUsed = true;
    } else if (i > i0) {
      num = num % 12 + 1;
    }
    out.push({ start: days[i], month: num, leap, year: num >= 11 ? ly - 1 : ly });
  }
  out.push({ start: days[i1], month: 11, leap: false, year: ly }); // sentinel: next 11th month
  yearCache.set(ly, out);
  return out;
}

export interface LunarDate { year: number; month: number; day: number; leap: boolean; monthDays: number }

/** Chinese lunar date of a civil date (y, m, d taken as the day in question). */
export function lunarDate(eph: Eph, y: number, m: number, d: number): LunarDate {
  const day = jdn(y, m, d);
  for (const ly of [y, y + 1]) {
    const ms = monthsOfSui(eph, ly);
    for (let i = 0; i < ms.length - 1; i++) {
      if (day >= ms[i].start && day < ms[i + 1].start) {
        return { year: ms[i].year, month: ms[i].month, leap: ms[i].leap, day: day - ms[i].start + 1, monthDays: ms[i + 1].start - ms[i].start };
      }
    }
  }
  throw new RangeError('lunar date not found');
}

/** Gregorian date (y, m, d) of the Chinese New Year of lunar year `ly`. */
export function lunarNewYear(eph: Eph, ly: number): { y: number; m: number; d: number } {
  const first = monthsOfSui(eph, ly).find((x) => x.month === 1 && !x.leap && x.year === ly);
  if (!first) throw new Error('no first month');
  const dt = new Date((first.start - 2440588) * 86400000);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

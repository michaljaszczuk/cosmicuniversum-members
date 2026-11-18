// BaZi (Four Pillars). Traditional rules only:
// - year pillar changes at the instant of Start of Spring (Sun at 315 deg);
// - month pillar from the Sun's longitude at birth (12 "jie" terms), stem by the five-tigers rule;
// - day pillar from the civil date (sexagenary day count), hour pillar by the five-rats rule;
// - luck pillars: forward for a yang year stem and a man or a yin year stem and a woman,
//   start age = days to the next (or from the previous) jie term / 3.
// Options: true solar time (default) or clock time; Zi-hour day change at 23:00 (default) or midnight.

import { type Eph, jdFromDate, mod360, sunCrossing, utcFromTT, dateFromJd, equationOfTime } from './astro.ts';
import {
  STEMS, BRANCHES, type GanZhi, type Element, fromCycle, cycleIndex, ganzhiName, dayPillar, yearPillar, jdn,
} from './calendar.ts';
import type { Birth } from './input.ts';

export interface BaziOptions {
  /** 'true-solar' (default) uses the Sun's real position at the birth longitude; 'clock' uses the clock. */
  time?: 'true-solar' | 'clock';
  /** 'next-day' (default): 23:00 starts the next day. 'midnight': day changes at 00:00 (late Zi hour). */
  ziHour?: 'next-day' | 'midnight';
  luckPillars?: number;
}

const GENERATES: Record<Element, Element> = { Wood: 'Fire', Fire: 'Earth', Earth: 'Metal', Metal: 'Water', Water: 'Wood' };
const CONTROLS: Record<Element, Element> = { Wood: 'Earth', Earth: 'Water', Water: 'Fire', Fire: 'Metal', Metal: 'Wood' };
const ELEMENTS: Element[] = ['Wood', 'Fire', 'Earth', 'Metal', 'Water'];
const generatorOf = (e: Element) => ELEMENTS.find((x) => GENERATES[x] === e)!;
const controllerOf = (e: Element) => ELEMENTS.find((x) => CONTROLS[x] === e)!;

/** Hidden stems of each branch: main, middle, residual (stem indexes). */
export const HIDDEN: number[][] = [
  [9], [5, 9, 7], [0, 2, 4], [1], [4, 1, 9], [2, 4, 6], [3, 5], [5, 3, 1], [6, 8, 4], [7], [4, 7, 3], [8, 0],
];

export const TEN_GODS = [
  'Friend', 'Rob Wealth', 'Eating God', 'Hurting Officer', 'Indirect Wealth', 'Direct Wealth',
  'Seven Killings', 'Direct Officer', 'Indirect Resource', 'Direct Resource',
] as const;
export type TenGod = (typeof TEN_GODS)[number];

/** Ten god of stem `s` seen from day master `dm`. */
export function tenGod(dm: number, s: number): TenGod {
  const a = STEMS[dm], b = STEMS[s];
  const same = a.yin === b.yin;
  let k: number;
  if (a.element === b.element) k = 0;
  else if (GENERATES[a.element] === b.element) k = 2;
  else if (CONTROLS[a.element] === b.element) k = 4;
  else if (CONTROLS[b.element] === a.element) k = 6;
  else k = 8;
  return TEN_GODS[k + (same ? 0 : 1)];
}

const NAYIN = [
  ['Gold in the Sea', 'Metal'], ['Fire in the Furnace', 'Fire'], ['Wood of the Great Forest', 'Wood'],
  ['Earth by the Road', 'Earth'], ['Metal of the Sword Blade', 'Metal'], ['Fire on the Mountain Top', 'Fire'],
  ['Water in the Ravine', 'Water'], ['Earth of the City Wall', 'Earth'], ['White Wax Metal', 'Metal'],
  ['Willow Wood', 'Wood'], ['Spring Water', 'Water'], ['Earth on the Roof', 'Earth'], ['Thunderbolt Fire', 'Fire'],
  ['Pine and Cypress Wood', 'Wood'], ['Long Flowing Water', 'Water'], ['Gold in the Sand', 'Metal'],
  ['Fire at the Foot of the Mountain', 'Fire'], ['Wood of the Plain', 'Wood'], ['Earth on the Wall', 'Earth'],
  ['Gold Leaf Metal', 'Metal'], ['Lamp Fire', 'Fire'], ['Water of the Heavenly River', 'Water'],
  ['Earth of the Great Post Road', 'Earth'], ['Hairpin Metal', 'Metal'], ['Mulberry Wood', 'Wood'],
  ['Water of the Great Stream', 'Water'], ['Earth in the Sand', 'Earth'], ['Fire in the Sky', 'Fire'],
  ['Pomegranate Wood', 'Wood'], ['Water of the Great Sea', 'Water'],
] as const;

/** Na Yin ("sound") element of a pillar. */
export function nayin(g: GanZhi): { name: string; element: Element } {
  const [name, element] = NAYIN[Math.floor(cycleIndex(g) / 2)];
  return { name, element: element as Element };
}

const CLASH = [6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4, 5];
const HARMONY = [1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
/** Triad group of a branch: 0 water (Shen Zi Chen), 1 wood (Hai Mao Wei), 2 fire (Yin Wu Xu), 3 metal (Si You Chou). */
const TRIAD = [0, 3, 2, 1, 0, 3, 2, 1, 0, 3, 2, 1];
const PEACH = [9, 0, 3, 6]; // by triad: You, Zi, Mao, Wu
const HORSE = [2, 5, 8, 11]; // by triad: Yin, Si, Shen, Hai
const NOBLE: number[][] = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [3, 5], [3, 5]];
const ACADEMIC = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];

const pillarFacts = (g: GanZhi, dm: number | null) => ({
  name: ganzhiName(g),
  stem: { ...STEMS[g.stem], tenGod: dm === null ? null : tenGod(dm, g.stem) },
  branch: {
    ...BRANCHES[g.branch],
    hidden: HIDDEN[g.branch].map((s, i) => ({
      stem: STEMS[s].key, element: STEMS[s].element, role: ['main', 'middle', 'residual'][i],
      tenGod: dm === null ? null : tenGod(dm, s),
    })),
  },
  nayin: nayin(g),
});

/** Local solar date and time of the birth, minutes since that day's midnight. */
function solarClock(eph: Eph, b: Birth, mode: 'true-solar' | 'clock') {
  if (mode === 'clock') return { y: b.y, m: b.m, d: b.d, minutes: (b.h ?? 12) * 60 + (b.mi ?? 0), eotMinutes: null };
  const eot = equationOfTime(eph, jdFromDate(b.utc));
  const t = new Date(b.utc.getTime() + (b.lon * 4 + eot) * 60000);
  return {
    y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(),
    minutes: t.getUTCHours() * 60 + t.getUTCMinutes() + t.getUTCSeconds() / 60, eotMinutes: eot,
  };
}

function addDays(y: number, m: number, d: number, n: number) {
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

function hourPillars(eph: Eph, b: Birth, mode: 'true-solar' | 'clock', zi: 'next-day' | 'midnight') {
  const c = solarClock(eph, b, mode);
  const hb = Math.floor((c.minutes + 60) / 120) % 12;
  const late = c.minutes >= 23 * 60;
  const nextDay = addDays(c.y, c.m, c.d, 1);
  const dayDate = late && zi === 'next-day' ? nextDay : c;
  const day = dayPillar(dayDate.y, dayDate.m, dayDate.d);
  // Hour stem always follows the day that the Zi hour belongs to (next day's stem after 23:00).
  const stemDay = late ? dayPillar(nextDay.y, nextDay.m, nextDay.d) : day;
  const hour: GanZhi = { stem: ((stemDay.stem % 5) * 2 + hb) % 10, branch: hb };
  const countsOn = late && zi === 'next-day' ? nextDay : { y: c.y, m: c.m, d: c.d };
  return { day, hour, clock: c, countsOn, minutesToHourEdge: Math.min((c.minutes + 60) % 120, 120 - ((c.minutes + 60) % 120)) };
}

export function bazi(eph: Eph, b: Birth, opt: BaziOptions = {}) {
  const mode = opt.time ?? 'true-solar';
  const zi = opt.ziHour ?? 'next-day';
  const jdU = jdFromDate(b.utc);
  const jdTT = eph.ttFromUtc(jdU);
  const sunLon = eph.lon('Sun', jdTT);
  const warnings: string[] = [];

  // Year: changes at Start of Spring of the Gregorian year of the instant.
  const lichun = sunCrossing(eph, 315, eph.ttFromUtc(jdFromDate(new Date(Date.UTC(b.utc.getUTCFullYear(), 0, 15)))));
  const gzYear = jdTT >= lichun ? b.utc.getUTCFullYear() : b.utc.getUTCFullYear() - 1;
  const year = yearPillar(gzYear);

  // Month: 0 = Yin month (Start of Spring to Awakening of Insects).
  const mi = Math.floor(mod360(sunLon - 315) / 30);
  const month: GanZhi = { stem: ((year.stem % 5) * 2 + 2 + mi) % 10, branch: (2 + mi) % 12 };

  // Previous and next jie (month-starting term) instants.
  const prevJie = sunCrossing(eph, mod360(315 + 30 * mi), jdTT - 32);
  const nextJie = sunCrossing(eph, mod360(315 + 30 * (mi + 1)), jdTT);
  const nearTermHours = Math.min(jdTT - prevJie, nextJie - jdTT) * 24;
  if (nearTermHours < 2) warnings.push('birthNearSolarTerm');

  let day: GanZhi, hour: GanZhi | null = null, clockInfo = null;
  // The civil date and double hour the birth counts on, shared with Cheng Gu and Zi Wei.
  let countsOn = { y: b.y, m: b.m, d: b.d };
  if (b.hasTime) {
    const hp = hourPillars(eph, b, mode, zi);
    day = hp.day;
    hour = hp.hour;
    countsOn = hp.countsOn;
    clockInfo = { mode, solarDate: `${hp.clock.y}-${String(hp.clock.m).padStart(2, '0')}-${String(hp.clock.d).padStart(2, '0')}`,
      solarMinutes: Math.round(hp.clock.minutes), equationOfTimeMinutes: hp.clock.eotMinutes === null ? null : +hp.clock.eotMinutes.toFixed(1) };
    if (hp.minutesToHourEdge < 15) warnings.push('birthNearHourEdge');
    const other = hourPillars(eph, b, mode === 'clock' ? 'true-solar' : 'clock', zi);
    if (cycleIndex(other.hour) !== cycleIndex(hp.hour) || cycleIndex(other.day) !== cycleIndex(hp.day)) {
      warnings.push(mode === 'clock' ? 'trueSolarTimeChangesPillars' : 'clockTimeChangesPillars');
    }
  } else {
    day = dayPillar(b.y, b.m, b.d);
    warnings.push('noBirthTime');
  }

  const dm = day.stem;
  const dmEl = STEMS[dm].element;
  const pillars = {
    year: pillarFacts(year, dm), month: pillarFacts(month, dm),
    day: { ...pillarFacts(day, dm), stem: { ...STEMS[dm], tenGod: 'Day Master' } },
    hour: hour ? pillarFacts(hour, dm) : null,
  };

  // Element count of the eight characters (stems + branch main elements).
  const all: GanZhi[] = [year, month, day, ...(hour ? [hour] : [])];
  const count: Record<Element, number> = { Wood: 0, Fire: 0, Earth: 0, Metal: 0, Water: 0 };
  for (const g of all) { count[STEMS[g.stem].element]++; count[BRANCHES[g.branch].element]++; }

  // Day master strength: season, roots, helping stems (traditional three checks).
  const seasonEl = BRANCHES[month.branch].element;
  const season = seasonEl === dmEl ? 'prosperous' : GENERATES[seasonEl] === dmEl ? 'strong'
    : GENERATES[dmEl] === seasonEl ? 'resting' : CONTROLS[dmEl] === seasonEl ? 'trapped' : 'dead';
  const support = new Set<Element>([dmEl, generatorOf(dmEl)]);
  const roots = all.flatMap((g, i) => HIDDEN[g.branch].some((s) => STEMS[s].element === dmEl)
    ? [['year', 'month', 'day', 'hour'][i]] : []);
  const helpers = all.filter((g, i) => i !== 2 && support.has(STEMS[g.stem].element)).length;
  const score = (season === 'prosperous' ? 2 : season === 'strong' ? 1 : -1) + Math.min(roots.length, 3) + helpers;
  const strength = score >= 4 ? 'strong' : score >= 2 ? 'balanced' : 'weak';
  const balancing = strength === 'weak'
    ? [generatorOf(dmEl), dmEl]
    : strength === 'strong' ? [GENERATES[dmEl], CONTROLS[dmEl], controllerOf(dmEl)] : [];

  // Symbolic stars.
  const branches = all.map((g) => g.branch);
  const posName = (i: number) => ['year', 'month', 'day', 'hour'][i];
  const find = (targets: number[]) => branches.flatMap((x, i) => (targets.includes(x) ? [posName(i)] : []));
  const triads = [...new Set([TRIAD[year.branch], TRIAD[day.branch]])];
  const stars = {
    peachBlossom: { branches: triads.map((t) => BRANCHES[PEACH[t]].key), in: find(triads.map((t) => PEACH[t])) },
    travelingHorse: { branches: triads.map((t) => BRANCHES[HORSE[t]].key), in: find(triads.map((t) => HORSE[t])) },
    nobleman: { branches: NOBLE[dm].map((x) => BRANCHES[x].key), in: find(NOBLE[dm]) },
    academic: { branches: [BRANCHES[ACADEMIC[dm]].key], in: find([ACADEMIC[dm]]) },
  };
  const relations: { kind: 'clash' | 'harmony'; between: [string, string] }[] = [];
  for (let i = 0; i < branches.length; i++) for (let j = i + 1; j < branches.length; j++) {
    if (CLASH[branches[i]] === branches[j]) relations.push({ kind: 'clash', between: [posName(i), posName(j)] });
    if (HARMONY[branches[i]] === branches[j]) relations.push({ kind: 'harmony', between: [posName(i), posName(j)] });
  }

  // Luck pillars.
  let luck = null;
  if (b.gender) {
    const forward = STEMS[year.stem].yin === (b.gender === 'female');
    const days = forward ? nextJie - jdTT : jdTT - prevJie;
    const startYears = days / 3;
    const n = opt.luckPillars ?? 9;
    const startDate = new Date(b.utc.getTime() + startYears * 365.2425 * 86400000);
    luck = {
      direction: forward ? 'forward' : 'backward',
      startAge: { years: Math.floor(startYears), months: Math.floor((startYears % 1) * 12), decimal: +startYears.toFixed(2) },
      referenceTerm: dateFromJd(utcFromTT(eph, forward ? nextJie : prevJie)).toISOString(),
      pillars: Array.from({ length: n }, (_, i) => {
        const g = fromCycle(cycleIndex(month) + (forward ? i + 1 : -(i + 1)));
        const from = new Date(startDate.getTime() + i * 10 * 365.2425 * 86400000);
        return { ...pillarFacts(g, dm), fromAge: +(startYears + 10 * i).toFixed(1), fromYear: from.getUTCFullYear() };
      }),
    };
  } else warnings.push('noGenderNoLuckPillars');

  return {
    options: { time: mode, ziHour: zi }, clock: clockInfo,
    pillars, dayMaster: { stem: STEMS[dm].key, element: dmEl, yin: STEMS[dm].yin },
    elements: { count, total: all.length * 2, missing: ELEMENTS.filter((e) => count[e] === 0) },
    strength: { season, roots, helpingStems: helpers, score, verdict: strength, balancingElements: balancing },
    stars, relations, luck, warnings,
    countsOn: { ...countsOn, hourBranch: hour ? hour.branch : null },
  };
}

/** The annual pillar of Gregorian year `y` (from its Start of Spring) seen from a chart. */
export function annualPillar(chart: ReturnType<typeof bazi>, y: number) {
  const g = yearPillar(y);
  const dm = STEMS.findIndex((s) => s.key === chart.dayMaster.stem);
  const natal = (['year', 'month', 'day', 'hour'] as const).flatMap((k) => {
    const p = chart.pillars[k];
    return p ? [{ k, branch: BRANCHES.findIndex((x) => x.key === p.branch.key) }] : [];
  });
  const luck = chart.luck?.pillars.findLast((p) => p.fromYear <= y) ?? null;
  return {
    year: y, ...pillarFacts(g, dm),
    clashes: natal.filter((n) => CLASH[n.branch] === g.branch).map((n) => n.k),
    harmonies: natal.filter((n) => HARMONY[n.branch] === g.branch).map((n) => n.k),
    luckPillar: luck ? luck.name : null,
  };
}

export { jdn };

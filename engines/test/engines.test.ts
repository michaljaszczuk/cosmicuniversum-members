// Engine tests against independent references (Swiss Ephemeris, lunar-javascript, iztro), stored
// as fixtures in test/fixtures (rebuild with engines/tools/make-*.{py,mjs}).
// Run: node --test engines/test/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadEph, mod360, jdFromDate } from '../src/astro.ts';
import { housesAt, anglesAt } from '../src/houses.ts';
import { lunarDate, STEMS, BRANCHES, solarTermDate } from '../src/calendar.ts';
import { normalize, InputError } from '../src/input.ts';
import { bazi, tenGod } from '../src/bazi.ts';
import { chenggu } from '../src/chenggu.ts';
import { numerology, reduce } from '../src/numerology.ts';
import { vedic, lahiri } from '../src/vedic.ts';
import { ziwei, MAIN_STARS, AUX_STARS, TRANSFORMATIONS } from '../src/ziwei.ts';
import { buildReading } from '../src/reading.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const fx = (f: string) => JSON.parse(readFileSync(path.join(here, 'fixtures', f), 'utf8'));
const eph = await loadEph();
const arcsec = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180) * 3600;
const zhName = (name: string) => {
  const [s, b] = name.split(' ');
  return STEMS.find((x) => x.key === s)!.zh + BRANCHES.find((x) => x.key === b)!.zh;
};
const fakeBirth = (utc: string, lat: number, lon: number) => normalizeUtc(utc, lat, lon);
function normalizeUtc(utc: string, lat: number, lon: number) {
  const d = new Date(utc);
  const p2 = (x: number) => String(x).padStart(2, '0');
  return normalize({ name: 'Test', date: `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`,
    time: `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`, lat, lon, tz: 'UTC' });
}

test('western: planets within 4" and Asc/MC/Placidus within 2" of Swiss Ephemeris (births to 2026)', () => {
  let worst = 0, worstAng = 0;
  for (const c of fx('western-swiss.json')) {
    const utc = new Date(c.utc);
    const jdTT = eph.ttFromUtc(jdFromDate(utc));
    for (const [body, [lon]] of Object.entries(c.planets) as [string, number[]][]) {
      const d = arcsec(eph.lon(body, jdTT), lon);
      worst = Math.max(worst, d);
      assert.ok(d < 4, `${body} ${c.utc}: ${d.toFixed(2)}"`);
    }
    const h = housesAt(eph, utc, c.lat, c.lon, 'placidus')!;
    const ds = [arcsec(h.asc, c.asc), arcsec(h.mc, c.mc), ...h.cusps.map((x, i) => arcsec(x, c.placidus[i]))];
    worstAng = Math.max(worstAng, ...ds);
    assert.ok(Math.max(...ds) < 2, `angles ${c.utc}: ${Math.max(...ds).toFixed(2)}"`);
  }
  console.log(`  worst planet ${worst.toFixed(2)}", worst angle/cusp ${worstAng.toFixed(2)}"`);
});

test('vedic: Lahiri ayanamsa within 0.5", sidereal grahas and Rahu within 4" of Swiss Ephemeris', () => {
  for (const c of fx('vedic-swiss.json')) {
    const b = { ...fakeBirth(c.utc, c.lat, c.lon), utc: new Date(c.utc) };
    const v = vedic(eph, b);
    assert.ok(arcsec(lahiri(eph.ttFromUtc(jdFromDate(new Date(c.utc)))), c.ayanamsa) < 0.5, 'ayanamsa');
    for (const [g, lon] of Object.entries(c.grahas) as [string, number][]) {
      assert.ok(arcsec(v.grahas[g].lon, lon) < 4, `${g} ${c.utc}`);
    }
  }
});

test('vedic: exact-instant Lagna within 2" of Swiss Ephemeris', () => {
  for (const c of fx('vedic-swiss.json')) {
    const b = { ...fakeBirth(c.utc, c.lat, c.lon), utc: new Date(c.utc) };
    const v = vedic(eph, b);
    assert.ok(arcsec(v.lagna!.lon, c.lagna) < 2, `lagna ${c.utc}`);
  }
});

test('calendar: every lunar month 1929-2100 matches lunar-javascript (except 2097-08, new moon 109 s after midnight)', () => {
  let n = 0;
  for (const [date, year, month, leap] of fx('lunar-months.json')) {
    const [y, m, d] = date.split('-').map(Number);
    const L = lunarDate(eph, y, m, d);
    if (date.startsWith('2097-08')) continue;
    assert.deepEqual([L.year, L.month, L.leap ? 1 : 0, L.day], [year, month, leap, 1], date);
    n++;
  }
  assert.ok(n > 2100);
});

test('calendar: solar terms land on the published dates', () => {
  // Start of Spring 2024: 4 Feb 16:27 Beijing time; Winter Solstice 2025: 21 Dec 23:03 Beijing time.
  const t1 = solarTermDate(eph, 2024, 21);
  assert.ok(Math.abs(t1.getTime() - Date.parse('2024-02-04T08:27:00Z')) < 90e3, t1.toISOString());
  const t2 = solarTermDate(eph, 2025, 18);
  assert.ok(Math.abs(t2.getTime() - Date.parse('2025-12-21T15:03:00Z')) < 90e3, t2.toISOString());
});

test('bazi: four pillars, luck start and first luck pillar match lunar-javascript (500 charts)', () => {
  for (const c of fx('bazi-lunarjs.json')) {
    const b = normalize({ name: 'T', gender: c.gender, date: c.date, time: c.time, lat: 31.23, lon: 121.47, tz: 'Asia/Shanghai' });
    const r = bazi(eph, b, { time: 'clock', ziHour: 'next-day' });
    const mine = [r.pillars.year, r.pillars.month, r.pillars.day, r.pillars.hour!].map((p) => zhName(p.name));
    assert.deepEqual(mine, c.pillars, `${c.date} ${c.time}`);
    assert.ok(Math.abs(r.luck!.startAge.decimal - c.luckStart) < 0.1, `luck start ${c.date}`);
    assert.equal(zhName(r.luck!.pillars[0].name), c.firstLuck);
  }
});

test('bazi: ten gods, true solar time and late Zi rule', () => {
  assert.equal(tenGod(0, 0), 'Friend');
  assert.equal(tenGod(0, 6), 'Seven Killings'); // Jia sees Geng
  assert.equal(tenGod(0, 7), 'Direct Officer'); // Jia sees Xin
  assert.equal(tenGod(0, 9), 'Direct Resource'); // Jia sees Gui
  // Warsaw 12:45 CET: local solar time is about 13:06, so the hour is Wei (13-15); the clock says Wu.
  const b = normalize({ name: 'T', gender: 'male', date: '2000-01-01', time: '12:45', lat: 52.23, lon: 21.01, tz: 'Europe/Warsaw' });
  assert.equal(bazi(eph, b).pillars.hour!.branch.key, 'Wei');
  assert.equal(bazi(eph, b, { time: 'clock' }).pillars.hour!.branch.key, 'Wu');
  assert.ok(bazi(eph, b).warnings.includes('clockTimeChangesPillars'));
  // 23:30 clock time: next-day rule moves the day, midnight rule keeps it; hour stem is the same.
  const late = normalize({ name: 'T', date: '2000-01-01', time: '23:30', lat: 31.23, lon: 121.47, tz: 'Asia/Shanghai' });
  const a = bazi(eph, late, { time: 'clock', ziHour: 'next-day' });
  const m = bazi(eph, late, { time: 'clock', ziHour: 'midnight' });
  assert.equal(a.pillars.day.name, 'Ji Wei');
  assert.equal(m.pillars.day.name, 'Wu Wu');
  assert.equal(a.pillars.hour!.name, m.pillars.hour!.name);
});

test('chenggu: totals stay in the traditional 2.1-7.1 liang range and need the lunar year', () => {
  const r = chenggu(eph, { y: 1990, m: 5, d: 17 }, 7);
  assert.equal(r.lunar.yearPillar, 'Geng Wu');
  assert.equal(r.lunar.month, 4);
  assert.equal(r.lunar.day, 23);
  assert.equal(r.total!.qian, 9 + 9 + 8 + 8); // Geng Wu 0.9, month 4 0.9, day 23 0.8, Wei hour 0.8
  const open = chenggu(eph, { y: 1990, m: 5, d: 17 }, null);
  assert.equal(open.total, null);
  assert.deepEqual(open.range, { min: 26 + 6, max: 26 + 16 });
  // Before Chinese New Year the previous lunar year counts.
  assert.equal(chenggu(eph, { y: 1990, m: 1, d: 20 }, 0).lunar.yearPillar, 'Ji Si');
});

test('numerology: master numbers, accents and non-Latin names', () => {
  assert.equal(reduce(29), 11);
  assert.equal(reduce(38), 11);
  assert.equal(reduce(48), 3);
  const n = numerology('Łucja Żółć', 1990, 5, 17, [2026]);
  assert.equal(n.names!.letters, 'LUCJA ZOLC');
  assert.equal(n.lifePath.number, reduce(5 + 8 + 1)); // 5 + (1+7=8) + (1990 -> 19 -> 10 -> 1)
  assert.equal(numerology('李小龙', 1940, 11, 27).names, null);
  assert.deepEqual(numerology('李小龙', 1940, 11, 27).warnings, ['nameNotLatin']);
});

test('ziwei: palaces, stars, transformations, brightness and decades match iztro (200 charts)', () => {
  const ZH: Record<string, string> = Object.fromEntries([...Object.entries(MAIN_STARS), ...Object.entries(AUX_STARS)].map(([k, v]) => [v.zh, k]));
  const SH: Record<string, string> = { 禄: TRANSFORMATIONS[0], 权: TRANSFORMATIONS[1], 科: TRANSFORMATIONS[2], 忌: TRANSFORMATIONS[3] };
  const LV: Record<string, string | null> = { 庙: 'temple', 旺: 'prosperous', 得: 'gaining', 利: 'favourable', 平: 'neutral', 不: 'weak', 陷: 'fallen', '': null };
  for (const c of fx('ziwei-iztro.json')) {
    const [y, m, d] = c.date;
    const z = ziwei(eph, { y, m, d }, c.hourBranch, c.gender);
    assert.equal(BRANCHES.find((b) => b.key === z.lifePalace)!.zh, c.life);
    assert.equal(BRANCHES.find((b) => b.key === z.bodyPalace)!.zh, c.body);
    for (const p of c.palaces) {
      const mine = z.palaces.find((q) => BRANCHES.find((b) => b.key === q.branch)!.zh === p.branch)!;
      assert.equal(STEMS.find((s) => s.key === mine.stem)!.zh, p.stem);
      assert.equal(mine.decade.fromAge, p.decade);
      const ref = p.stars.map(([name, mut, br]: string[]) => `${ZH[name]}:${mut ? SH[mut] : ''}:${ZH[name] in MAIN_STARS ? LV[br] : ''}`).sort();
      const got = [...mine.mainStars.map((s) => `${s.key}:${s.transformation ?? ''}:${s.brightness}`),
        ...mine.auxStars.map((s) => `${s.key}:${s.transformation ?? ''}:`)].sort();
      assert.deepEqual(got, ref, `${c.date.join('-')} h${c.hourBranch} ${p.branch}`);
    }
  }
});

test('input: rejects bad and dangerous input with clear errors', () => {
  const ok = { name: 'A', date: '1990-05-17', time: '10:00', lat: 50, lon: 20, tz: 'Europe/Warsaw' };
  assert.throws(() => normalize({ ...ok, date: '1990-02-30' }), InputError);
  assert.throws(() => normalize({ ...ok, date: '1700-01-01' }), InputError);
  assert.throws(() => normalize({ ...ok, time: '24:10' }), InputError);
  assert.throws(() => normalize({ ...ok, tz: 'Mars/Olympus' }), InputError);
  assert.throws(() => normalize({ ...ok, lat: NaN }), InputError);
  assert.throws(() => normalize({ ...ok, name: '' }), InputError);
  assert.throws(() => normalize({ ...ok, date: '2021-03-28', time: '02:30' }), /did not exist/);
  assert.throws(() => normalize({ ...ok, date: '2021-10-31', time: '02:30' }), /twice/);
  assert.equal(normalize({ ...ok, date: '2021-10-31', time: '02:30', fold: 1 }).utc.toISOString(), '2021-10-31T01:30:00.000Z');
});

test('reading: all six systems, statuses without birth time, and speed', async () => {
  const inp = { name: 'Alex Nowak', gender: 'female' as const, date: '1990-05-17', time: '14:25', lat: 50.0614, lon: 19.9366, tz: 'Europe/Warsaw' };
  const t0 = performance.now();
  const r = await buildReading(inp, { anchorYear: 2026 }, eph);
  const ms = performance.now() - t0;
  for (const k of ['western', 'bazi', 'chenggu', 'numerology', 'vedic', 'ziwei', 'rune']) assert.equal(r.status[k].status, 'complete', k);
  assert.equal(r.rune.rune, 'Ingwaz'); // 17 May: Ingwaz half-month (14-28 May)
  assert.deepEqual(r.window.years.map((y) => y.year), [2024, 2025, 2026, 2027, 2028]);
  assert.ok(ms < 200, `reading took ${ms.toFixed(0)} ms`);
  const noTime = await buildReading({ ...inp, time: null }, { anchorYear: 2026 }, eph);
  assert.equal(noTime.status.ziwei.status, 'unavailable');
  assert.equal(noTime.status.chenggu.status, 'partial');
  assert.equal(noTime.ziwei, null);
  assert.equal(noTime.vedic.lagna, null);
  assert.ok(JSON.stringify(r).length < 100000);
});

test('personal year is always 1-9 (9-year cycle)', async () => {
  const { personalYear } = await import('../src/numerology.ts');
  // 2 + 9 + (2+0+2+9) = 24 -> 6
  assert.equal(personalYear(2, 9, 2029), 6);
  for (let m = 1; m <= 12; m++) for (let d = 1; d <= 31; d++) for (const y of [1993, 2026, 2029, 2099]) {
    const n = personalYear(m, d, y); assert.ok(n >= 1 && n <= 9, `${m}/${d}/${y} -> ${n}`);
  }
  assert.equal(personalYear(11, 11, 2026), 5); // 11 + 11 + (2+0+2+6) = 32 -> 5, not 11 or 22
});

test('birthday number is the day as it is (1-31)', () => {
  assert.deepEqual(numerology('Ann Lee', 1990, 3, 29).birthday, { day: 29, reduced: 11 });
  assert.deepEqual(numerology('Ann Lee', 1990, 3, 31).birthday, { day: 31, reduced: 4 });
});

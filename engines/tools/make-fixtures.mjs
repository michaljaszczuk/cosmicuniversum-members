// Reference values from lunar-javascript and iztro (both MIT) for the engine tests.
// Test-only: neither library is used by the engines. Needs both installed (npm i lunar-javascript iztro).
// Run: node engines/tools/make-fixtures.mjs engines/test/fixtures
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
const require = createRequire(path.join(process.cwd(), 'x.js'));
const { Solar } = require('lunar-javascript');
const { astro } = require('iztro');
const out = process.argv[2];

// Lunar month starts 1929-2100 (one row per month: Gregorian date, lunar year, month, leap).
const months = [];
for (let t = Date.UTC(1929, 0, 1); t <= Date.UTC(2100, 11, 31); t += 86400000) {
  const d = new Date(t);
  const L = Solar.fromYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()).getLunar();
  if (L.getDay() === 1) months.push([d.toISOString().slice(0, 10), L.getYear(), Math.abs(L.getMonth()), L.getMonth() < 0 ? 1 : 0]);
}
writeFileSync(path.join(out, 'lunar-months.json'), JSON.stringify(months));

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const p2 = (x) => String(x).padStart(2, '0');

// BaZi (clock time, 23:00 starts the next day) for Shanghai births, years without China summer time.
const bazi = [];
while (bazi.length < 500) {
  const y = 1930 + Math.floor(rnd() * 170), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
  const h = Math.floor(rnd() * 24), mi = Math.floor(rnd() * 60), g = rnd() < 0.5 ? 'male' : 'female';
  if ((y >= 1986 && y <= 1991) || (y >= 1940 && y <= 1949)) continue;
  const ec = Solar.fromYmdHms(y, m, d, h, mi, 0).getLunar().getEightChar(); ec.setSect(1);
  const yun = ec.getYun(g === 'male' ? 1 : 0);
  bazi.push({ date: `${y}-${p2(m)}-${p2(d)}`, time: `${p2(h)}:${p2(mi)}`, gender: g,
    pillars: [ec.getYear(), ec.getMonth(), ec.getDay(), ec.getTime()],
    luckStart: +(yun.getStartYear() + yun.getStartMonth() / 12 + yun.getStartDay() / 365).toFixed(3),
    firstLuck: yun.getDaYun()[1].getGanZhi() });
}
writeFileSync(path.join(out, 'bazi-lunarjs.json'), JSON.stringify(bazi));

// Zi Wei charts from iztro (zh-CN names), 1930-2099. Only the stars the engine places are kept.
const { MAIN_STARS, AUX_STARS } = await import('../src/ziwei.ts');
const KEEP = new Set([...Object.values(MAIN_STARS), ...Object.values(AUX_STARS)].map((s) => s.zh));
const zw = [];
while (zw.length < 200) {
  const y = 1930 + Math.floor(rnd() * 170), m = 1 + Math.floor(rnd() * 12), d = 1 + Math.floor(rnd() * 28);
  const hb = Math.floor(rnd() * 12), g = rnd() < 0.5 ? 'male' : 'female';
  const a = astro.bySolar(`${y}-${m}-${d}`, hb, g === 'male' ? '男' : '女', true, 'zh-CN');
  zw.push({ date: [y, m, d], hourBranch: hb, gender: g, life: a.earthlyBranchOfSoulPalace, body: a.earthlyBranchOfBodyPalace,
    palaces: a.palaces.map((p) => ({ branch: p.earthlyBranch, stem: p.heavenlyStem, decade: p.decadal.range[0],
      stars: [...p.majorStars, ...p.minorStars, ...p.adjectiveStars].filter((s) => KEEP.has(s.name)).map((s) => [s.name, s.mutagen ?? '', s.brightness ?? '']) })) });
}
writeFileSync(path.join(out, 'ziwei-iztro.json'), JSON.stringify(zw));
console.log('wrote', months.length, 'lunar months,', bazi.length, 'BaZi and', zw.length, 'Zi Wei charts');

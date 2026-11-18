// Zi Wei Dou Shu chart: twelve palaces, the 14 main stars, the main auxiliary stars, the four
// transformations of the birth year, the five-element bureau and the ten-year decades.
// Placement rules are the common ("Quan Shu") ones; the four-transformation table is the one
// most schools use (Geng year: Tai Yang, Wu Qu, Tai Yin, Tian Tong).
// Input is the lunar date and double hour from the same birth moment as the BaZi chart.
// Ages in Zi Wei are nominal ages (1 at birth, +1 at each Chinese New Year).

import type { Eph } from './astro.ts';
import { lunarDate, yearPillar, BRANCHES, STEMS, cycleIndex } from './calendar.ts';
import { nayin } from './bazi.ts';
import { BRIGHTNESS_FROM_YIN } from './ziwei-brightness.ts';

export const PALACES = ['Life', 'Siblings', 'Spouse', 'Children', 'Wealth', 'Health', 'Travel', 'Friends',
  'Career', 'Property', 'Wellbeing', 'Parents'];

export const MAIN_STARS: Record<string, { pinyin: string; zh: string; gloss: string }> = {
  ziwei: { pinyin: 'Zi Wei', zh: '紫微', gloss: 'Emperor' },
  tianji: { pinyin: 'Tian Ji', zh: '天机', gloss: 'Strategist' },
  taiyang: { pinyin: 'Tai Yang', zh: '太阳', gloss: 'Sun' },
  wuqu: { pinyin: 'Wu Qu', zh: '武曲', gloss: 'General' },
  tiantong: { pinyin: 'Tian Tong', zh: '天同', gloss: 'Harmony' },
  lianzhen: { pinyin: 'Lian Zhen', zh: '廉贞', gloss: 'Integrity' },
  tianfu: { pinyin: 'Tian Fu', zh: '天府', gloss: 'Treasury' },
  taiyin: { pinyin: 'Tai Yin', zh: '太阴', gloss: 'Moon' },
  tanlang: { pinyin: 'Tan Lang', zh: '贪狼', gloss: 'Desire' },
  jumen: { pinyin: 'Ju Men', zh: '巨门', gloss: 'Great Gate' },
  tianxiang: { pinyin: 'Tian Xiang', zh: '天相', gloss: 'Minister' },
  tianliang: { pinyin: 'Tian Liang', zh: '天梁', gloss: 'Protector' },
  qisha: { pinyin: 'Qi Sha', zh: '七杀', gloss: 'Seven Killings' },
  pojun: { pinyin: 'Po Jun', zh: '破军', gloss: 'Army Breaker' },
};

export const AUX_STARS: Record<string, { pinyin: string; zh: string; gloss: string; kind: 'lucky' | 'difficult' | 'other' }> = {
  zuofu: { pinyin: 'Zuo Fu', zh: '左辅', gloss: 'Left Assistant', kind: 'lucky' },
  youbi: { pinyin: 'You Bi', zh: '右弼', gloss: 'Right Assistant', kind: 'lucky' },
  wenchang: { pinyin: 'Wen Chang', zh: '文昌', gloss: 'Literary Talent', kind: 'lucky' },
  wenqu: { pinyin: 'Wen Qu', zh: '文曲', gloss: 'Literary Arts', kind: 'lucky' },
  tiankui: { pinyin: 'Tian Kui', zh: '天魁', gloss: 'Heavenly Leader', kind: 'lucky' },
  tianyue: { pinyin: 'Tian Yue', zh: '天钺', gloss: 'Heavenly Halberd', kind: 'lucky' },
  lucun: { pinyin: 'Lu Cun', zh: '禄存', gloss: 'Salary Keeper', kind: 'other' },
  tianma: { pinyin: 'Tian Ma', zh: '天马', gloss: 'Heavenly Horse', kind: 'other' },
  qingyang: { pinyin: 'Qing Yang', zh: '擎羊', gloss: 'Ram Blade', kind: 'difficult' },
  tuoluo: { pinyin: 'Tuo Luo', zh: '陀罗', gloss: 'Spinning Top', kind: 'difficult' },
  huoxing: { pinyin: 'Huo Xing', zh: '火星', gloss: 'Fire Star', kind: 'difficult' },
  lingxing: { pinyin: 'Ling Xing', zh: '铃星', gloss: 'Bell Star', kind: 'difficult' },
  dikong: { pinyin: 'Di Kong', zh: '地空', gloss: 'Earth Void', kind: 'difficult' },
  dijie: { pinyin: 'Di Jie', zh: '地劫', gloss: 'Earth Robbery', kind: 'difficult' },
  hongluan: { pinyin: 'Hong Luan', zh: '红鸾', gloss: 'Red Phoenix', kind: 'other' },
  tianxi: { pinyin: 'Tian Xi', zh: '天喜', gloss: 'Heavenly Joy', kind: 'other' },
  tianxing: { pinyin: 'Tian Xing', zh: '天刑', gloss: 'Heavenly Punishment', kind: 'other' },
  tianyao: { pinyin: 'Tian Yao', zh: '天姚', gloss: 'Heavenly Charm', kind: 'other' },
};

export const TRANSFORMATIONS = ['Lu (Prosperity)', 'Quan (Power)', 'Ke (Fame)', 'Ji (Obstacle)'];

/** Four transformations by year stem: [lu, quan, ke, ji]. */
const SIHUA: string[][] = [
  ['lianzhen', 'pojun', 'wuqu', 'taiyang'], ['tianji', 'tianliang', 'ziwei', 'taiyin'],
  ['tiantong', 'tianji', 'wenchang', 'lianzhen'], ['taiyin', 'tiantong', 'tianji', 'jumen'],
  ['tanlang', 'taiyin', 'youbi', 'tianji'], ['wuqu', 'tanlang', 'tianliang', 'wenqu'],
  ['taiyang', 'wuqu', 'taiyin', 'tiantong'], ['jumen', 'taiyang', 'wenqu', 'wenchang'],
  ['tianliang', 'ziwei', 'zuofu', 'wuqu'], ['pojun', 'jumen', 'taiyin', 'tanlang'],
];

const BUREAU: Record<string, number> = { Water: 2, Wood: 3, Metal: 4, Earth: 5, Fire: 6 };
const m12 = (x: number) => ((x % 12) + 12) % 12;

/** Branch of the Zi Wei star from lunar day and bureau number. */
export function ziweiBranch(day: number, bureau: number): number {
  const q = Math.ceil(day / bureau);
  const x = q * bureau - day;
  return m12(2 + (q - 1) + (x % 2 === 0 ? x : -x));
}

export interface ZiweiOptions {
  /** As in Cheng Gu: leap month days 16+ count as the next month (default 'split-15'). */
  leapMonth?: 'split-15' | 'same-month';
}

/**
 * @param day civil date the birth counts on (moved to the next day after 23:00 if that rule applies)
 * @param hourBranch 0 (Zi) .. 11 (Hai)
 * @param gender decides the direction of the decades
 */
export function ziwei(eph: Eph, day: { y: number; m: number; d: number }, hourBranch: number, gender: 'male' | 'female', opt: ZiweiOptions = {}) {
  const L = lunarDate(eph, day.y, day.m, day.d);
  let month = L.month;
  if (L.leap && (opt.leapMonth ?? 'split-15') === 'split-15' && L.day >= 16) month = month % 12 + 1;
  const yg = yearPillar(L.year);
  const h = hourBranch;

  const life = m12(2 + (month - 1) - h);
  const body = m12(2 + (month - 1) + h);
  const stemOf = (branch: number) => ((yg.stem % 5) * 2 + 2 + m12(branch - 2)) % 10;
  const lifeNayin = nayin({ stem: stemOf(life), branch: life });
  const bureau = BUREAU[lifeNayin.element];

  const pos: Record<string, number> = {};
  const zw = ziweiBranch(L.day, bureau);
  Object.assign(pos, { ziwei: zw, tianji: m12(zw - 1), taiyang: m12(zw - 3), wuqu: m12(zw - 4), tiantong: m12(zw - 5), lianzhen: m12(zw - 8) });
  const tf = m12(4 - zw);
  Object.assign(pos, { tianfu: tf, taiyin: m12(tf + 1), tanlang: m12(tf + 2), jumen: m12(tf + 3), tianxiang: m12(tf + 4), tianliang: m12(tf + 5), qisha: m12(tf + 6), pojun: m12(tf + 10) });

  // Auxiliary stars.
  const KUI = [1, 0, 11, 11, 1, 0, 1, 6, 3, 3];
  const YUE = [7, 8, 9, 9, 7, 8, 7, 2, 5, 5];
  const LUCUN = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];
  const yb = yg.branch;
  const triad = [0, 3, 2, 1, 0, 3, 2, 1, 0, 3, 2, 1][yb]; // 0 Shen-Zi-Chen, 1 Hai-Mao-Wei, 2 Yin-Wu-Xu, 3 Si-You-Chou
  const HUO = [2, 9, 1, 3][triad], LING = [10, 10, 3, 10][triad];
  const aux: Record<string, number> = {
    zuofu: m12(4 + month - 1), youbi: m12(10 - (month - 1)),
    wenchang: m12(10 - h), wenqu: m12(4 + h),
    tiankui: KUI[yg.stem], tianyue: YUE[yg.stem],
    lucun: LUCUN[yg.stem], qingyang: m12(LUCUN[yg.stem] + 1), tuoluo: m12(LUCUN[yg.stem] - 1),
    tianma: [2, 5, 8, 11][triad],
    huoxing: m12(HUO + h), lingxing: m12(LING + h),
    dikong: m12(11 - h), dijie: m12(11 + h),
    hongluan: m12(3 - yb), tianxi: m12(3 - yb + 6),
    tianxing: m12(9 + month - 1), tianyao: m12(1 + month - 1),
  };

  const sihua: Record<string, string> = {};
  SIHUA[yg.stem].forEach((star, i) => { sihua[star] = TRANSFORMATIONS[i]; });

  // Decades: from the Life palace, forward for a yang year and a man or a yin year and a woman.
  const forward = STEMS[yg.stem].yin === (gender === 'female');
  const palaces = Array.from({ length: 12 }, (_, i) => {
    const br = m12(life - i);
    const k = forward ? m12(br - life) : m12(life - br);
    return {
      name: PALACES[i], branch: BRANCHES[br].key, stem: STEMS[stemOf(br)].key, isBody: br === body,
      mainStars: Object.keys(MAIN_STARS).filter((s) => pos[s] === br).map((s) => ({
        key: s, ...MAIN_STARS[s], brightness: BRIGHTNESS_FROM_YIN[s][m12(br - 2)], transformation: sihua[s] ?? null,
      })),
      auxStars: Object.keys(AUX_STARS).filter((s) => aux[s] === br).map((s) => ({ key: s, ...AUX_STARS[s], transformation: sihua[s] ?? null })),
      decade: { fromAge: bureau + 10 * k, toAge: bureau + 10 * k + 9 },
    };
  });

  return {
    lunar: { year: L.year, yearPillar: `${STEMS[yg.stem].key} ${BRANCHES[yg.branch].key}`, month: L.month, leap: L.leap, day: L.day, countedMonth: month },
    hourBranch: BRANCHES[h].key,
    lifePalace: BRANCHES[life].key, bodyPalace: BRANCHES[body].key,
    bodyPalaceName: palaces.find((p) => p.isBody)!.name,
    bureau: { element: lifeNayin.element, number: bureau, nayin: lifeNayin.name },
    decadeDirection: forward ? 'forward' : 'backward',
    palaces,
    yearCycle: cycleIndex(yg),
  };
}

/** Annual reading keys for Gregorian year y: the palace holding that year's branch, and its transformations. */
export function ziweiYear(chart: ReturnType<typeof ziwei>, y: number, birthLunarYear: number) {
  const g = yearPillar(y);
  const br = BRANCHES[g.branch].key;
  const nominalAge = y - birthLunarYear + 1;
  return {
    year: y, pillar: `${STEMS[g.stem].key} ${BRANCHES[g.branch].key}`,
    annualPalace: chart.palaces.find((p) => p.branch === br)!.name,
    decadePalace: chart.palaces.find((p) => nominalAge >= p.decade.fromAge && nominalAge <= p.decade.toAge)?.name ?? null,
    nominalAge,
    transformations: SIHUA[g.stem].map((star, i) => ({ star: (MAIN_STARS[star] ?? AUX_STARS[star]).pinyin, kind: TRANSFORMATIONS[i] })),
  };
}

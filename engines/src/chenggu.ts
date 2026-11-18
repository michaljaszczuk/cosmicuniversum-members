// Cheng Gu ("bone weight", attributed to Yuan Tiangang, Tang dynasty). Traditional tables:
// weights of the lunar birth year (by stem-branch), lunar month, lunar day and double hour,
// in qian (1 liang = 10 qian). Totals run from 2 liang 1 qian to 7 liang 2 qian.
// Rules used: the lunar year changes at Chinese New Year; the day and hour come from the same
// solar clock and Zi-hour rule as the BaZi chart, so both systems read one birth moment; a leap
// month counts as its own month for days 1-15 and as the next month from day 16 (option).

import type { Eph } from './astro.ts';
import { lunarDate, yearPillar, ganzhiName, cycleIndex, BRANCHES } from './calendar.ts';

// By sexagenary index 0 (Jia Zi) .. 59 (Gui Hai).
const YEAR = [
  12, 9, 6, 7, 12, 5, 9, 8, 7, 8, 15, 9, 16, 8, 8, 19, 12, 6, 8, 7,
  5, 15, 6, 16, 15, 7, 9, 12, 10, 7, 15, 6, 5, 14, 14, 9, 7, 7, 9, 12,
  8, 7, 13, 5, 14, 5, 9, 17, 5, 7, 12, 8, 8, 6, 19, 6, 8, 16, 10, 6,
];
const MONTH = [6, 7, 18, 9, 5, 16, 9, 15, 18, 8, 9, 5];
const DAY = [
  5, 10, 8, 15, 16, 15, 8, 16, 8, 16, 9, 17, 8, 17, 10,
  8, 9, 18, 5, 15, 10, 9, 8, 9, 15, 18, 7, 8, 16, 6,
];
const HOUR = [16, 6, 7, 10, 9, 16, 10, 8, 8, 9, 6, 6];

export interface ChengguOptions {
  /** 'split-15' (default): leap month days 1-15 = that month, 16+ = next month. 'same-month': always that month. */
  leapMonth?: 'split-15' | 'same-month';
}

/**
 * @param day civil date the birth counts on (already moved to the next day after 23:00 if that rule applies)
 * @param hourBranch 0 (Zi) .. 11 (Hai), or null when the birth time is unknown
 */
export function chenggu(eph: Eph, day: { y: number; m: number; d: number }, hourBranch: number | null, opt: ChengguOptions = {}) {
  const L = lunarDate(eph, day.y, day.m, day.d);
  const yearGz = yearPillar(L.year);
  let month = L.month;
  if (L.leap && (opt.leapMonth ?? 'split-15') === 'split-15' && L.day >= 16) month = month % 12 + 1;
  const parts = {
    year: YEAR[cycleIndex(yearGz)],
    month: MONTH[month - 1],
    day: DAY[L.day - 1],
    hour: hourBranch === null ? null : HOUR[hourBranch],
  };
  const lunar = { year: L.year, yearPillar: ganzhiName(yearGz), month: L.month, leap: L.leap, day: L.day, countedMonth: month };
  if (parts.hour === null) {
    // Without the hour the total is open: give the range over the 12 double hours.
    const base = parts.year + parts.month + parts.day;
    return { lunar, parts, total: null, range: { min: base + Math.min(...HOUR), max: base + Math.max(...HOUR) }, warnings: ['noBirthTime'] };
  }
  const total = parts.year + parts.month + parts.day + parts.hour;
  return {
    lunar, parts, hourBranch: BRANCHES[hourBranch!].key,
    total: { qian: total, liang: Math.floor(total / 10), restQian: total % 10, text: `${Math.floor(total / 10)} liang ${total % 10} qian` },
    range: null, warnings: [],
  };
}

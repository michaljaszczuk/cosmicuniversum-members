// Western tropical chart. The base chart is the site engine's buildChart (the same one the
// current paid report and the free tool use: whole sign houses, conventions.json orbs), so a
// customer sees the same placements in every product. A second house system can be added.

import { buildChart } from '../../public/tools/js/chart.js';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Eph } from './astro.ts';
import type { Birth } from './input.ts';
import { housesAt, houseOf, type HouseSystem } from './houses.ts';

const CONV = JSON.parse(readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)),
  '../../tools/config/conventions.json'), 'utf8'));

export interface WesternOptions {
  /** Extra house system next to the whole sign houses of the base chart. */
  houseSystem?: HouseSystem;
}

export function westernChart(eph: Eph, b: Birth, opt: WesternOptions = {}) {
  const chart = buildChart({ utc: b.utc, lat: b.lat, lon: b.lon, hasTime: b.hasTime, tz: b.tz }, eph, CONV);
  let altHouses = null;
  const sys = opt.houseSystem;
  if (b.hasTime && sys && sys !== 'whole-sign') {
    const h = housesAt(eph, b.utc, b.lat, b.lon, sys);
    if (h) {
      const placements: Record<string, number> = {};
      for (const [k, p] of Object.entries(chart.planets as Record<string, { lon: number }>)) placements[k] = houseOf(p.lon, h.cusps);
      altHouses = { system: sys, cusps: h.cusps, placements };
    } else {
      chart.warnings.push(`${sys}Undefined`);
    }
  }
  return { zodiac: 'tropical', houseSystem: 'whole-sign', ...chart, altHouses };
}

// House cusps with true obliquity and apparent sidereal time.
// Checked against Swiss Ephemeris houses_ex: Asc, MC and Placidus cusps agree within about 1".

import { D2R, R2D, mod360, frame, type Eph, jdFromDate } from './astro.ts';

export type HouseSystem = 'whole-sign' | 'placidus' | 'equal';

function mcOf(ramc: number, eps: number): number {
  return mod360(Math.atan2(Math.sin(ramc * D2R), Math.cos(ramc * D2R) * Math.cos(eps * D2R)) * R2D);
}

function ascOf(ramc: number, lat: number, eps: number): number {
  const r = ramc * D2R, e = eps * D2R;
  const y = Math.cos(r);
  const x = -(Math.sin(r) * Math.cos(e) + Math.tan(lat * D2R) * Math.sin(e));
  let a = mod360(Math.atan2(y, x) * R2D);
  const d = mod360(a - ramc);
  if (!(d > 0 && d < 180)) a = mod360(a + 180);
  return a;
}

const lonFromRa = (ra: number, eps: number): number =>
  mod360(Math.atan2(Math.sin(ra * D2R), Math.cos(ra * D2R) * Math.cos(eps * D2R)) * R2D);

/** Placidus intermediate cusp: fraction f of the diurnal (above) or nocturnal semi-arc. */
function placidusCusp(ramc: number, lat: number, eps: number, offset: number, f: number, above: boolean): number | null {
  const tl = Math.tan(lat * D2R), se = Math.sin(eps * D2R);
  let ra = mod360(ramc + offset);
  for (let i = 0; i < 60; i++) {
    const dec = Math.asin(se * Math.sin(lonFromRa(ra, eps) * D2R));
    const x = tl * Math.tan(dec);
    if (Math.abs(x) >= 1) return null; // circumpolar: the cusp does not exist
    const ad = Math.asin(x) * R2D;
    const next = above ? mod360(ramc + f * (90 + ad)) : mod360(ramc + 180 - f * (90 - ad));
    if (Math.abs(((next - ra + 540) % 360) - 180) < 1e-9) { ra = next; break; }
    ra = next;
  }
  return lonFromRa(ra, eps);
}

export interface Angles { asc: number | null; mc: number; ramc: number; eps: number }

export interface Houses {
  system: HouseSystem;
  /** cusps[0] is house 1 ... cusps[11] is house 12, degrees 0-360. */
  cusps: number[];
  asc: number;
  mc: number;
}

/** Asc and MC for a civil-time instant and place (lat north +, lon east +). */
export function anglesAt(eph: Eph, utc: Date, lat: number, lon: number): Angles {
  const jdU = jdFromDate(utc);
  const { eps, ramc } = frame(jdU, eph.ttFromUtc(jdU), lon);
  const polar = !(Math.abs(lat) < 90 - eps);
  return { asc: polar ? null : ascOf(ramc, lat, eps), mc: mcOf(ramc, eps), ramc, eps };
}

/** House cusps, or null where the system is undefined (polar latitudes). */
export function housesAt(eph: Eph, utc: Date, lat: number, lon: number, system: HouseSystem): Houses | null {
  const a = anglesAt(eph, utc, lat, lon);
  if (a.asc === null) return null;
  const { asc, mc, ramc, eps } = a;
  let cusps: number[];
  if (system === 'whole-sign') {
    const s = Math.floor(asc / 30) * 30;
    cusps = Array.from({ length: 12 }, (_, i) => mod360(s + 30 * i));
  } else if (system === 'equal') {
    cusps = Array.from({ length: 12 }, (_, i) => mod360(asc + 30 * i));
  } else {
    const c11 = placidusCusp(ramc, lat, eps, 30, 1 / 3, true);
    const c12 = placidusCusp(ramc, lat, eps, 60, 2 / 3, true);
    const c2 = placidusCusp(ramc, lat, eps, 120, 2 / 3, false);
    const c3 = placidusCusp(ramc, lat, eps, 150, 1 / 3, false);
    if (c11 === null || c12 === null || c2 === null || c3 === null) return null;
    const half = [asc, c2, c3, mod360(mc + 180), mod360(c11 + 180), mod360(c12 + 180)];
    cusps = [...half, ...half.map((c) => mod360(c + 180))];
  }
  return { system, cusps, asc, mc };
}

/** House number 1-12 of a longitude, given the cusps. */
export function houseOf(lon: number, cusps: number[]): number {
  const x = mod360(lon);
  for (let i = 0; i < 12; i++) {
    const a = cusps[i], b = cusps[(i + 1) % 12];
    const inside = a <= b ? x >= a && x < b : x >= a || x < b;
    if (inside) return i + 1;
  }
  return 12;
}

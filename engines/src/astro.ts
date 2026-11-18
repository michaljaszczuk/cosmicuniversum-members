// Shared astronomy for all engines. Positions come from the site ephemeris
// (public/tools/js/ephemeris.js: Chebyshev tables built from NASA JPL DE440s, public domain).
// No Swiss Ephemeris anywhere in this package.
//
// Time scales: "utc" means a JS Date (civil time). jdTT is Terrestrial Time, jdUT is UT1
// treated as UTC (the difference is under 0.9 s, far below what a birth time can resolve).

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEphemeris, meanNode, meanLilith } from '../../public/tools/js/ephemeris.js';

export { meanNode, meanLilith };

export interface Eph {
  range: [number, number];
  lon(body: string, jdTT: number): number;
  longitude(body: string, jdTT: number): { lon: number; speed: number };
  ttFromUtc(jdUtc: number): number;
  ut1FromUtc(jdUtc: number): number;
  deltaT(jdTT: number): number;
}

export const D2R = Math.PI / 180;
export const R2D = 180 / Math.PI;
export const mod360 = (x: number): number => {
  const r = x % 360;
  return r < 0 ? r + 360 : r + 0;
};
export const wrap180 = (x: number): number => mod360(x + 180) - 180;

const DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/tools/data');

let cached: Promise<Eph> | null = null;

/** Load the DE440s tables from disk once per process. */
export function loadEph(dataDir: string = DATA_DIR): Promise<Eph> {
  if (cached && dataDir === DATA_DIR) return cached;
  // Disk reader in place of fetch (the loader only uses ok, status, json and arrayBuffer).
  const diskFetch = async (url: unknown) => {
    const name = decodeURIComponent(String(url).split('/').pop() ?? '');
    if (!/^[\w.-]+$/.test(name)) throw new Error(`bad ephemeris file name: ${name}`);
    const buf = await readFile(path.join(dataDir, name));
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
      json: async () => JSON.parse(buf.toString('utf8')),
    };
  };
  const p = loadEphemeris({ baseUrl: 'disk:/data/', fetch: diskFetch as unknown as typeof fetch }) as Promise<Eph>;
  if (dataDir === DATA_DIR) cached = p;
  return p;
}

export const jdFromDate = (d: Date): number => d.getTime() / 86400000 + 2440587.5;
export const dateFromJd = (jd: number): Date => new Date(Math.round((jd - 2440587.5) * 86400000));

/** Civil-time Julian date for a TT Julian date (inverse of eph.ttFromUtc). */
export function utcFromTT(eph: Eph, jdTT: number): number {
  let u = jdTT - 69 / 86400;
  for (let i = 0; i < 4; i++) u += jdTT - eph.ttFromUtc(u);
  return u;
}

/** Nutation in longitude and obliquity, degrees (Meeus ch. 22, about 0.5" accuracy). */
export function nutation(jdTT: number): { dpsi: number; deps: number } {
  const T = (jdTT - 2451545) / 36525;
  const L = (280.4665 + 36000.7698 * T) * D2R;
  const Lp = (218.3165 + 481267.8813 * T) * D2R;
  const O = (125.04452 - 1934.136261 * T) * D2R;
  return {
    dpsi: (-17.2 * Math.sin(O) - 1.32 * Math.sin(2 * L) - 0.23 * Math.sin(2 * Lp) + 0.21 * Math.sin(2 * O)) / 3600,
    deps: (9.2 * Math.cos(O) + 0.57 * Math.cos(2 * L) + 0.1 * Math.cos(2 * Lp) - 0.09 * Math.cos(2 * O)) / 3600,
  };
}

/** Mean obliquity of the ecliptic, degrees (Meeus 22.2). */
export function meanObliquity(jdTT: number): number {
  const t = (jdTT - 2451545) / 36525;
  return 23 + 26 / 60 + (21.448 - 46.815 * t - 0.00059 * t * t + 0.001813 * t * t * t) / 3600;
}

/** Greenwich mean sidereal time, degrees (Meeus 12.4). */
export function gmst(jdUT: number): number {
  const d = jdUT - 2451545;
  const t = d / 36525;
  return mod360(280.46061837 + 360.98564736629 * d + 0.000387933 * t * t - (t * t * t) / 38710000);
}

/** True obliquity and local apparent sidereal time (RAMC), both in degrees. */
export function frame(jdUT: number, jdTT: number, geoLon: number): { eps: number; ramc: number; dpsi: number } {
  const n = nutation(jdTT);
  const eps = meanObliquity(jdTT) + n.deps;
  const ramc = mod360(gmst(jdUT) + n.dpsi * Math.cos(eps * D2R) + geoLon);
  return { eps, ramc, dpsi: n.dpsi };
}

/**
 * First TT Julian date at or after jdStartTT when `f` (a longitude-like angle in degrees that
 * grows at about `rate` deg/day) equals `target`. Newton steps on the wrapped difference.
 */
function solveAngle(f: (jd: number) => number, target: number, jdStartTT: number, rate: number, eph: Eph): number {
  // Coarse step forward to the first passage after jdStartTT.
  const ahead = mod360(target - f(jdStartTT));
  let jd = jdStartTT + ahead / rate;
  for (let i = 0; i < 30; i++) {
    const diff = wrap180(target - f(jd));
    jd += diff / rate;
    if (Math.abs(diff) < 1e-6) break;
  }
  if (jd < eph.range[0] || jd > eph.range[1]) throw new RangeError('date outside ephemeris range');
  return jd;
}

/** TT Julian date when the Sun's apparent longitude next reaches `lon` (deg) after jdStartTT. */
export function sunCrossing(eph: Eph, lon: number, jdStartTT: number): number {
  return solveAngle((jd) => eph.lon('Sun', jd), lon, jdStartTT, 0.98561, eph);
}

/** TT Julian date of the next new moon (Moon - Sun = 0) after jdStartTT. */
export function nextNewMoon(eph: Eph, jdStartTT: number): number {
  return solveAngle((jd) => eph.lon('Moon', jd) - eph.lon('Sun', jd), 0, jdStartTT, 12.19075, eph);
}

/** Equation of time in minutes (apparent minus mean solar time), from the ephemeris Sun. */
export function equationOfTime(eph: Eph, jdUT: number): number {
  const jdTT = eph.ttFromUtc(jdUT);
  const { dpsi, deps } = nutation(jdTT);
  const eps = (meanObliquity(jdTT) + deps) * D2R;
  const lam = eph.lon('Sun', jdTT) * D2R;
  const ra = mod360(Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)) * R2D);
  // Mean Sun longitude (Meeus 28.2), corrected for aberration-free apparent RA comparison.
  const t = (jdTT - 2451545) / 365250;
  const L0 = mod360(280.4664567 + 360007.6982779 * t + 0.03032028 * t * t + (t * t * t) / 49931);
  const e = wrap180(L0 - 0.0057183 - ra + dpsi * Math.cos(eps));
  return e * 4;
}

// One input package for every system, validated once. Nothing downstream re-parses raw text.

import { localToUtc } from '../../public/tools/js/time.js';

export interface BirthInput {
  name: string;
  /** Needed by BaZi luck pillars and Zi Wei decades. */
  gender?: 'male' | 'female';
  /** Local civil date on the birth certificate, YYYY-MM-DD (Gregorian). */
  date: string;
  /** Local clock time HH:MM, or null when unknown. */
  time: string | null;
  place?: string;
  lat: number;
  lon: number;
  /** IANA time zone, e.g. "Europe/Warsaw". */
  tz: string;
  /** 0 or 1: earlier or later instant when the clock time happened twice (clock change night). */
  fold?: 0 | 1;
}

export interface Birth extends BirthInput {
  y: number; m: number; d: number;
  h: number | null; mi: number | null;
  /** The birth instant (noon local time when the time is unknown). */
  utc: Date;
  hasTime: boolean;
}

export class InputError extends Error {}

const MIN_YEAR = 1851; // ephemeris tables cover 1850-2150; keep a year of margin each side
const MAX_YEAR = 2149;

export function normalize(inp: BirthInput): Birth {
  if (!inp || typeof inp !== 'object') throw new InputError('input must be an object');
  const name = typeof inp.name === 'string' ? inp.name.trim() : '';
  if (!name || name.length > 200) throw new InputError('name is required (max 200 characters)');
  if (inp.gender !== undefined && inp.gender !== 'male' && inp.gender !== 'female') {
    throw new InputError('gender must be "male" or "female"');
  }
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(inp.date));
  if (!dm) throw new InputError('date must be YYYY-MM-DD');
  const [y, m, d] = [+dm[1], +dm[2], +dm[3]];
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) throw new InputError('date does not exist');
  if (y < MIN_YEAR || y > MAX_YEAR) throw new InputError(`year must be ${MIN_YEAR}-${MAX_YEAR}`);
  let h: number | null = null, mi: number | null = null;
  if (inp.time !== null && inp.time !== undefined && inp.time !== '') {
    const tm = /^(\d{2}):(\d{2})$/.exec(String(inp.time));
    if (!tm || +tm[1] > 23 || +tm[2] > 59) throw new InputError('time must be HH:MM (24 hour) or null');
    [h, mi] = [+tm[1], +tm[2]];
  }
  if (!Number.isFinite(inp.lat) || Math.abs(inp.lat) > 90) throw new InputError('lat must be -90..90');
  if (!Number.isFinite(inp.lon) || Math.abs(inp.lon) > 180) throw new InputError('lon must be -180..180');
  try {
    new Intl.DateTimeFormat('en', { timeZone: inp.tz });
  } catch {
    throw new InputError(`unknown time zone: ${inp.tz}`);
  }
  const hasTime = h !== null;
  let r = localToUtc({ y, m, d, h: h ?? 12, mi: mi ?? 0 }, inp.tz);
  if (r.status === 'ambiguous' && (inp.fold === 0 || inp.fold === 1)) r = { status: 'ok', utc: r.options![inp.fold] };
  if (r.status === 'ambiguous') throw new InputError('this clock time happened twice (clock change); set fold 0 or 1');
  if (r.status === 'missing') throw new InputError('this clock time did not exist (clock change); check the time');
  return { ...inp, name, y, m, d, h, mi, utc: r.utc!, hasTime };
}

/** Minutes east of UTC in effect at the birth instant (for display and solar time). */
export function zoneOffsetMinutes(b: Birth): number {
  const local = Date.UTC(b.y, b.m - 1, b.d, b.h ?? 12, b.mi ?? 0);
  return Math.round((local - b.utc.getTime()) / 60000);
}

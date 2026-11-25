// Report order form: pure checks and texts (no DOM). The server checks everything again
// (functions/_shared/order-check.js). All customer texts wait for owner approval.
import { checkDate } from '../../tools/js/input.js';
import { fitsWindow, clockText } from '../../tools/js/timewindow.js';
import { NAME_OK, NAME_TEXT } from './name-rule.js';

export { NAME_TEXT };

export const NO_TIME_TEXT = 'This report needs a birth time, at least roughly. Without one, your Rising sign and houses are unknown.';
// Same limit as the server (functions/_shared/order-check.js, conventions.json maxLatitude).
const MAX_LAT = 66;
const FAR_TEXT = "We can't make this report for places this far north or south yet.";

/** Why this town cannot be used, or null. Checked as soon as the town is picked. */
export function placeProblem(place) {
  return place && Math.abs(place.lat) > MAX_LAT ? FAR_TEXT : null;
}
const NL = String.fromCharCode(10); // the text box shows line breaks (white-space: pre-line in report.css)
const BR = NL + NL;
const PART = { Rising: 'Rising sign', Moon: 'Moon sign', Midheaven: 'Midheaven sign' };

/** @returns {{field: string, error: string}[]} in form order; empty when the form is complete */
export function checkFields(f) {
  const out = [];
  const add = (field, error) => out.push({ field, error });
  const name = String(f.name || '').trim();
  if (!name) add('name', 'Enter the name to print on your report.');
  else if (!NAME_OK.test(name)) add('name', NAME_TEXT);
  const birthName = String(f.birthName || '').trim();
  if (!birthName) add('birthName', 'Enter your full name at birth, as on your birth certificate.');
  else if (!NAME_OK.test(birthName)) add('birthName', NAME_TEXT);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(f.email || '').trim())) add('email', 'Enter a working email address. Your report goes there.');
  const d = checkDate(f.date);
  if (!d.ok) add('date', d.error);
  if (f.noTime || !/^\d\d:\d\d$/.test(String(f.time || ''))) {
    if (f.noTime) return [{ field: 'time', error: NO_TIME_TEXT }];
    add('time', 'Enter your birth time as hours and minutes.');
  }
  if (!f.place) add('place', 'Pick your birth town from the list.');
  else if (placeProblem(f.place)) add('place', placeProblem(f.place));
  if (!['record', 'parent', 'guess'].includes(f.timeSource)) add('timeSource', 'Tell us where your birth time comes from.');
  if (![0, 15, 30, 60].includes(f.sure)) add('sure', 'Tell us how sure you are of your birth time.');
  if (f.needsRisk && !f.riskAccepted) add('riskAccepted', 'Please check your birth time, or tick the box to order anyway.');
  if (!f.consentPrivacy) add('consentPrivacy', 'Please tick the privacy box. We need it to make your report.');
  if (!f.consentWaiver) add('consentWaiver', 'Please tick the box about getting your report now.');
  return out;
}

/**
 * Text under the time fields. w = timeWindow(...) or null.
 * @returns {{safe: boolean, blocked: boolean, text: string, risk?: string}} risk = the label of the tick box
 */
export function timeMessage(w, utc, sure, tz, date) {
  if (!w) return { safe: false, blocked: true, text: FAR_TEXT };
  const clock = (d) => clockText(d, tz, date);
  if (fitsWindow(w, utc, sure)) {
    return { safe: true, blocked: false, text: `Your Rising sign stays ${w.rising} from ${clock(w.from)} to ${clock(w.to)}. Your time is safe.` };
  }
  const early = utc.getTime() - sure * 60000 < w.from.getTime();
  const cause = early ? w.fromCause : w.toCause;
  const sign = { Rising: w.rising, Moon: w.moon, Midheaven: w.mc }[cause] ?? w.rising;
  const at = clock(early ? w.from : w.to);
  const part = PART[cause] ?? 'Rising sign';
  const houses = part === 'Rising sign' ? ' Your houses change too, and the report is built on them.' : '';
  return {
    safe: false, blocked: false,
    text: `Your birth time is close to a change. Your ${part} is ${sign} only ${early ? 'from' : 'until'} ${at}. `
      + `You said your time may be up to ${sure} minutes off.${BR}`
      + `If your real birth time is on the other side of ${at}, your ${part} is a different sign.${houses}${BR}`
      + `What can you do?${NL}`
      + `1. Check your birth time on your birth certificate, or ask a parent. Then change the time above. You do not need to tick the box.${NL}`
      + '2. Or order with this time. We make your report with the time you gave us.',
    risk: `I want to order with this time. I understand that my ${part} in my report may not fit me if my real birth time is different.`,
  };
}

/** The JSON body for POST /api/report/waitlist. list: 'notime' or 'polar' (town past 66 degrees). */
export function waitlistBody(email, list, place, turnstile) {
  const town = list === 'polar' && place ? [place.name, place.admin1, place.country].filter(Boolean).join(', ') : null;
  return { email: String(email).trim(), consent: true, list, ...(town ? { town } : {}), turnstile };
}

/** The JSON body for POST /api/report/order. */
export function buildPayload(f, turnstile) {
  return {
    name: String(f.name).trim(), birthName: String(f.birthName).trim(), email: String(f.email).trim(), date: f.date, time: f.time, fold: f.fold ?? null,
    place: { name: f.place.name, country: f.place.country, lat: f.place.lat, lon: f.place.lon },
    timeSource: f.timeSource, sure: f.sure, riskAccepted: !!f.riskAccepted,
    consentPrivacy: f.consentPrivacy === true, consentWaiver: f.consentWaiver === true, turnstile,
    gender: f.gender === 'male' || f.gender === 'female' ? f.gender : null,
    ...(f.claim ? { claim: f.claim } : {}),
  };
}

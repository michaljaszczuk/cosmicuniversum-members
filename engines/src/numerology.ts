// Pythagorean numerology. Master numbers 11, 22 and 33 are kept.
// Life path uses the same "reduce the parts" method as the current report (tools/report/birthsigns.mjs):
// reduce month, day and year separately, add, reduce again.
// Names: Latin letters only. Accents are removed (e.g. é -> E, ł -> L). Letters of other scripts
// are not given made-up values: the name number is then left out with a warning.

const MASTER = new Set([11, 22, 33]);

export function reduce(n: number): number {
  while (n > 9 && !MASTER.has(n)) n = String(n).split('').reduce((a, c) => a + Number(c), 0);
  return n;
}

const digitSum = (n: number): number => String(n).split('').reduce((a, c) => a + Number(c), 0);
const value = (ch: string): number => ((ch.charCodeAt(0) - 65) % 9) + 1; // A=1 .. I=9, J=1 ..
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
const SPECIAL: Record<string, string> = { Ł: 'L', Ø: 'O', Æ: 'AE', Œ: 'OE', ß: 'SS', Đ: 'D', Þ: 'TH', Ð: 'D', ı: 'I' };

/** Uppercase A-Z letters of a name, or null if it holds letters of another script. */
export function latinLetters(name: string): string[] | null {
  const out: string[] = [];
  for (const raw of name) {
    const ch = SPECIAL[raw] ?? SPECIAL[raw.toUpperCase()] ?? raw;
    const base = ch.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
    for (const c of base) {
      if (c >= 'A' && c <= 'Z') out.push(c);
      else if (/\p{L}/u.test(c)) return null;
    }
  }
  return out;
}

/** Y counts as a vowel when it has no vowel next to it in the word (as in "Lynn"), else as a consonant. */
function isVowel(word: string[], i: number): boolean {
  const c = word[i];
  if (VOWELS.has(c)) return true;
  if (c !== 'Y') return false;
  return !VOWELS.has(word[i - 1] ?? '') && !VOWELS.has(word[i + 1] ?? '');
}

// Personal years run as a 9-year cycle, so they are always reduced to 1-9 (no master numbers),
// as in Decoz (worldnumerology.com) and Affinity Numerology.
const toDigit = (n: number): number => { while (n > 9) n = digitSum(n); return n; };
export function personalYear(m: number, d: number, year: number): number {
  return toDigit(m + d + digitSum(year));
}

export function numerology(fullName: string, y: number, m: number, d: number, years: number[] = []) {
  const parts = { month: reduce(m), day: reduce(d), year: reduce(y) };
  const lifePath = reduce(parts.month + parts.day + parts.year);
  const warnings: string[] = [];
  let names = null;
  const words = fullName.split(/[\s-]+/).map(latinLetters);
  if (words.some((w) => w === null)) {
    warnings.push('nameNotLatin');
  } else {
    const ws = (words as string[][]).filter((w) => w.length);
    let all = 0, vow = 0, con = 0;
    for (const w of ws) w.forEach((c, i) => { const v = value(c); all += v; if (isVowel(w, i)) vow += v; else con += v; });
    if (ws.length) {
      const expression = reduce(all);
      names = {
        letters: ws.map((w) => w.join('')).join(' '),
        expression, soulUrge: reduce(vow), personality: reduce(con),
        maturity: reduce(reduce(lifePath) + reduce(expression)),
      };
    } else warnings.push('nameHasNoLetters');
  }
  return {
    lifePath: { number: lifePath, steps: parts, sum: parts.month + parts.day + parts.year, method: 'reduce-parts' },
    // The birth day is read as it is, 1-31 (Decoz, Affinity Numerology); the reduced value is kept for reference.
    birthday: { day: d, reduced: reduce(d) },
    names,
    personalYears: years.map((yr) => ({ year: yr, number: personalYear(m, d, yr) })),
    warnings,
  };
}

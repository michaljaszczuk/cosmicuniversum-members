// Usage: node engines/src/cli.ts <input.json> [out.json]
// input.json: { "name", "gender"?, "date": "YYYY-MM-DD", "time": "HH:MM" | null, "place"?, "lat", "lon", "tz",
//               "fold"?, "options"?: ReadingOptions }
import { readFile, writeFile } from 'node:fs/promises';
import { buildReading } from './reading.ts';
import { InputError } from './input.ts';

const [inFile, outFile] = process.argv.slice(2);
if (!inFile) {
  console.error('usage: node engines/src/cli.ts <input.json> [out.json]');
  process.exit(2);
}
try {
  const raw = JSON.parse(await readFile(inFile, 'utf8'));
  const { options, ...input } = raw;
  const out = JSON.stringify(await buildReading(input, options ?? {}), null, 2);
  if (outFile) await writeFile(outFile, out + '\n');
  else process.stdout.write(out + '\n');
} catch (e) {
  console.error(e instanceof InputError ? `input error: ${e.message}` : e);
  process.exit(e instanceof InputError ? 3 : 1);
}

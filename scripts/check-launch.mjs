// Lists content that nobody has confirmed yet. The site must not go live while there is any.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = 'src/content';
let found = 0;
for (const name of readdirSync(root, { recursive: true })) {
  if (!/\.(md|ya?ml)$/.test(name)) continue;
  const path = join(root, name);
  readFileSync(path, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (!line.includes('PLATZHALTER')) return;
      found++;
      console.log(`${path}:${i + 1}: ${line.trim()}`);
    });
}
if (found) {
  console.error(`\n${found} Stellen sind noch nicht bestätigt.`);
  process.exit(1);
}
console.log('Keine Platzhalter mehr vorhanden.');

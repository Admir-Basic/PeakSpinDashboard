// Prije `next build`: nova oznaka verzije u public/version.json. Otvorena stranica je poredi sa svojom
// (NEXT_PUBLIC_BUILD_ID iz next.config.ts) i zna da je stigla nova verzija (src/lib/update-watch.ts).
import { writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const id = `${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`;
writeFileSync(new URL('../public/version.json', import.meta.url), JSON.stringify({ id, builtAt: new Date().toISOString() }) + '\n');
console.log(`version.json: ${id}`);

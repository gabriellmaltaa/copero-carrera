// Runner das suítes de ranking (extração, goleiro sintético, modo offline e modo online simulado).
// Uso: npm run verify:ranking
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const parts = [
  'verify-ranking-extract.mjs',
  'verify-ranking-gk.mjs',
  'verify-ranking-offline.mjs',
  'verify-ranking-online.mjs'
];
let fail = 0;
for (const p of parts) {
  console.log('\n== ' + p + ' ==');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', p)], { stdio: 'inherit' });
  if (r.status !== 0) fail++;
}
process.exitCode = fail ? 1 : 0;

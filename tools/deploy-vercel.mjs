// Deploya o site (directório site/) para o Vercel (free tier).
// Uso: VERCEL_TOKEN=... node tools/deploy-vercel.mjs
// (ou: node tools/deploy-vercel.mjs <vercel-token>)
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const token = process.env.VERCEL_TOKEN || process.argv[2] || '';
if (!token) {
  console.error('Defina VERCEL_TOKEN (token do Vercel).');
  process.exit(2);
}

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const child = spawn(npx, ['--yes', 'vercel@latest', 'deploy', '--prod', '--yes', '--token', token], {
  cwd: ROOT,
  shell: process.platform === 'win32',
  stdio: ['ignore', 'pipe', 'pipe'],
});
let out = '';
let errOut = '';
child.stdout.on('data', (d) => { out += d; });
child.stderr.on('data', (d) => { errOut += d; });
child.on('error', (e) => { console.error('ERRO ao iniciar npx:', e.message); process.exit(1); });
child.on('close', async (code) => {
  const text = out + errOut;
  const m = /https:\/\/[a-z0-9-]+\.vercel\.app/.exec(text);
  if (!m) {
    console.error('NÃO foi possível extrair a URL do deployment.\n' + text.slice(-2000));
    process.exit(1);
  }
  const url = m[0].replace(/\/$/, '');
  console.log('Deploy: ' + url);
  // Smoke test: a rota do jogo deve servir o index.html (rewrite SPA).
  try {
    const res = await fetch(url + '/juegos/simulador-carrera');
    const body = await res.text();
    const ok = res.ok && /ranking\/ranking\.js/.test(body) && /ranking\/ranking\.css/.test(body);
    console.log((ok ? 'PASS' : 'FAIL') + ' smoke do deployment: HTTP ' + res.status + (ok ? ' (HTML com ranking)' : ' — HTML inesperado'));
    if (!ok) process.exit(1);
  } catch (e) {
    console.error('FAIL smoke: ' + (e && e.message));
    process.exit(1);
  }
  process.exit(0);
});

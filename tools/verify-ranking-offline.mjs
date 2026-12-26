import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import path from 'node:path';

const ROOT = 'C:/Users/Malta/copero-carrera';
const PORT = 5199;
const BASE = `http://127.0.0.1:${PORT}`;
const exe = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const server = spawn(process.execPath, [path.join(ROOT, 'server.mjs'), String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const stop = () => { try { server.kill(); } catch {} };
process.on('exit', stop);

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(BASE + '/juegos/simulador-carrera'); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('servidor não respondeu');
}

let pass = 0;
let fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (detail ? '  — ' + detail : '')); }
}

await waitForServer();
const browser = await chromium.launch({ executablePath: exe, headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR' });
await context.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname === '127.0.0.1' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
  return route.abort();
});
const page = await context.newPage();
const supabaseReqs = [];
page.on('request', (r) => { if (r.url().includes('/ranking/supabase.js')) supabaseReqs.push(r.url()); });
page.on('pageerror', (e) => console.log('PAGEERROR: ' + String(e)));
await page.goto(BASE + '/juegos/simulador-carrera', { waitUntil: 'load', timeout: 30000 });
await page.waitForSelector('.cr-fab', { timeout: 10000 });
check('botão flutuante do ranking existe', true);
const fabText = await page.evaluate(() => document.querySelector('.cr-fab') ? document.querySelector('.cr-fab').textContent : '');
check('FAB com texto Ranking', /Ranking/.test(fabText), fabText);
check('nenhuma requisição a /ranking/supabase.js (offline)', supabaseReqs.length === 0, supabaseReqs.join(','));
await page.click('.cr-fab');
await page.waitForSelector('.cr-overlay:not([hidden])', { timeout: 5000 });
const overlayText = await page.evaluate(() => {
  const o = document.querySelector('.cr-overlay');
  return o ? o.innerText : '';
});
check('modal aberto no modo desativado', /não ativado/.test(overlayText), overlayText.slice(0, 120));
check('nenhuma requisição a supabase.js mesmo abrindo o modal', supabaseReqs.length === 0, supabaseReqs.join(','));
await browser.close();
server.kill();
console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exitCode = fail ? 1 : 0;

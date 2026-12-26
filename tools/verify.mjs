// Verificação ponta a ponta da cópia local (offline).
// Uso: npm run verify            (requer Chrome instalado; use CHROME_PATH para sobrescrever)
// Sobe o próprio servidor em uma porta livre, bloqueia qualquer acesso externo e joga uma
// carreira inteira automaticamente: início -> identidade -> conquistas -> ofertas -> decisões
// -> aposentadoria -> resumo -> jogar novamente.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const PORT = 5188;
const BASE = `http://127.0.0.1:${PORT}`;
const CHROME = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((p) => fs.existsSync(p));

if (!CHROME) {
  console.error('Chrome/Edge não encontrado. Defina CHROME_PATH.');
  process.exit(2);
}

const server = spawn(process.execPath, [path.join(ROOT, 'server.mjs'), String(PORT)], { cwd: ROOT, stdio: 'ignore' });
const stop = () => { try { server.kill(); } catch {} };
process.on('exit', stop);

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(BASE + '/juegos/simulador-carrera'); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('servidor local não respondeu');
}

const results = { steps: [], checks: [], brokenImages: new Set(), badLocal: new Set(), pageErrors: [], externalBlocked: new Set() };
const check = (name, ok, detail = '') => { results.checks.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); return ok; };

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'pt-BR' });
  await context.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === '127.0.0.1' || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue();
    results.externalBlocked.add(u.origin);
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => results.pageErrors.push(String(e).slice(0, 300)));
  page.on('response', (r) => {
    if (!r.url().startsWith(BASE)) return;
    const p = r.url().slice(BASE.length);
    if (r.status() >= 400 && !p.startsWith('/api/')) results.badLocal.add(`${r.status()} ${p}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/401|ERR_FAILED/.test(m.text())) results.pageErrors.push('console: ' + m.text().slice(0, 200));
  });

  const shot = async (name) => { await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  const brokenVisible = () => page.evaluate(() => [...document.images].filter((i) => i.complete && i.offsetParent && i.naturalWidth === 0).map((i) => i.getAttribute('src')));
  const collectBroken = async (where) => { for (const src of await brokenVisible()) results.brokenImages.add(`${src} @ ${where}`); };
  const dismissCookies = async () => {
    const rej = page.locator('section[aria-label="Preferencias de cookies"] button:has-text("Rechazar")');
    if (await rej.count()) await rej.first().click({ timeout: 2000 }).catch(() => {});
  };

  // ---------- 1. Intro + idiomas ----------
  await page.goto(BASE + '/juegos/simulador-carrera', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1800);
  await dismissCookies();
  await page.waitForTimeout(300);
  await shot('01-intro');
  await collectBroken('intro');
  const introPt = await page.evaluate(() => document.body.innerText);
  check('intro em português', introPt.includes('Construa sua carreira no futebol') && introPt.includes('Começar carreira'));

  await page.locator('button[aria-label="Español"]').first().click();
  await page.waitForTimeout(500);
  const introEs = await page.evaluate(() => document.body.innerText);
  check('troca de idioma para espanhol', introEs.includes('Construye tu carrera') || /carrera/i.test(introEs), introEs.split('\n').find((l) => /carrera/i.test(l)) || '');
  await collectBroken('intro-es');
  await page.locator('button[aria-label="Português"]').first().click();
  await page.waitForTimeout(500);
  const introPt2 = await page.evaluate(() => document.body.innerText);
  check('troca de idioma de volta para português', introPt2.includes('Construa sua carreira no futebol'));

  // ---------- 2. Identidade ----------
  await page.getByText('Começar carreira', { exact: false }).first().click();
  await page.waitForTimeout(600);
  await shot('02-identidade');
  await collectBroken('identidade');
  await page.locator('input[placeholder="Sobrenome"]').fill('Torres');
  await page.getByText('Argentina', { exact: true }).first().click();
  await page.getByText('CA', { exact: true }).first().click();
  await page.getByRole('button', { name: /Confirmar identidade/i }).click();
  await page.waitForTimeout(900);
  const offers = page.locator('button:has-text("Assinar com")');
  await offers.first().waitFor({ timeout: 8000 });
  await page.waitForTimeout(700);
  await shot('03-oferta-de-base');
  await collectBroken('oferta de base');
  check('tela de oferta de base com 3 clubes', (await offers.count()) === 3, `${await offers.count()} ofertas`);

  // ---------- 3. Conquistas ----------
  const achBtn = page.locator('button[aria-label="Ver conquistas"]').first();
  if (await achBtn.count()) {
    await achBtn.click({ timeout: 8000 });
    await page.waitForTimeout(1200);
    const achInfo = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const imgs = [...dlg.querySelectorAll('img')];
      return { imgs: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, text: dlg.innerText.slice(0, 120) };
    });
    await shot('04-conquistas');
    await collectBroken('conquistas');
    check('modal de conquistas com imagens carregadas', !!achInfo && achInfo.imgs >= 20 && achInfo.loaded === achInfo.imgs, achInfo ? `${achInfo.loaded}/${achInfo.imgs} imagens` : 'sem dialog');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  } else {
    check('modal de conquistas com imagens carregadas', false, 'botão Ver conquistas ausente');
  }

  // ---------- 4. Jogar carreira até aposentar ----------
  await dismissCookies();
  const CHROME_RE = /^(ES|EN|PT|Rechazar|Aceptar|Voltar|Voltar aos Jogos|Configurar cookies|Ver conquistas|Compartir|Baixar|Ingresar|Crear cuenta|Ver resumo|Jogar novamente)/i;
  const optionsInPage = () => page.evaluate((chromeSrc) => {
    const re = new RegExp(chromeSrc, 'i');
    const inCookie = (b) => !!b.closest('section[aria-label="Preferencias de cookies"]');
    return [...document.querySelectorAll('button')].map((b, i) => ({
      i,
      text: (b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 110),
      aria: b.getAttribute('aria-label') || '',
      disabled: b.disabled,
      ok: !!b.offsetParent && !b.disabled && !inCookie(b) && !!b.getAttribute('aria-label') && !!(b.innerText || '').trim()
        && !re.test((b.innerText || '').trim()) && !re.test(b.getAttribute('aria-label') || ''),
    })).filter((b) => b.ok);
  }, CHROME_RE.source);

  let reachedEnd = false;
  for (let step = 1; step <= 60; step++) {
    let pick = null;
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) {
      await dismissCookies();
      const opts = await optionsInPage();
      const phases = await page.evaluate(() => [...document.querySelectorAll('[data-career-phase]')].map((e) => e.getAttribute('data-career-phase')));
      const body = await page.evaluate(() => document.body.innerText);
      if (phases.includes('summary') || /chegou ao fim/.test(body)) { reachedEnd = true; break; }
      if (opts.length) {
        // Prefere "Aposentar-se" quando aparecer, para encerrar a carreira de forma determinística.
        pick = opts.find((o) => /Aposentar/i.test(o.text)) || opts[0];
        break;
      }
      await page.waitForTimeout(300);
    }
    if (reachedEnd) break;
    if (!pick) { await shot('erro-travou-na-etapa-' + step); break; }
    results.steps.push(pick.text);
    if (step === 6) await shot('05-meio-da-carreira');
    try {
      await page.locator('button').nth(pick.i).click({ timeout: 4000 });
    } catch {
      const byAria = page.locator(`button[aria-label="${pick.aria.replace(/"/g, '\\"')}"]`).first();
      await byAria.click({ timeout: 4000 }).catch(() => {});
    }
    await page.waitForTimeout(350);
    await collectBroken('passo ' + step);
  }
  check('carreira simulada até o fim', reachedEnd, `${results.steps.length} decisões clicadas`);
  await page.waitForTimeout(1200);
  await shot('06-fim-da-carreira');

  // ---------- 5. Resumo ----------
  const verResumo = page.locator('button:has-text("Ver resumo"):visible').first();
  if (await verResumo.count()) {
    await verResumo.click({ timeout: 8000 });
    await page.waitForTimeout(1200);
    await shot('07-resumo');
    await collectBroken('resumo');
    const summary = await page.evaluate(() => ({
      text: document.body.innerText,
      phases: [...document.querySelectorAll('[data-career-phase]')].map((e) => e.getAttribute('data-career-phase')),
    }));
    const okSummary = /CARREIRA FINALIZADA/i.test(summary.text) && /TORRES/i.test(summary.text) && /Jogar novamente/i.test(summary.text);
    check('resumo da carreira abre', okSummary, okSummary ? 'estatísticas, clubes e botão Jogar novamente presentes' : summary.text.slice(0, 120).replace(/\n/g, ' | '));
  } else {
    check('resumo da carreira abre', false, 'botão Ver resumo ausente');
  }

  // ---------- 6. Jogar novamente ----------
  const again = page.locator('button:has-text("Jogar novamente"):visible').first();
  if (await again.count()) {
    await again.click({ timeout: 8000 });
    await page.waitForTimeout(900);
    const after = await page.evaluate(() => ({ text: document.body.innerText, phases: [...document.querySelectorAll('[data-career-phase]')].map((e) => e.getAttribute('data-career-phase')) }));
    await shot('08-jogar-novamente');
    check('jogar novamente volta para a identidade', after.phases.includes('identity') || after.text.includes('Defina sua identidade'));
  } else {
    check('jogar novamente volta para a identidade', false, 'botão Jogar novamente ausente');
  }

  // ---------- 7. Integridade ----------
  check('nenhuma imagem quebrada', results.brokenImages.size === 0, [...results.brokenImages].slice(0, 6).join(' | '));
  check('nenhum recurso local com erro HTTP', results.badLocal.size === 0, [...results.badLocal].slice(0, 6).join(' | '));
  check('nenhum erro de página', results.pageErrors.length === 0, results.pageErrors.slice(0, 3).join(' | '));
  console.log(`\nPedidos externos bloqueados (esperado: só o login Google): ${[...results.externalBlocked].join(', ') || 'nenhum'}`);
  console.log('Decisões clicadas:\n  - ' + results.steps.join('\n  - '));

  const failed = results.checks.filter((c) => !c.ok);
  fs.writeFileSync(path.join(SHOTS, 'verify-report.json'), JSON.stringify({ when: new Date().toISOString(), ...results, brokenImages: [...results.brokenImages], badLocal: [...results.badLocal], externalBlocked: [...results.externalBlocked] }, null, 2));
  await browser.close();
  browser = undefined;
  console.log(`\n${failed.length === 0 ? 'TUDO OK' : failed.length + ' FALHA(S)'}`);
  process.exitCode = failed.length ? 1 : 0;
} catch (e) {
  console.error('ERRO NA VERIFICAÇÃO:', e);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  stop();
}

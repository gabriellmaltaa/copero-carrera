import { chromium } from 'playwright-core';

import fs from 'node:fs';

const dump = JSON.parse(
  fs.readFileSync(process.env.TEMP + '/opencode/copero-probe/summary-probe/dump.json', 'utf8')
);

const RANK_JS = 'C:/Users/Malta/copero-carrera/site/ranking/ranking.js';
const FAKE = '/tmp/rankparts/fake-supabase.js';

const CONFIG = {
  url: 'https://fake.supabase.co',
  anonKey: 'fake-anon-key-1234567890abcdef',
  table: 'career_leaderboard',
  limit: 50,
  enabled: true
};

const exe = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const rowA = {
  id: 101,
  created_at: '2026-01-01T00:00:00Z',
  nickname: 'Ana',
  country_code: 'AR',
  position: 'ST',
  role: 'attacker',
  overall: 95,
  games: 900,
  goals: 450,
  assists: 150,
  clean_sheets: 0,
  national_caps: 100,
  national_goals: 50,
  national_assists: 20,
  national_clean_sheets: 0,
  titles: 3,
  awards: 0,
  score: 5000,
  career_key: 'v1-aaa'
};

const realtimeRow = {
  id: 103,
  created_at: '2026-01-04T00:00:00Z',
  nickname: 'Zeca',
  country_code: 'AR',
  position: 'ST',
  role: 'attacker',
  overall: 99,
  games: 900,
  goals: 500,
  assists: 150,
  clean_sheets: 0,
  national_caps: 100,
  national_goals: 50,
  national_assists: 20,
  national_clean_sheets: 0,
  titles: 5,
  awards: 0,
  score: 6000,
  career_key: 'v1-zeca'
};

let pass = 0;
let fail = 0;

function check(name, ok, detail) {
  if (ok) {
    pass++;
    console.log('PASS  ' + name);
  } else {
    fail++;
    console.log('FAIL  ' + name + (detail ? '  — ' + detail : ''));
  }
}

const browser = await chromium.launch({ executablePath: exe, headless: true });

const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  locale: 'pt-BR'
});

await context.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname === '127.0.0.1') {
    if (u.pathname === '/_ranking-test.html') {
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: dump.summaryHtml
      });
    }
    if (u.pathname === '/ranking/ranking-config.json') {
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify(CONFIG)
      });
    }
    return route.continue();
  }
  return route.abort();
});

const page = await context.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR: ' + String(e)));

await page.goto('http://127.0.0.1/_ranking-test.html');
await page.addScriptTag({ path: FAKE });
await page.addScriptTag({ path: RANK_JS });

await page.evaluate((rows) => {
  window.__fake.listResult = { data: rows, error: null };
}, [rowA]);

await page.evaluate(() => {
  const el = document.querySelector('[data-career-phase="summary"]');
  if (window.__coperoRanking && window.__coperoRanking.injectCard) {
    window.__coperoRanking.injectCard(el);
  }
});

await page.waitForSelector('.cr-card', { timeout: 5000 });
await page.click('.cr-fab');
await page.waitForTimeout(1200);

const before = await page.evaluate(() => document.querySelectorAll('.cr-row').length);
check('card injetado no resumo', before >= 1, 'before=' + before);

await page.evaluate((row) => {
  const h = window.__fake.channelHandlers.postgres_changes;
  if (!h) return { err: 'no handler' };
  h({}, { new: row });
  return {
    invoked: true,
    n: document.querySelectorAll('.cr-row').length,
    nicks: [...document.querySelectorAll('.cr-nick-text')].map((n) => n.textContent)
  };
}, realtimeRow);

await page.waitForFunction(
  () => (window.__fake.channelHandlers && Object.keys(window.__fake.channelHandlers).includes('postgres_changes')),
  { timeout: 5000 }
);

const after = await page.evaluate((row) => {
  try {
    const h = window.__fake.channelHandlers.postgres_changes;
    if (!h) return { err: 'no handler' };
    h({}, { new: row });
    return {
      invoked: true,
      n: document.querySelectorAll('.cr-row').length,
      nicks: [...document.querySelectorAll('.cr-nick-text')].map((n) => n.textContent)
    };
  } catch (e) {
    return { err: String(e) + ' | ' + (e && e.stack ? e.stack.split('\n')[0] : '') };
  }
}, realtimeRow);

check('canal realtime registrado', after.invoked, after.err);
check('realtime INSERT encontrou handler', after.nicks && after.nicks.includes('Ana'), 'nicks=' + JSON.stringify(after.nicks));

await browser.close();

console.log('\n' + pass + ' PASS, ' + fail + ' FAIL');
process.exitCode = fail ? 1 : 0;
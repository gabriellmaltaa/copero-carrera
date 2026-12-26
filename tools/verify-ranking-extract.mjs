import { chromium } from 'playwright-core';
import fs from 'node:fs';

const dump = JSON.parse(fs.readFileSync(process.env.TEMP + '/opencode/copero-probe/summary-probe/dump.json', 'utf8'));
const RANK_JS = 'C:/Users/Malta/copero-carrera/site/ranking/ranking.js';
const exe = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage();
await page.setContent('<!doctype html><html><body>' + dump.summaryHtml + '</body></html>');
await page.addScriptTag({ path: RANK_JS });

let pass = 0;
let fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (detail ? '  — ' + detail : '')); }
}

const r = await page.evaluate(() => {
  const el = document.querySelector('[data-career-phase="summary"]');
  return window.__coperoRanking.extractCareer(el);
});
check('extractCareer retorna carreira', !!r, 'null');
if (r) {
  check('surname Torres', r.surname === 'Torres', r.surname);
  check('position ST', r.position === 'ST', r.position);
  check('role attacker', r.role === 'attacker', r.role);
  check('overall 87', r.overall === 87, String(r.overall));
  check('games 720', r.games === 720, String(r.games));
  check('goals 307', r.goals === 307, String(r.goals));
  check('assists 100', r.assists === 100, String(r.assists));
  check('clean_sheets 0', r.clean_sheets === 0, String(r.clean_sheets));
  check('national_caps 100', r.national_caps === 100, String(r.national_caps));
  check('national_goals 36', r.national_goals === 36, String(r.national_goals));
  check('national_assists 12', r.national_assists === 12, String(r.national_assists));
  check('national_clean_sheets 0', r.national_clean_sheets === 0, String(r.national_clean_sheets));
  check('titles 6 (5 clubes + 1 seleção)', r.titles === 6, String(r.titles));
  check('awards 0', r.awards === 0, String(r.awards));
  check('country AR', r.country_code === 'AR', String(r.country_code));
  check('country name Argentina', r.country_name === 'Argentina', String(r.country_name));
  check('8 clubes', r.clubs.length === 8, String(r.clubs.length));
  check('clube 1 Arsenal 54/13/5 t0', r.clubs[0].shortName === 'Arsenal' && r.clubs[0].games === 54 && r.clubs[0].goals === 13 && r.clubs[0].assists === 5 && r.clubs[0].titles === 0, JSON.stringify(r.clubs[0]));
  check('clube Al Ahli 146/109/37 t2', r.clubs[3].shortName === 'Al Ahli' && r.clubs[3].games === 146 && r.clubs[3].goals === 109 && r.clubs[3].assists === 37 && r.clubs[3].titles === 2, JSON.stringify(r.clubs[3]));
  check('score 5399', r.score === 5399, String(r.score));
  const extra = await page.evaluate(() => {
    const el = document.querySelector('[data-career-phase="summary"]');
    const rr = window.__coperoRanking.extractCareer(el);
    const payload = window.__coperoRanking.buildPayload(rr, 'Dinho');
    return { scoreMatch: window.__coperoRanking.scoreOf(rr) === rr.score, payload: payload, key: rr.careerKey };
  });
  check('scoreOf(c) === c.score', extra.scoreMatch === true, String(extra.scoreMatch));
  check('payload nickname', extra.payload.nickname === 'Dinho', String(extra.payload.nickname));
  check('payload career_key', extra.payload.career_key === extra.key, extra.payload.career_key);
  check('payload overall', extra.payload.overall === 87, String(extra.payload.overall));
  check('payload games', extra.payload.games === 720, String(extra.payload.games));
  check('payload goals', extra.payload.goals === 307, String(extra.payload.goals));
  check('payload assists', extra.payload.assists === 100, String(extra.payload.assists));
  check('payload national_caps', extra.payload.national_caps === 100, String(extra.payload.national_caps));
  check('payload national_goals', extra.payload.national_goals === 36, String(extra.payload.national_goals));
  check('payload national_assists', extra.payload.national_assists === 12, String(extra.payload.national_assists));
  check('payload clean_sheets 0', extra.payload.clean_sheets === 0, String(extra.payload.clean_sheets));
  check('payload titles 6', extra.payload.titles === 6, String(extra.payload.titles));
  check('payload role attacker', extra.payload.role === 'attacker', extra.payload.role);
  check('payload position ST', extra.payload.position === 'ST', extra.payload.position);
  check('payload country AR', extra.payload.country_code === 'AR', extra.payload.country_code);
  check('careerKey determinístico', extra.key !== '', extra.key);
}
await browser.close();
console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exitCode = fail ? 1 : 0;

import { chromium } from 'playwright-core';

const HTML = `<!doctype html><html><body><div data-career-phase="summary">
<header>
<section>
<p>Carreira finalizada</p>
<h1 title="Silva">Silva</h1>
<div><span>#1</span><span class="x bg-amber-500 text-amber-950">POR</span></div>
<div><span>Valor</span><span>€50M</span><div><span>OVR</span><span>80</span></div></div>
<div class="grid grid-cols-3"><div><span>Jogos</span><span>300</span></div><div><span>VI</span><span>120</span></div><div><span>GC</span><span>20</span></div></div>
</section>
<section>
<img src="/media/flags/4x3/gb.svg"><div><h2>Seleção</h2><p>Brasil</p></div>
<div class="grid grid-cols-3"><div><span>Jogos</span><span>60</span></div><div><span>VI</span><span>40</span></div><div><span>GC</span><span>10</span></div></div>
</section>
<section><h2>Prêmios</h2><div>Vitrine vazia</div></section>
</header>
</div></body></html>`;

let pass = 0;
let fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (detail ? '  — ' + detail : '')); }
}

const exe = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage();
await page.setContent(HTML);
await page.addScriptTag({ path: 'C:/Users/Malta/copero-carrera/site/ranking/ranking.js' });
const r = await page.evaluate(() => {
  const el = document.querySelector('[data-career-phase="summary"]');
  return window.__coperoRanking.extractCareer(el);
});
check('goleiro: role goalkeeper', r && r.role === 'goalkeeper', r && r.role);
check('goleiro: position GK', r && r.position === 'GK', r && r.position);
check('goleiro: clean_sheets 40 (nacional)', r && r.clean_sheets === 40, r && String(r.clean_sheets));
check('goleiro: national_clean_sheets 40', r && r.national_clean_sheets === 40, r && String(r.national_clean_sheets));
check('goleiro: goals 0', r && r.goals === 0, r && String(r.goals));
check('goleiro: assists 0', r && r.assists === 0, r && String(r.assists));
check('goleiro: national_caps 60', r && r.national_caps === 60, r && String(r.national_caps));
check('goleiro: national_goals 0', r && r.national_goals === 0, r && String(r.national_goals));
check('goleiro: national_assists 0', r && r.national_assists === 0, r && String(r.national_assists));
check('goleiro: score 2000 (80*20 + 60 + 40*4 + 60 + 40*3)', r && r.score === 2000, r && String(r.score));
check('goleiro: country GB', r && r.country_code === 'GB', r && String(r.country_code));
await browser.close();
console.log(`\nGK: ${pass} PASS, ${fail} FAIL`);
process.exitCode = fail ? 1 : 0;

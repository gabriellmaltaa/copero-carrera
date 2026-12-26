// Mirrors https://copero.com.ar/juegos/simulador-carrera into ../site for local, offline use.
// Usage: node tools/mirror.mjs
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'site');
const ORIGIN = 'https://copero.com.ar';
const MEDIA = 'https://media.copero.com.ar/';
const PAGE_PATH = '/juegos/simulador-carrera';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const CONCURRENCY = 16;

const stats = { html: 1, assets: 0, extras: 0, media: 0, fonts: 0, failed: [] };

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function fetchBuf(url, { retries = 3, timeout = 45000 } = {}) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: '*/*', Referer: ORIGIN + '/' },
        signal: AbortSignal.timeout(timeout),
        redirect: 'follow',
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        err.retryable = res.status >= 500 || res.status === 429;
        throw err;
      }
      return { buf: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type') || '', status: res.status };
    } catch (err) {
      lastErr = err;
      if (err.retryable === false || attempt === retries) break;
      await sleep(300 * attempt);
    }
  }
  throw lastErr;
}

function safeJoin(base, rel) {
  const target = path.resolve(base, '.' + path.sep + rel.replace(/^\/+/, ''));
  if (!target.startsWith(path.resolve(base) + path.sep) && target !== path.resolve(base)) throw new Error('path escapes base: ' + rel);
  return target;
}

async function writeFileSafe(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
}

async function pool(items, worker, concurrency = CONCURRENCY) {
  let i = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}

// ---------------------------------------------------------------------------
// 1. HTML
// ---------------------------------------------------------------------------
const rawHtml = (await fetchBuf(ORIGIN + PAGE_PATH)).buf.toString('utf8');
await writeFileSafe(path.join(SITE, 'index.html'), rawHtml);

// ---------------------------------------------------------------------------
// 2. Discover & download /assets/* (JS/CSS and friends)
// ---------------------------------------------------------------------------
const assetPaths = new Set();
const extraPaths = new Set();
const assetRefRe = /\/assets\/[A-Za-z0-9_.@-]+\.(?:js|css|png|jpe?g|svg|webp|gif|ico|woff2?|ttf|json|wasm)/g;
const relAssetRe = /["'`]\.\/([A-Za-z0-9_.@-]+\.(?:js|css|png|jpe?g|svg|webp|gif|woff2?|json))["'`]/g;
const rootFileRe = /["'`(](\/(?:career-simulator|fonts|favicon[^"'`()\s]*|img[^"'`()\s]*|app-icon[^"'`()\s]*|manifest\.webmanifest|apple-touch-icon\.png|robots\.txt|logos\/[^"'`()\s]*|flags\/[^"'`()\s]*)[A-Za-z0-9_.@/%-]*\.(?:svg|png|jpe?g|webp|gif|ico|woff2?|ttf|css|webmanifest|json))(?:#[^"'`()\s]*)?["'`)]/g;
const mediaRe = /https:\/\/media\.copero\.com\.ar\/[A-Za-z0-9._~\/%+-]+/g;

for (const m of rawHtml.matchAll(assetRefRe)) assetPaths.add(m[0]);
for (const m of rawHtml.matchAll(/(?:href|src)="(\/[^"#?]+\.(?:svg|png|jpe?g|webp|ico|webmanifest|css|js))"/g)) extraPaths.add(m[1]);

const scanned = new Set();
const mediaPaths = new Set();

async function scanText(text, fromPath) {
  for (const m of text.matchAll(assetRefRe)) assetPaths.add(m[0]);
  for (const m of text.matchAll(relAssetRe)) assetPaths.add('/assets/' + m[1]);
  for (const m of text.matchAll(rootFileRe)) extraPaths.add(m[1]);
  for (const m of text.matchAll(mediaRe)) mediaPaths.add(m[0]);
  if (fromPath.endsWith('.css')) {
    for (const m of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      const u = m[1].trim();
      if (u.startsWith('data:')) continue;
      if (u.startsWith('/')) extraPaths.add(u.split(/[?#]/)[0]);
      else if (u.startsWith('https://copero.com.ar/')) extraPaths.add(u.slice(ORIGIN.length).split(/[?#]/)[0]);
    }
  }
}

await scanText(rawHtml, '/index.html');

let pending = [...assetPaths];
let firstPass = true;
while (pending.length) {
  await pool(pending, async (p) => {
    if (scanned.has(p)) return;
    scanned.add(p);
    const dest = safeJoin(SITE, p);
    let buf;
    if (existsSync(dest)) buf = await fs.readFile(dest);
    else {
      try {
        const r = await fetchBuf(ORIGIN + p);
        if (r.type.includes('text/html')) { stats.failed.push(p + ' (html response)'); return; }
        await writeFileSafe(dest, r.buf);
        if (firstPass) stats.assets++;
        buf = r.buf;
      } catch (e) {
        stats.failed.push(`${p} (${e.message})`);
        return;
      }
    }
    if (/\.(?:js|css)$/.test(p)) await scanText(buf.toString('utf8'), p);
  });
  firstPass = false;
  pending = [...assetPaths].filter((p) => !scanned.has(p));
}

// ---------------------------------------------------------------------------
// 3. Root extras (favicons, static game art, font css, manifest...)
// ---------------------------------------------------------------------------
for (const p of ['/favicon-dark.svg', '/favicon-light.svg', '/favicon.ico', '/apple-touch-icon.png', '/app-icon-192.png', '/img-og.png', '/manifest.webmanifest', '/robots.txt', '/fonts/akt/wght.css', '/career-simulator/kit-v2.svg', '/career-simulator/goal.svg', '/career-simulator/pitch.svg']) extraPaths.add(p);
// Career-event illustrations referenced through template literals in the game code.
const careerEventIds = [
  'retirement', 'club_national_team_conflict-comply', 'club_national_team_conflict-go_anyway',
  'controversial_statement-apologize', 'controversial_post-support_family', 'controversial_post-support_club',
  'fan_backlash-stay', 'finish_high_school-accept', 'finish_high_school-reject', 'giant_tattoo-accept',
  'giant_tattoo-reject', 'honesty_test-accept', 'honesty_test-reject', 'injury_at_peak-play_injured',
  'injury_at_peak-recover', 'injury-continue', 'indecent_proposal-proceed', 'indecent_proposal-reject',
  'mysterious_substance-consume', 'mysterious_substance-reject', 'personal_coach-accept', 'personal_coach-reject',
  'personal_coach-nutrition_plan-accept', 'personal_coach-nutrition_plan-reject', 'position_change-accept',
  'position_change-reject', 'position_competition-compete', 'rival_offer-accept', 'rival_offer-reject',
  'season_load-accept', 'season_load-stay_calm', 'season_load-double_session-accept',
  'season_load-double_session-stay_calm', 'tax_trouble-stay_and_fight', 'training_extra-accept',
  'training_extra-reject', 'unexpected_prospect-mentor', 'decisive_penalty-ready', 'decisive_penalty-dive-left',
  'decisive_penalty-dive-right', 'decisive_penalty-goal-left', 'decisive_penalty-save-left',
  'decisive_penalty-goal-right', 'decisive_penalty-save-right',
];
for (const id of careerEventIds) extraPaths.add(`/career-simulator/career-events/${id}.jpg`);
// Achievement illustrations (codes from the `ka` array in the game chunk).
const achievementCodes = [
  'king_of_america', 'one_club_legend', 'europe_owner', 'mr_champions', 'goat', 'only_pele',
  'black_spider', 'net_terror', 'complete_football', 'most_decorated', 'ringless', 'national_hero',
  'the_world_is_yours', 'from_the_periphery', 'ushuaia_to_darien', 'nomad', 'from_the_bottom',
  'matagigantes', 'the_treble', 'baldosero',
];
for (const code of achievementCodes) extraPaths.add(`/career-simulator/achievements/${code}.jpg`);

const extrasDone = new Set();
let extraPending = [...extraPaths].filter((p) => !assetPaths.has(p));
while (extraPending.length) {
  const discovered = [];
  await pool(extraPending, async (p) => {
    if (extrasDone.has(p)) return;
    extrasDone.add(p);
    const clean = p.split(/[?#]/)[0];
    let dest;
    try { dest = safeJoin(SITE, clean); } catch { stats.failed.push(p + ' (unsafe)'); return; }
    let buf;
    if (existsSync(dest)) buf = await fs.readFile(dest);
    else {
      try {
        const r = await fetchBuf(ORIGIN + clean, { retries: 1 });
        if (r.type.includes('text/html') && !clean.endsWith('.html')) { stats.failed.push(p + ' (html response)'); return; }
        await writeFileSafe(dest, r.buf);
        stats.extras++;
        buf = r.buf;
      } catch (e) {
        stats.failed.push(`${p} (${e.status || e.message})`);
        return;
      }
    }
    if (clean.endsWith('.css')) {
      const css = buf.toString('utf8');
      for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
        const u = m[1].trim();
        if (u.startsWith('data:')) continue;
        let rel = u.startsWith('/') ? u : u.startsWith(ORIGIN) ? u.slice(ORIGIN.length) : null;
        if (rel && !extrasDone.has(rel.split(/[?#]/)[0])) discovered.push(rel.split(/[?#]/)[0]);
      }
      if (clean.endsWith('.css')) await scanText(css, clean);
    }
  });
  extraPending = [...new Set(discovered)].filter((p) => !extrasDone.has(p) && !assetPaths.has(p));
}

// ---------------------------------------------------------------------------
// 3b. CSS url(...) dependencies of local stylesheets (fonts, images)
// ---------------------------------------------------------------------------
for (const cssFile of await walk(SITE)) {
  if (!cssFile.endsWith('.css')) continue;
  const css = await fs.readFile(cssFile, 'utf8');
  for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
    const u = m[1].trim();
    if (!u || u.startsWith('data:') || /^https?:/i.test(u)) continue;
    let absUrl;
    try {
      const relCss = path.relative(SITE, cssFile).replace(/\\/g, '/');
      absUrl = new URL(u, ORIGIN + '/' + relCss);
    } catch { continue; }
    if (absUrl.origin !== ORIGIN) continue;
    const dest = safeJoin(SITE, absUrl.pathname);
    if (existsSync(dest)) continue;
    try {
      const r = await fetchBuf(ORIGIN + absUrl.pathname, { retries: 1 });
      await writeFileSafe(dest, r.buf);
      stats.extraCss = (stats.extraCss || 0) + 1;
    } catch (e) {
      stats.failed.push(`${absUrl.pathname} (${e.status || e.message})`);
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Media from media.copero.com.ar (rewritten to /media/...)
// ---------------------------------------------------------------------------
const mediaList = [...mediaPaths].map((u) => u.replace(/[.,;:]+$/, '')).filter((u) => u.length > MEDIA.length);
const mediaDone = [];
await pool(mediaList, async (u) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(u).pathname); } catch { stats.failed.push(u + ' (bad url)'); return; }
  if (!pathname || pathname === '/') return;
  const dest = safeJoin(path.join(SITE, 'media'), pathname);
  if (existsSync(dest)) { mediaDone.push(pathname); return; }
  try {
    const r = await fetchBuf(u, { retries: 2, timeout: 60000 });
    await writeFileSafe(dest, r.buf);
    mediaDone.push(pathname);
  } catch (e) {
    stats.failed.push(`${u} (${e.status || e.message})`);
  }
});
stats.media = mediaDone.length;

// ---------------------------------------------------------------------------
// 4b. Runtime-requested media: dark-theme logo variants (/L/ -> /D/) and UI flags.
// The app's TeamLogo helper swaps "/L/" for "/D/" when the theme is dark
// (the site's default). Language buttons use flags not present in the country list.
// ---------------------------------------------------------------------------
const referencedLocalMedia = new Set();
for (const f of await walk(SITE)) {
  const rel = path.relative(SITE, f).replace(/\\/g, '/');
  if (rel.startsWith('media/') || !/\.(?:js|mjs|css|html|json|webmanifest)$/.test(f)) continue;
  const text = await fs.readFile(f, 'utf8');
  for (const m of text.matchAll(/["'`](\/media\/[A-Za-z0-9._~\/%+-]+\.(?:svg|png|jpe?g|webp|gif))(?:[?#][^"'`()\s]*)?["'`)]/g)) referencedLocalMedia.add(m[1]);
  // Relative paths resolved at runtime against the media base (e.g. "trophies/football/international/FIFA/ballon-dor.png").
  for (const m of text.matchAll(/["'`]((?:trophies|logos|flags|minigames|about|home)\/[A-Za-z0-9._~\/%+-]+\.(?:svg|png|jpe?g|webp|gif))["'`]/g)) referencedLocalMedia.add('/media/' + m[1]);
}
for (const p of [...referencedLocalMedia]) {
  if (p.includes('/L/')) referencedLocalMedia.add(p.replace('/L/', '/D/'));
}
referencedLocalMedia.add('/flags/4x3/gb.svg');
for (const p of referencedLocalMedia) {
  const dest = safeJoin(path.join(SITE, 'media'), p.replace(/^\/media\//, ''));
  if (existsSync(dest)) continue;
  const u = MEDIA + p.replace(/^\/media\//, '');
  try {
    const r = await fetchBuf(u, { retries: 2, timeout: 60000 });
    await writeFileSafe(dest, r.buf);
    stats.extraMedia = (stats.extraMedia || 0) + 1;
  } catch (e) {
    stats.failed.push(`${u} (${e.status || e.message})`);
  }
}

// ---------------------------------------------------------------------------
// 5. Google Fonts -> local
// ---------------------------------------------------------------------------
try {
  const linkMatch = rawHtml.match(/https:\/\/fonts\.googleapis\.com\/css2\?[^"']+/);
  if (linkMatch) {
    const cssUrl = linkMatch[0].replace(/&amp;/g, '&');
    const css = (await fetchBuf(cssUrl)).buf.toString('utf8');
    const fontUrls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]))];
    const map = new Map();
    await pool(fontUrls, async (u, idx) => {
      try {
        const r = await fetchBuf(u);
        const name = `${String(idx).padStart(2, '0')}-${path.basename(new URL(u).pathname)}`;
        await writeFileSafe(path.join(SITE, 'fonts', 'google', name), r.buf);
        map.set(u, '/fonts/google/' + name);
        stats.fonts++;
      } catch (e) { stats.failed.push(`${u} (${e.message})`); }
    }, 10);
    let localCss = css;
    for (const [u, local] of map) localCss = localCss.split(u).join(local);
    await writeFileSafe(path.join(SITE, 'fonts', 'google.css'), localCss);
  }
} catch (e) {
  stats.failed.push('google fonts: ' + e.message);
}

// ---------------------------------------------------------------------------
// 6. Rewrite media origin in all text files
// ---------------------------------------------------------------------------
async function walk(dir) {
  const out = [];
  for (const ent of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}
const allFiles = await walk(SITE);
for (const f of allFiles) {
  if (!/\.(?:js|mjs|css|html|json|webmanifest|svg|txt)$/.test(f)) continue;
  const rel = path.relative(SITE, f).replace(/\\/g, '/');
  if (rel.startsWith('media/')) continue; // don't touch mirrored media bytes (svgs may contain URLs, keep them)
  const text = await fs.readFile(f, 'utf8');
  if (text.includes('https://media.copero.com.ar/')) {
    await fs.writeFile(f, text.split('https://media.copero.com.ar/').join('/media/'), 'utf8');
  }
  // The game resolves relative media paths (e.g. "trophies/football/generic-league.svg") with
  // `new URL(path, Vs)`, so Vs must stay an absolute base URL. Point it at this server's /media/.
  const patched = (await fs.readFile(f, 'utf8')).split('const Vs="/media/"').join('const Vs=window.location.origin+"/media/"');
  if (patched !== text && !patched.includes('const Vs="/media/"')) await fs.writeFile(f, patched, 'utf8');
}

// ---------------------------------------------------------------------------
// 7. Patch index.html: strip ads/analytics, local fonts, gtag stub
// ---------------------------------------------------------------------------
function stripHtml(html) {
  let out = html;
  // External third-party scripts and their loaders.
  out = out.replace(/<script[^>]*\bsrc="https?:\/\/(?!copero\.com\.ar)[^"]*"[^>]*>\s*<\/script>\s*/gi, '');
  // Google tag block (comment + inline gtag consent/config script)
  out = out.replace(/<!-- Google tag \(gtag\.js\) -->[\s\S]*?<\/script>\s*/i, '');
  // Bottom Cloudflare challenge / beacon scripts.
  out = out.replace(/<script>\(function\(\)\{function c\(\)\{var b=a\.contentDocument[\s\S]*?<\/script>\s*/i, '');
  out = out.replace(/<script[^>]*cloudflareinsights[\s\S]*?<\/script>\s*/gi, '');
  // Google Fonts -> local mirrored CSS
  out = out.replace(/<link[^>]*href="https:\/\/fonts\.googleapis\.com\/css2[^"]*"[^>]*>/i, '<link rel="stylesheet" href="/fonts/google.css">');
  // Make local app CSS render-blocking (drop media=print onload trick).
  out = out.replace(/<link rel="stylesheet" crossorigin href="(\/assets\/index-[^"]+\.css)" data-copero-app-style media="print" onload="this\.media='all'" onerror="[^"]*">/i, '<link rel="stylesheet" crossorigin href="$1" data-copero-app-style>');
  // Inline gtag stub so the app's event helper is a harmless no-op.
  const stub = `<script>
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    </script>
    <script type="module" crossorigin src="/assets/index-CRPwVGAk.js"`;
  out = out.replace(/<script type="module" crossorigin src="\/assets\/index-CRPwVGAk\.js"/i, stub);
  // Keep social/meta media references local as well.
  out = out.split('https://media.copero.com.ar/').join('/media/');
  // Ranking online (opcional): CSS + script locais. O ranking.js só busca a API
  // quando o usuário abre o ranking ou publica uma carreira.
  if (!out.includes('/ranking/ranking.js')) {
    out = out.replace(
      /<\/head>/i,
      '    <link rel="stylesheet" href="/ranking/ranking.css">\n    <script src="/ranking/ranking.js" defer></script>\n  </head>',
    );
  }
  return out;
}
const patchedHtml = stripHtml(rawHtml);
await writeFileSafe(path.join(SITE, 'index.html'), patchedHtml);

// ---------------------------------------------------------------------------
// 4c. Fallbacks for trophy images that the origin itself returns 403 for.
// Keeps the UI free of broken images; the generic trophy is what the game's own
// code falls back to when a competition has no trophy_url.
// ---------------------------------------------------------------------------
let fallbacks = 0;
for (const entry of stats.failed) {
  const m = /^(https:\/\/media\.copero\.com\.ar\/\S+) \((\d+)\)$/.exec(entry);
  if (!m || !/\/trophies\/.+\.png$/i.test(m[1])) continue;
  const pathname = new URL(m[1]).pathname;
  const dest = safeJoin(path.join(SITE, 'media'), pathname);
  if (existsSync(dest)) continue;
  const generic = pathname.includes('/national/')
    ? path.join(SITE, 'media', 'trophies', 'football', 'generic-league.svg')
    : path.join(SITE, 'media', 'trophies', 'football', 'generic-cup.svg');
  if (!existsSync(generic)) continue;
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.copyFile(generic, dest);
  fallbacks++;
}

// 4d. Fallbacks for career-event illustrations that the origin answers with its 404 HTML page.
// The two "season_load-double_session" options reuse the base season_load art; the
// "club_national_team_conflict" options reuse other generic career-event art.
let eventFallbacks = 0;
const EVENT_FALLBACKS = {
  'season_load-double_session-accept': 'season_load-accept',
  'season_load-double_session-stay_calm': 'season_load-stay_calm',
  'club_national_team_conflict-comply': 'controversial_statement-apologize',
  'club_national_team_conflict-go_anyway': 'fan_backlash-stay',
};
for (const [missing, source] of Object.entries(EVENT_FALLBACKS)) {
  if (!stats.failed.some((e) => e.includes(`/career-events/${missing}.jpg`))) continue;
  const dir = path.join(SITE, 'career-simulator', 'career-events');
  const dest = path.join(dir, `${missing}.jpg`);
  const src = path.join(dir, `${source}.jpg`);
  if (existsSync(dest) || !existsSync(src)) continue;
  await fs.mkdir(dir, { recursive: true });
  await fs.copyFile(src, dest);
  eventFallbacks++;
}

// Save a summary of the mirror.
await writeFileSafe(path.join(ROOT, 'tools', 'mirror-report.json'), JSON.stringify({
  when: new Date().toISOString(),
  source: ORIGIN + PAGE_PATH,
  assetsScanned: scanned.size,
  extrasScanned: extrasDone.size,
  mediaFiles: stats.media,
  googleFontFiles: stats.fonts,
  fallbackTrophies: fallbacks,
  fallbackEvents: eventFallbacks,
  failed: [...new Set(stats.failed)].sort(),
}, null, 2));

console.log(JSON.stringify({
  assets: [...assetPaths].length,
  extras: [...extrasDone].length,
  media: stats.media,
  googleFonts: stats.fonts,
  files: allFiles.length,
  failed: [...new Set(stats.failed)].length,
}, null, 2));
if (stats.failed.length) console.log('FAILED:\n' + [...new Set(stats.failed)].sort().join('\n'));

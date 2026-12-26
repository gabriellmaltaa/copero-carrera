// Otimiza as mídias da cópia local (site/media) sem mudar nomes nem dimensões:
//   - SVG: SVGO (multipass) + recompressão de PNGs embutidos em data:image/png;base64
//   - PNG: recompressão com paleta (sharp) mantendo transparência
//   - JPG/WebP: recompressão com perda leve
// Só substitui um arquivo quando o resultado é menor E continua válido.
// Uso: npm run optimize            (idempotente; pode rodar de novo depois de npm run mirror)
//      node tools/optimize-media.mjs --dry-run
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { optimize } from 'svgo';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MEDIA = path.join(ROOT, 'site', 'media');
const DRY = process.argv.includes('--dry-run');

if (!fs.existsSync(MEDIA)) {
  console.error('site/media não encontrado. Rode `npm run mirror` primeiro.');
  process.exit(1);
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const kb = (n) => `${(n / 1024).toFixed(0)}KB`;
const mb = (n) => `${(n / 1048576).toFixed(1)}MB`;

async function validImage(buf, format) {
  try {
    const m = await sharp(buf).metadata();
    return m.format === format && !!m.width && !!m.height;
  } catch {
    return false;
  }
}

async function recompressPng(buf) {
  const out = await sharp(buf, { animated: false })
    .png({ compressionLevel: 9, palette: true, quality: 92, effort: 7 })
    .toBuffer();
  return out.length < buf.length ? out : null;
}

async function optimizeEmbeddedRasters(svgText) {
  let saved = 0;
  const matches = [...svgText.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g)];
  for (const m of matches) {
    const buf = Buffer.from(m[1], 'base64');
    if (buf.length < 8 * 1024) continue; // minúsculo: não compensa
    let out = null;
    try {
      out = await recompressPng(buf);
    } catch {
      out = null;
    }
    if (!out || !(await validImage(out, 'png'))) continue;
    svgText = svgText.replace(m[0], 'data:image/png;base64,' + out.toString('base64'));
    saved += buf.length - out.length;
  }
  return { svgText, saved };
}

async function optimizeSvg(file, buf) {
  const src = buf.toString('utf8');
  if (!/<svg[\s>]/i.test(src)) return null;
  let text = src;
  let embeddedSaved = 0;
  if (text.includes('data:image/png;base64,')) {
    try {
      const r = await optimizeEmbeddedRasters(text);
      text = r.svgText;
      embeddedSaved = r.saved;
    } catch {
      text = src;
      embeddedSaved = 0;
    }
  }
  let data;
  try {
    data = optimize(text, { path: file, multipass: true, floatPrecision: 2 }).data;
  } catch {
    if (embeddedSaved === 0) return null;
    data = text; // SVGO falhou, mas a recompressão dos rasters já vale
  }
  if (!/<svg[\s>]/i.test(data) || !/<\/svg>\s*$/i.test(data)) return null;
  if (!/viewBox\s*=/.test(data) && !(/width\s*=/.test(data) && /height\s*=/.test(data))) return null;
  const out = Buffer.from(data, 'utf8');
  return out.length < buf.length ? out : null;
}

const stats = { files: 0, changed: 0, before: 0, after: 0, byExt: {}, errors: [] };
const files = walk(MEDIA).sort();
const queue = [];

for (const file of files) {
  const ext = path.extname(file).toLowerCase();
  if (!['.svg', '.png', '.jpg', '.jpeg', '.webp'].includes(ext)) continue;
  const st = fs.statSync(file);
  stats.files++;
  stats.before += st.size;
  const rel = path.relative(MEDIA, file).replace(/\\/g, '/');
  stats.byExt[ext] ??= { files: 0, before: 0, after: 0 };
  stats.byExt[ext].files++;
  stats.byExt[ext].before += st.size;
  queue.push({ file, ext, rel, size: st.size });
}

const CONCURRENCY = 6;
let index = 0;
let done = 0;

async function processOne(job) {
  const { file, ext, rel, size } = job;
  let out = null;
  try {
    if (ext === '.svg' && size > 300) {
      out = await optimizeSvg(file, await fsp.readFile(file));
    } else if (ext === '.png' && size > 1024) {
      const buf = await fsp.readFile(file);
      const cand = await recompressPng(buf);
      if (cand && (await validImage(cand, 'png'))) out = cand;
    } else if ((ext === '.jpg' || ext === '.jpeg') && size > 4096) {
      const buf = await fsp.readFile(file);
      const cand = await sharp(buf).jpeg({ quality: 82, mozjpeg: true, chromaSubsampling: '4:2:0' }).toBuffer();
      if (cand.length < buf.length && (await validImage(cand, 'jpeg'))) out = cand;
    } else if (ext === '.webp' && size > 4096) {
      const buf = await fsp.readFile(file);
      const cand = await sharp(buf).webp({ quality: 82, effort: 4 }).toBuffer();
      if (cand.length < buf.length && (await validImage(cand, 'webp'))) out = cand;
    }
  } catch (e) {
    stats.errors.push(`${rel}: ${String(e && e.message || e).slice(0, 160)}`);
  }
  const finalSize = out ? out.length : size;
  if (out) {
    stats.changed++;
    if (!DRY) await fsp.writeFile(file, out);
  }
  stats.after += finalSize;
  stats.byExt[ext].after += finalSize;
  done++;
  if (done % 250 === 0 || done === queue.length) {
    console.log(`  ${done}/${queue.length} arquivos | ${mb(stats.before)} -> ${mb(stats.after)}`);
  }
}

async function worker() {
  while (index < queue.length) {
    const job = queue[index++];
    await processOne(job);
  }
}

console.log(`${DRY ? '[dry-run] ' : ''}Otimizando ${queue.length} mídias em site/media ...`);
const t0 = Date.now();
await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

for (const [ext, v] of Object.entries(stats.byExt)) {
  console.log(`  ${ext.padEnd(5)} ${String(v.files).padStart(4)} arq  ${mb(v.before).padStart(7)} -> ${mb(v.after).padStart(7)}  (-${(100 * (1 - v.after / Math.max(1, v.before))).toFixed(0)}%)`);
}
const saved = stats.before - stats.after;
console.log(`Total: ${mb(stats.before)} -> ${mb(stats.after)} | economia ${mb(saved)} (-${(100 * saved / Math.max(1, stats.before)).toFixed(1)}%) | ${stats.changed} arquivos alterados | ${((Date.now() - t0) / 1000).toFixed(0)}s`);
if (stats.errors.length) console.log(`Avisos (${stats.errors.length}):\n  ` + stats.errors.slice(0, 12).join('\n  '));

fs.writeFileSync(
  path.join(ROOT, 'tools', 'optimize-report.json'),
  JSON.stringify({ when: new Date().toISOString(), dryRun: DRY, ...stats, saved }, null, 2),
);

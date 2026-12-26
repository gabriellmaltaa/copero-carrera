// Servidor local do clone do Simulador de Carreira (Copero).
// Uso: node server.mjs [porta]
// Serve os arquivos estáticos de ./site e responde a API com stubs (o jogo funciona offline).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(ROOT, 'site');
const PORT = Number(process.argv[2] || process.env.PORT || 5173);
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.wasm': 'application/wasm',
};

function send(res, status, body, headers = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
  res.writeHead(status, { 'Content-Length': buf.length, ...headers });
  res.end(res.req.method === 'HEAD' ? undefined : buf);
}

function sendJson(res, status, data) {
  send(res, status, JSON.stringify(data), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
}

function resolveSafe(urlPath) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath); } catch { return null; }
  const target = path.resolve(SITE, '.' + path.sep + decoded.replace(/^\/+/, ''));
  const base = path.resolve(SITE) + path.sep;
  if (target !== path.resolve(SITE) && !target.startsWith(base)) return null;
  return target;
}

function tryFile(file) {
  try {
    const st = fs.statSync(file);
    if (st.isFile()) return { file, st };
    if (st.isDirectory()) {
      const idx = path.join(file, 'index.html');
      const st2 = fs.statSync(idx);
      if (st2.isFile()) return { file: idx, st: st2 };
    }
  } catch {}
  return null;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  const method = req.method || 'GET';

  // --- Stubs de API: o jogo original usa a API do Copero para conquistas/login.
  // Localmente respondemos como "visitante não logado", que o jogo já trata.
  if (pathname.startsWith('/api/')) {
    if (method === 'OPTIONS') return send(res, 204, '', { Allow: 'GET,POST,OPTIONS' });
    if (pathname === '/api/v1/auth/refresh') return sendJson(res, 401, { detail: 'Not authenticated' });
    if (pathname.startsWith('/api/v2/minigames/career-simulator/achievements')) {
      return sendJson(res, 401, { detail: 'Not authenticated' });
    }
    return sendJson(res, 404, { detail: 'Not found' });
  }

  if (method !== 'GET' && method !== 'HEAD') return send(res, 405, 'Method Not Allowed');

  // --- Arquivos estáticos
  let rel = pathname;
  if (rel === '/' || rel === '') rel = '/juegos/simulador-carrera';
  const resolved = resolveSafe(rel);
  if (resolved) {
    const hit = tryFile(resolved);
    if (hit) {
      const ext = path.extname(hit.file).toLowerCase();
      const headers = {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      };
      if (req.headers.range) {
        const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range);
        if (m) {
          const start = m[1] ? Number(m[1]) : 0;
          const end = m[2] ? Math.min(Number(m[2]), hit.st.size - 1) : hit.st.size - 1;
          if (start <= end && end < hit.st.size) {
            res.writeHead(206, {
              ...headers,
              'Content-Range': `bytes ${start}-${end}/${hit.st.size}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': end - start + 1,
            });
            if (method === 'HEAD') return res.end();
            fs.createReadStream(hit.file, { start, end }).pipe(res);
            return;
          }
        }
      }
      res.writeHead(200, { ...headers, 'Content-Length': hit.st.size, 'Accept-Ranges': 'bytes' });
      if (method === 'HEAD') return res.end();
      fs.createReadStream(hit.file).pipe(res);
      return;
    }
  }

  // --- Fallback SPA: rotas do React Router (ex.: /juegos/simulador-carrera) recebem index.html.
  if (!path.extname(pathname)) {
    const index = path.join(SITE, 'index.html');
    if (fs.existsSync(index)) {
      const html = fs.readFileSync(index);
      return send(res, 200, html, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
    }
  }
  send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' });
});

server.listen(PORT, HOST, () => {
  console.log('Copero - Simulador de Carreira (copia local offline)');
  console.log(`  http://${HOST}:${PORT}/juegos/simulador-carrera`);
  console.log('  Deixe esta janela aberta enquanto joga. Ctrl+C para encerrar.');
});

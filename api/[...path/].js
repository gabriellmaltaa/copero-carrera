// Stub de função para o deploy no Vercel: o jogo chama /api/v1/auth/refresh e
// /api/v2/minigames/*, que localmente já respondem "401 Not authenticated".
export default function handler(req, res) {
  const url = req.url || '/';
  if (url.includes('/api/v1/auth/refresh') || url.includes('/api/v2/minigames/')) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ detail: 'Not authenticated' }));
    return;
  }
  res.statusCode = 404;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ detail: 'Not found' }));
}

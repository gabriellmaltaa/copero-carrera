// Provisiona um projeto Supabase (free) e aplica supabase/schema.sql.
// Uso: SUPABASE_ACCESS_TOKEN=... node tools/provision-supabase.mjs
// (ou: node tools/provision-supabase.mjs <token>)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.supabase.com/v1';
const SCHEMA_PATH = path.join(ROOT, 'supabase', 'schema.sql');
const CONFIG_PATH = path.join(ROOT, 'site', 'ranking', 'ranking-config.json');
const PROJECT_NAME = process.env.SUPABASE_PROJECT_NAME || 'copero-carrera';

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

const token = process.env.SUPABASE_ACCESS_TOKEN || process.argv[2] || '';
if (!token) {
  console.error('Defina SUPABASE_ACCESS_TOKEN (PAT com escopo de gerenciamento).');
  process.exit(2);
}

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`${method} ${path} -> ${res.status}: ${t.slice(0, 300)}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

function unwrap(j) {
  if (Array.isArray(j)) return j;
  if (j && Array.isArray(j.data)) return j.data;
  if (j && Array.isArray(j.items)) return j.items;
  return [];
}

async function splitStatements(sql) {
  const parts = sql.split(/(?m)^-- @@statement$/);
  return parts.slice(1).map((s) => s.trim()).filter((s) => s.length > 0);
}

async function waitHealthy(ref) {
  for (let i = 0; i < 90; i++) {
    try {
      const p = await api('/projects/' + ref);
      if (p && (p.status === 'ACTIVE_HEALTHY' || p.status === 'ACTIVE')) return p;
    } catch (e) {}
    await sleep(2000);
  }
  throw new Error('projeto não ficou ACTIVE_HEALTHY');
}

async function findOrCreateProject() {
  const orgs = unwrap(await api('/organizations'));
  if (orgs.length === 0) throw new Error('nenhuma organização encontrada (o PAT pode não ter permissão)');
  const org = orgs[0];
  const projects = unwrap(await api('/projects'));
  const existing = projects.find((p) => (p && p.name) === PROJECT_NAME);
  if (existing && existing.ref) return existing;
  const dbPass = 'copero-' + crypto.randomBytes(9).toString('hex');
  const created = await api('/projects', {
    method: 'POST',
    body: { name: PROJECT_NAME, organization_slug: org.slug || org.id, db_pass: dbPass },
  });
  const ref = created && (created.ref || created.id);
  if (!ref) throw new Error('resposta de criação de projeto sem ref');
  await waitHealthy(ref);
  return { ref: ref, name: PROJECT_NAME };
}

async function getAnonKey(ref) {
  let keys = unwrap(await api('/projects/' + ref + '/api-keys?reveal=true'));
  if (keys.length === 0) keys = unwrap(await api('/projects/' + ref + '/api-keys?reveal=true'));
  const anon = keys.find((k) => k && (k.name === 'anon' || k.name === 'public' || !k.is_legacy)) || keys[0];
  if (!anon || !anon.key) throw new Error('anon key não encontrada');
  return anon.key;
}

async function applySchema(ref) {
  const sql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const statements = await splitStatements(sql);
  for (const stmt of statements) {
    const res = await api('/projects/' + ref + '/database/query', { method: 'POST', body: { query: stmt } });
    if (!res) continue;
  }
}

async function main() {
  const project = await findOrCreateProject();
  const ref = project.ref;
  console.log('Projeto:', ref);
  const anonKey = await getAnonKey(ref);
  await applySchema(ref);
  const config = {
    url: 'https://' + ref + '.supabase.co',
    anonKey: anonKey,
    table: 'career_leaderboard',
    limit: 50,
    enabled: true,
  };
  fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n');
  console.log('Schema aplicado e config escrita em', CONFIG_PATH);
  console.log('URL do projeto:', config.url);
}

main().catch((e) => {
  console.error('ERRO:', e.message || e);
  process.exit(1);
});

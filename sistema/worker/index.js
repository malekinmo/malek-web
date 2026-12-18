// Sistema Malek · worker de Cloudflare
//
// Sirve la app (public/) y tres grupos de rutas:
//   /api/db/*                       → la base de la app. Solo con sesión de Cloudflare Access.
//   /api/seguimiento/<slug>         → panel del propietario. Solo lectura, con clave.
//   /api/compra/<slug>              → panel del comprador.   Solo lectura, con clave.
//
// Variables (Settings → Variables and Secrets):
//   PANEL_KEY    secreto. La clave que manda el worker de malek.com.ar.
//   ACCESS_TEAM  nombre del equipo de Zero Trust (lo que va antes de .cloudflareaccess.com).
//   ACCESS_AUD   "Application Audience (AUD) Tag" de la aplicación de Access.
//   ALLOWED_EMAILS  opcional. Mails permitidos, separados por coma.
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET  para Google Calendar.
//   NOTION_TOKEN  secreto. Para leer Compradores y Leads Meta de Notion.
// Binding D1: DB.

import { armarPanel } from './panel.js';
import { googleConectar, googleVuelta, googleHerramienta, secretoLeer } from './google.js';
import { notionHerramienta } from './notion.js';
import { entrada } from './entrada.js';
import { busquedaGet, busquedaPost, busquedasLista, busquedaSumar, leerAviso } from './busqueda.js';
import { agendaCliente, agendaVisita, agendaConfirmar, agendaCancelar, agendaInfo } from './agenda.js';

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...extra },
  });

/* ---------- clave del panel ---------- */
function igual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function claveOk(request, env) {
  if (!env.PANEL_KEY) return false;
  const h = request.headers.get('authorization') || '';
  const k = request.headers.get('x-panel-key') || (h.startsWith('Bearer ') ? h.slice(7) : '');
  return igual(k.trim(), env.PANEL_KEY);
}

/* ---------- sesión de Cloudflare Access ---------- */
let CERTS = { at: 0, keys: [] };
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
async function certs(team) {
  if (Date.now() - CERTS.at < 3600e3 && CERTS.keys.length) return CERTS.keys;
  const r = await fetch(`https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`);
  const j = await r.json();
  CERTS = { at: Date.now(), keys: j.keys || [] };
  return CERTS.keys;
}
async function usuario(request, env) {
  // solo para pruebas en la propia computadora (wrangler dev)
  if (env.DEV_SIN_ACCESS === 'si' && ['localhost', '127.0.0.1'].includes(new URL(request.url).hostname)) return { email: 'local' };
  if (!env.ACCESS_TEAM || !env.ACCESS_AUD) return { error: 'falta-configurar-access' };
  const tok = request.headers.get('cf-access-jwt-assertion') || (request.headers.get('cookie') || '').match(/CF_Authorization=([^;]+)/)?.[1];
  if (!tok) return { error: 'sin-sesion' };
  try {
    const [h64, p64, s64] = tok.split('.');
    const head = JSON.parse(new TextDecoder().decode(b64u(h64)));
    const pay = JSON.parse(new TextDecoder().decode(b64u(p64)));
    const jwk = (await certs(env.ACCESS_TEAM)).find((k) => k.kid === head.kid);
    if (!jwk) return { error: 'clave-desconocida' };
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(s64), new TextEncoder().encode(h64 + '.' + p64));
    if (!ok) return { error: 'firma' };
    const aud = Array.isArray(pay.aud) ? pay.aud : [pay.aud];
    if (!aud.includes(env.ACCESS_AUD)) return { error: 'aud' };
    if (pay.exp && pay.exp * 1000 < Date.now()) return { error: 'vencida' };
    const email = (pay.email || '').toLowerCase();
    const lista = (env.ALLOWED_EMAILS || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
    if (lista.length && !lista.includes(email)) return { error: 'mail-no-permitido' };
    return { email };
  } catch (e) {
    return { error: 'token' };
  }
}

/* ---------- base ---------- */
const COL_RE = /^[A-Za-z0-9_]+(\/[A-Za-z0-9_\-]+\/[A-Za-z0-9_]+)*$/;
const ID_RE = /^[A-Za-z0-9_\-:.]{1,200}$/;
const CAMPO_RE = /^[A-Za-z0-9_]{1,60}$/;
const OPS = { '==': '=', '!=': '!=', '<': '<', '<=': '<=', '>': '>', '>=': '>=' };
const ahora = () => new Date().toISOString();
const esObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
// update: los objetos se combinan por dentro; el resto (listas incluidas) se reemplaza. Igual que la base anterior.
function combinar(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = esObj(v) && esObj(a[k]) ? combinar(a[k], v) : v;
  return out;
}
const fila = (r) => ({ id: r.id, data: r.del ? null : JSON.parse(r.data), u: r.updated });

async function dbQuery(env, q) {
  const col = String(q.col || '');
  if (!COL_RE.test(col)) throw new Error('col');
  const args = [col];
  let sql = 'SELECT id,data,updated,del FROM docs WHERE col=?';
  if (q.since) { sql += ' AND updated>?'; args.push(String(q.since)); }
  else sql += ' AND del=0';
  for (const w of q.where || []) {
    const [f, op, v] = w;
    if (!CAMPO_RE.test(f)) throw new Error('campo');
    if (op === 'in' && Array.isArray(v)) {
      if (!v.length) return { docs: [], stamp: '' };
      sql += ` AND json_extract(data,'$.${f}') IN (${v.map(() => '?').join(',')})`; args.push(...v);
    } else if (OPS[op]) {
      if (v === null) { sql += ` AND json_extract(data,'$.${f}') IS ${op === '!=' ? 'NOT ' : ''}NULL`; }
      else { sql += ` AND json_extract(data,'$.${f}') ${OPS[op]} ?`; args.push(typeof v === 'boolean' ? (v ? 1 : 0) : v); }
    } else throw new Error('op');
  }
  if (q.orderBy && CAMPO_RE.test(q.orderBy[0])) sql += ` ORDER BY json_extract(data,'$.${q.orderBy[0]}') ${q.orderBy[1] === 'desc' ? 'DESC' : 'ASC'}`;
  else if (q.since) sql += ' ORDER BY updated';
  const lim = Math.min(Math.max(parseInt(q.limit) || 5000, 1), 20000);
  sql += ' LIMIT ' + lim;
  const { results } = await env.DB.prepare(sql).bind(...args).all();
  const stamp = (await env.DB.prepare('SELECT MAX(updated) m FROM docs WHERE col=?').bind(col).first())?.m || '';
  return { docs: results.map(fila), stamp };
}

async function dbWrite(env, op, b) {
  const col = String(b.col || ''), id = String(b.id || '');
  if (!COL_RE.test(col) || !ID_RE.test(id)) throw new Error('ruta');
  const t = ahora();
  if (op === 'delete') {
    await env.DB.prepare("INSERT INTO docs(col,id,data,updated,del) VALUES(?,?,'{}',?,1) ON CONFLICT(col,id) DO UPDATE SET data='{}',updated=excluded.updated,del=1").bind(col, id, t).run();
    return { ok: true, u: t };
  }
  const data = b.data && typeof b.data === 'object' ? b.data : {};
  if (op === 'set') {
    await env.DB.prepare('INSERT INTO docs(col,id,data,updated,del) VALUES(?,?,?,?,0) ON CONFLICT(col,id) DO UPDATE SET data=excluded.data,updated=excluded.updated,del=0').bind(col, id, JSON.stringify(data), t).run();
  } else {
    const cur = await env.DB.prepare('SELECT data,del FROM docs WHERE col=? AND id=?').bind(col, id).first();
    if (!cur || cur.del) return { ok: false, error: 'no-existe' };
    const next = combinar(JSON.parse(cur.data), data);
    await env.DB.prepare('UPDATE docs SET data=?,updated=? WHERE col=? AND id=?').bind(JSON.stringify(next), t, col, id).run();
  }
  return { ok: true, u: t };
}

/* Importa un respaldo completo: { colecciones: { nombre: [ {id, data} ] } } en tandas. */
async function importar(env, body) {
  const cols = body && body.colecciones;
  if (!cols || typeof cols !== 'object') throw new Error('formato');
  let n = 0;
  const t = ahora();
  for (const [col, docs] of Object.entries(cols)) {
    if (!COL_RE.test(col) || !Array.isArray(docs)) continue;
    for (let i = 0; i < docs.length; i += 50) {
      const lote = docs.slice(i, i + 50).filter((d) => d && ID_RE.test(String(d.id)));
      await env.DB.batch(lote.map((d) => env.DB.prepare('INSERT INTO docs(col,id,data,updated,del) VALUES(?,?,?,?,0) ON CONFLICT(col,id) DO UPDATE SET data=excluded.data,updated=excluded.updated,del=0').bind(col, String(d.id), JSON.stringify(d.data || {}), t)));
      n += lote.length;
    }
  }
  return { ok: true, importados: n };
}

/* ---------- panel del cliente ---------- */
async function panel(env, slug, vista) {
  const props = await env.DB.prepare("SELECT id,data FROM docs WHERE col='propiedades' AND del=0 AND json_extract(data,'$.panel.slug')=?").bind(slug).all();
  const p = props.results[0];
  if (!p) return null;
  const prop = { id: p.id, ...JSON.parse(p.data) };
  const ts = await env.DB.prepare("SELECT id,data FROM docs WHERE col='tareas' AND del=0 AND json_extract(data,'$.propiedadId')=?").bind(p.id).all();
  const tareas = ts.results.map((r) => ({ id: r.id, ...JSON.parse(r.data) }));
  return armarPanel(prop, tareas, vista);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    const m = path.match(/^\/api\/(seguimiento|compra)\/([a-z0-9-]+)\/?$/);
    if (m) {
      if (request.method !== 'GET') return json({ ok: false, error: 'metodo' }, 405);
      if (!claveOk(request, env)) return json({ ok: false, error: 'clave' }, 401);
      try {
        const r = await panel(env, m[2], m[1] === 'compra' ? 'comprador' : 'propietario');
        return r ? json(r) : json({ ok: false, error: 'no-encontrado' }, 404);
      } catch (e) {
        console.error(e);
        return json({ ok: false, error: 'base' }, 500);
      }
    }

    // Búsquedas de compradores (página del cliente, vía el worker de malek.com.ar, con clave)
    const mb = path.match(/^\/api\/busqueda\/([a-z0-9-]{2,40})\/?$/);
    if (mb) {
      if (!claveOk(request, env)) return json({ ok: false, error: 'clave' }, 401);
      try {
        if (request.method === 'GET') { const r = await busquedaGet(env, mb[1]); return json(r, r.ok ? 200 : 404); }
        if (request.method !== 'POST') return json({ ok: false, error: 'metodo' }, 405);
        const len = Number(request.headers.get('content-length') || 0);
        if (len > 8000) return json({ ok: false, error: 'grande' }, 413);
        let b; try { b = await request.json(); } catch { return json({ ok: false, error: 'json' }, 400); }
        const r = await busquedaPost(env, mb[1], b || {}, request.headers.get('x-cliente-ip') || '');
        const { status, ...resto } = r;
        return json(resto, status || (r.ok ? 200 : 400));
      } catch (e) {
        console.error(e);
        return json({ ok: false, error: 'base' }, 500);
      }
    }

    // Puente con el agendador de visitas (por service binding, con clave)
    if (path.startsWith('/api/agenda/')) {
      const k = (request.headers.get('x-agenda-key') || (request.headers.get('authorization') || '').replace(/^Bearer /, '')).trim();
      const clave = env.AGENDA_KEY || env.PANEL_KEY;
      if (!clave || !igual(k, clave)) return json({ ok: false, error: 'clave' }, 401);
      try {
        const mc = path.match(/^\/api\/agenda\/cliente\/(\d{1,6})$/);
        if (mc && request.method === 'GET') { const r = await agendaCliente(env, mc[1]); return json(r, r.ok ? 200 : 404); }
        if (request.method !== 'POST') return json({ ok: false, error: 'metodo' }, 405);
        let b; try { b = await request.json(); } catch { return json({ ok: false, error: 'json' }, 400); }
        const f = { '/api/agenda/visita': agendaVisita, '/api/agenda/confirmar': agendaConfirmar, '/api/agenda/cancelar': agendaCancelar, '/api/agenda/info': agendaInfo }[path];
        if (!f) return json({ ok: false, error: 'ruta' }, 404);
        const r = await f(env, b || {});
        return json(r, r.ok ? 200 : 400);
      } catch (e) {
        console.error(e);
        return json({ ok: false, error: 'base' }, 500);
      }
    }

    // Entrada directa de consultas desde n8n (servidor a servidor, con clave)
    if (path === '/api/entrada') {
      if (request.method !== 'POST') return json({ ok: false, error: 'metodo' }, 405);
      const k = (request.headers.get('x-entrada-key') || (request.headers.get('authorization') || '').replace(/^Bearer /, '')).trim();
      const clave = env.ENTRADA_KEY || env.PANEL_KEY;
      if (!clave || !igual(k, clave)) return json({ ok: false, error: 'clave' }, 401);
      let body;
      try { body = await request.json(); } catch { return json({ ok: false, error: 'json' }, 400); }
      try {
        const lista = Array.isArray(body) ? body.slice(0, 50) : [body];
        const out = [];
        for (const b of lista) out.push(await entrada(env, b || {}));
        return json(Array.isArray(body) ? { ok: true, resultados: out } : out[0], out[0] && out[0].ok === false ? 400 : 200);
      } catch (e) {
        console.error(e);
        return json({ ok: false, error: 'base' }, 500);
      }
    }

    if (path.startsWith('/api/')) {
      const u = await usuario(request, env);
      if (u.error) return json({ ok: false, error: u.error }, u.error === 'falta-configurar-access' ? 503 : 401);
      if (request.method === 'GET' && path === '/api/google/conectar') return googleConectar(env, url.origin);
      if (request.method === 'GET' && path === '/api/google/vuelta') return googleVuelta(env, request);
      if (request.method !== 'POST') return json({ ok: false, error: 'metodo' }, 405);
      let body;
      try { body = await request.json(); } catch { return json({ ok: false, error: 'json' }, 400); }
      try {
        if (path === '/api/db/query') return json({ ok: true, ...(await dbQuery(env, body)) });
        if (path === '/api/db/batch') {
          const out = [];
          for (const q of (body.queries || []).slice(0, 30)) out.push(await dbQuery(env, q));
          return json({ ok: true, results: out });
        }
        if (path === '/api/db/get') {
          const r = await env.DB.prepare('SELECT id,data,updated,del FROM docs WHERE col=? AND id=?').bind(String(body.col), String(body.id)).first();
          return json({ ok: true, doc: r && !r.del ? fila(r) : null });
        }
        const w = path.match(/^\/api\/db\/(set|update|delete)$/);
        if (w) { const r = await dbWrite(env, w[1], body); return json(r, r.ok ? 200 : 404); }
        if (path === '/api/importar') return json(await importar(env, body));
        if (path === '/api/busquedas/lista') return json(await busquedasLista(env));
        if (path === '/api/busquedas/sumar') { const r = await busquedaSumar(env, body); return json(r, r.ok ? 200 : 400); }
        if (path === '/api/busquedas/leer') { const r = await leerAviso(env, body); return json(r, r.ok ? 200 : 502); }
        if (path === '/api/yo') return json({ ok: true, email: u.email });
        if (path === '/api/google/estado') return json({ ok: true, conectado: !!(await secretoLeer(env, 'google_refresh')), configurado: !!env.GOOGLE_CLIENT_ID, notion: !!env.NOTION_TOKEN });
        if (path === '/api/mcp') {
          const srv = String(body.server || '');
          try {
            const payload = srv === 'Google Calendar' ? await googleHerramienta(env, body.tool, body.input)
              : srv === 'Notion' ? await notionHerramienta(env, body.tool, body.input)
              : null;
            if (payload === null) return json({ ok: false, code: 'server_not_connected' });
            return json({ ok: true, payload });
          } catch (e) {
            if (e.code) return json({ ok: false, code: e.code, message: e.message });
            throw e;
          }
        }
      } catch (e) {
        console.error(e);
        return json({ ok: false, error: String(e.message || e) }, 400);
      }
      return json({ ok: false, error: 'ruta' }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};

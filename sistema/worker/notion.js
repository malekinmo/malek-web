// Lectura de Notion para el Sistema Malek (solo lectura).
// Imita las respuestas del conector de Claude para las consultas que usa la app:
//   · filas de Compradores y Leads Meta creadas desde una fecha
//   · el título de una página
//   · el ID numérico de Compradores (máximo y por página)
// Requiere NOTION_TOKEN y que esas bases estén compartidas con la integración.
import { ErrorHerramienta } from './google.js';

const V = '2025-09-03';
const idDe = (s) => ((s || '').match(/[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}/i) || [''])[0].replace(/-/g, '');
const urlDe = (id) => 'https://app.notion.com/p/' + id.replace(/-/g, '');

async function n(env, method, path, body) {
  if (!env.NOTION_TOKEN) throw new ErrorHerramienta('notion_sin_token');
  const r = await fetch('https://api.notion.com/v1' + path, {
    method, headers: { authorization: 'Bearer ' + env.NOTION_TOKEN, 'Notion-Version': V, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) throw new ErrorHerramienta('notion_sin_token');
  if (r.status === 404) throw new ErrorHerramienta('tool_error', 'Notion: la base o la página no está compartida con la integración');
  if (!r.ok) throw new ErrorHerramienta('upstream_error', (await r.text()).slice(0, 200));
  return r.json();
}

const plano = (arr) => (arr || []).map((t) => t.plain_text).join('');
function valor(p) {
  switch (p.type) {
    case 'title': return plano(p.title);
    case 'rich_text': return plano(p.rich_text);
    case 'select': return p.select ? p.select.name : null;
    case 'status': return p.status ? p.status.name : null;
    case 'multi_select': return JSON.stringify((p.multi_select || []).map((x) => x.name));
    case 'relation': return JSON.stringify((p.relation || []).map((x) => urlDe(x.id)));
    case 'people': return JSON.stringify((p.people || []).map((x) => x.name || x.id));
    case 'number': return p.number;
    case 'checkbox': return p.checkbox ? '__YES__' : '__NO__';
    case 'url': return p.url;
    case 'email': return p.email;
    case 'phone_number': return p.phone_number;
    case 'created_time': return p.created_time;
    case 'last_edited_time': return p.last_edited_time;
    case 'unique_id': return p.unique_id ? p.unique_id.number : null;
    case 'formula': { const f = p.formula || {}; return f[f.type] ?? null; }
    case 'rollup': { const r = p.rollup || {}; return r.type === 'number' ? r.number : r.type === 'date' ? r.date?.start : null; }
    default: return null;
  }
}
function fila(page) {
  const row = { url: urlDe(page.id), createdTime: page.created_time };
  for (const [k, p] of Object.entries(page.properties || {})) {
    if (p.type === 'date') {
      row['date:' + k + ':start'] = p.date ? p.date.start : null;
      row['date:' + k + ':end'] = p.date ? p.date.end : null;
    } else row[k] = valor(p);
  }
  return row;
}

// filtro del conector → filtro de la API (alcanza para "creado desde")
function filtro(f) {
  if (!f) return undefined;
  if (f.type === 'group') {
    const l = (f.filters || []).map(filtro).filter(Boolean);
    if (!l.length) return undefined;
    return l.length === 1 ? l[0] : { [f.operator === 'or' ? 'or' : 'and']: l };
  }
  if (f.type === 'property' && f.propertyType === 'created_time') {
    const op = { date_is_on_or_after: 'on_or_after', date_is_after: 'after', date_is_before: 'before', date_is_on_or_before: 'on_or_before', date_is: 'equals' }[f.operator];
    const v = f.value && f.value.value;
    if (op && v) return { timestamp: 'created_time', created_time: { [op]: v } };
  }
  return undefined;
}

async function filas(env, data) {
  const ds = idDe(data.data_source_url);
  const body = { page_size: Math.min(data.limit || 100, 100) };
  const f = filtro(data.filter);
  if (f) body.filter = f;
  if (data.start_cursor) body.start_cursor = String(data.start_cursor);
  if (data.sort && data.sort[0]) {
    const s = data.sort[0];
    body.sorts = [/creaci[oó]n|created/i.test(s.property) ? { timestamp: 'created_time', direction: s.direction || 'ascending' } : { property: s.property, direction: s.direction || 'ascending' }];
  }
  const r = await n(env, 'POST', `/data_sources/${ds}/query`, body);
  return { results: (r.results || []).map(fila), has_more: !!r.has_more, next_cursor: r.next_cursor || null };
}

// SQL: solo las dos consultas de la numeración de compradores
async function sql(env, data) {
  const q = String(data.query || '');
  const ds = idDe((data.data_source_urls || [])[0] || q);
  const prop = (q.match(/"userDefined:([^"]+)"/) || [])[1] || 'ID';
  const num = (page) => { const p = (page.properties || {})[prop]; return p ? valor(p) : null; };
  if (/MAX\(/i.test(q)) {
    const r = await n(env, 'POST', `/data_sources/${ds}/query`, { page_size: 1, sorts: [{ property: prop, direction: 'descending' }] });
    return { results: [{ m: r.results && r.results[0] ? num(r.results[0]) : null }] };
  }
  const urls = [...q.matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((u) => idDe(u)).slice(0, 40);
  if (/WHERE\s+url\s+IN/i.test(q) && urls.length) {
    const out = [];
    for (const u of urls) {
      try { const p = await n(env, 'GET', '/pages/' + idDe(u)); out.push({ url: urlDe(p.id), n: num(p) }); } catch (e) { if (e.code !== 'tool_error') throw e; }
    }
    return { results: out };
  }
  throw new ErrorHerramienta('tool_error', 'consulta no soportada en la versión web');
}

export async function notionHerramienta(env, tool, input = {}) {
  if (tool === 'notion-fetch') {
    const p = await n(env, 'GET', '/pages/' + idDe(input.id));
    const t = Object.values(p.properties || {}).find((x) => x.type === 'title');
    return { title: t ? plano(t.title) : '', url: urlDe(p.id) };
  }
  if (tool === 'notion-query-data-sources') {
    const d = input.data || {};
    return d.query ? sql(env, d) : filas(env, d);
  }
  throw new ErrorHerramienta('tool_error', 'herramienta desconocida');
}

// Búsquedas de compradores: la página del cliente (malek.com.ar/busqueda/?c=<slug>).
//   GET  /api/busqueda/<slug>  → criterios, opciones (sin url ni nota privada) y respuestas del cliente
//   POST /api/busqueda/<slug>  → { opcionId, estado?, motivos?, comentarioPre?, puntaje?, comentarioPost?, sigue? }
// Las llama el worker de malek.com.ar con la clave del panel (PANEL_KEY).
import { todos, poner, registrar, hoyBA } from './entrada.js';

const ESTADOS = ['gusta', 'visita', 'descarto'];
const VISIBLES = ['id', 'titulo', 'zona', 'usd', 'expensas', 'm2Tot', 'm2Cub', 'antiguedad', 'ubicacion', 'descripcion',
  'aTenerEnCuenta', 'fotos', 'estadoAviso', 'visitada', 'fechaVisita', 'ambientes', 'dormitorios', 'banos', 'cochera',
  'visitaFecha', 'visitaHora', 'comentarioJaco', 'alquilerEstimado'];
const sinId = ({ id, ...resto }) => resto;
const texto = (v, max) => String(v == null ? '' : v).replace(/\s+$/g, '').slice(0, max);

// límite de pedidos por minuto (por cliente y búsqueda, en memoria del worker)
const VENTANA = new Map();
function limite(clave, max = 30) {
  const ahora = Date.now();
  const l = (VENTANA.get(clave) || []).filter((t) => ahora - t < 60e3);
  if (l.length >= max) { VENTANA.set(clave, l); return false; }
  l.push(ahora); VENTANA.set(clave, l);
  if (VENTANA.size > 5000) VENTANA.clear();
  return true;
}

async function buscar(env, slug) {
  const ops = await todos(env, 'oportunidades');
  return ops.find((o) => o.tipo === 'busqueda' && o.busqueda && o.busqueda.slug === slug && !o.borrada) || null;
}

function publica(o, persona) {
  const b = o.busqueda || {};
  const opciones = (b.opciones || []).filter((x) => !x.oculta).map((x) => {
    const v = {};
    for (const k of VISIBLES) if (x[k] !== undefined) v[k] = x[k];
    return v;
  });
  const ids = new Set(opciones.map((x) => String(x.id)));
  const respuestas = {};
  for (const [k, r] of Object.entries(b.respuestas || {})) if (ids.has(k)) respuestas[k] = r;
  return {
    ok: true,
    nombre: String((persona && persona.nombre) || '').trim().split(/\s+/)[0] || '',
    criterios: b.criterios || {},
    opciones,
    respuestas,
    ranking: (b.ranking || []).map(String).filter((k) => ids.has(k)),
    actualizado: o.actualizado || null,
  };
}

export async function busquedaGet(env, slug) {
  const o = await buscar(env, slug);
  if (!o) return { ok: false, error: 'no-encontrada' };
  const r = o.personaId ? await env.DB.prepare("SELECT data FROM docs WHERE col='personas' AND id=? AND del=0").bind(o.personaId).first() : null;
  return publica(o, r ? JSON.parse(r.data) : null);
}

export async function busquedaPost(env, slug, b, ip) {
  if (!limite(slug + '|' + (ip || '?'))) return { ok: false, error: 'muchos-pedidos', status: 429 };
  const o = await buscar(env, slug);
  if (!o) return { ok: false, error: 'no-encontrada', status: 404 };
  const bq = o.busqueda;
  // orden de favoritas del cliente: lista de ids, la primera es la que más le gusta
  if (Array.isArray(b.ranking) && !b.opcionId) {
    const validas = new Set((bq.opciones || []).filter((x) => !x.oculta).map((x) => String(x.id)));
    const ranking = [...new Set(b.ranking.map(String))].filter((k) => validas.has(k)).slice(0, 40);
    if (JSON.stringify(ranking) === JSON.stringify(bq.ranking || [])) return { ok: true, sinCambios: true, ranking };
    await guardarCambio(env, o, { ...bq, ranking }, 'ordenó sus favoritas', '');
    return { ok: true, ranking };
  }
  const id = String(b.opcionId || '');
  const op = (bq.opciones || []).find((x) => String(x.id) === id && !x.oculta);
  if (!op) return { ok: false, error: 'opcion', status: 400 };

  const prev = (bq.respuestas || {})[id] || {};
  const r = { ...prev };
  const cambios = [];
  if ('estado' in b) {
    const e = b.estado == null || b.estado === '' ? null : String(b.estado);
    if (e !== null && !ESTADOS.includes(e)) return { ok: false, error: 'estado', status: 400 };
    if (e !== prev.estado) cambios.push(e === 'gusta' ? 'marcó que le gusta' : e === 'visita' ? 'marcó para visitar' : e === 'descarto' ? 'descartó' : 'quitó su marca de');
    r.estado = e;
  }
  if ('motivos' in b) {
    if (!Array.isArray(b.motivos)) return { ok: false, error: 'motivos', status: 400 };
    r.motivos = b.motivos.slice(0, 10).map((m) => texto(m, 80)).filter(Boolean);
    if (JSON.stringify(r.motivos) !== JSON.stringify(prev.motivos || [])) cambios.push('anotó motivos en');
  }
  if ('comentarioPre' in b) {
    r.comentarioPre = texto(b.comentarioPre, 1500);
    if (r.comentarioPre !== (prev.comentarioPre || '')) cambios.push('comentó');
  }
  if ('puntaje' in b) {
    if (!op.visitada) return { ok: false, error: 'no-visitada', status: 400 };
    const p = b.puntaje == null || b.puntaje === '' ? null : Number(b.puntaje);
    if (p !== null && !(Number.isInteger(p) && p >= 1 && p <= 5)) return { ok: false, error: 'puntaje', status: 400 };
    if (p !== (prev.puntaje ?? null)) cambios.push('puntuó con ' + p + '/5');
    r.puntaje = p;
  }
  if ('comentarioPost' in b) {
    if (!op.visitada) return { ok: false, error: 'no-visitada', status: 400 };
    r.comentarioPost = texto(b.comentarioPost, 1500);
    if (r.comentarioPost !== (prev.comentarioPost || '')) cambios.push('comentó la visita a');
  }
  if ('sigue' in b) {
    if (!op.visitada) return { ok: false, error: 'no-visitada', status: 400 };
    const s = b.sigue === true || b.sigue === 'si' ? true : b.sigue === false || b.sigue === 'no' ? false : null;
    if (s !== (prev.sigue ?? null)) cambios.push(s === true ? 'dijo que sigue en carrera' : s === false ? 'sacó de carrera' : 'quitó si sigue en carrera');
    r.sigue = s;
  }
  if ('pedidoVisita' in b) {
    r.pedidoVisita = texto(b.pedidoVisita, 300);
    if (r.pedidoVisita !== (prev.pedidoVisita || '')) cambios.push(r.pedidoVisita ? 'pidió visita (' + r.pedidoVisita + ') para' : 'borró su pedido de visita de');
  }
  if ('confirmaVisita' in b) {
    if (!op.visitaFecha) return { ok: false, error: 'sin-visita', status: 400 };
    const c = b.confirmaVisita == null || b.confirmaVisita === '' ? null : String(b.confirmaVisita);
    if (c !== null && !['si', 'cambiar'].includes(c)) return { ok: false, error: 'confirma', status: 400 };
    const nota = texto(b.cambioVisita, 300);
    if (c !== (prev.confirmaVisita ?? null) || prev.confirmaFecha !== op.visitaFecha || nota !== (prev.cambioVisita || ''))
      cambios.push(c === 'si' ? 'confirmó la visita a' : c === 'cambiar' ? 'pidió cambiar la visita' + (nota ? ' (' + nota + ')' : '') + ' a' : 'quitó su confirmación de visita a');
    r.confirmaVisita = c;
    r.confirmaFecha = c ? op.visitaFecha + (op.visitaHora ? ' ' + op.visitaHora : '') : null;
    r.cambioVisita = c === 'cambiar' ? nota : '';
  }
  if (!cambios.length) return { ok: true, sinCambios: true, respuesta: prev };

  r.ts = new Date().toISOString();
  await guardarCambio(env, o, { ...bq, respuestas: { ...(bq.respuestas || {}), [id]: r } }, cambios.join(', '), op.titulo || op.zona || 'una opción');
  return { ok: true, respuesta: r };
}

// guarda la búsqueda, pasa el próximo contacto a hoy y anota el cambio en el registro
async function guardarCambio(env, o, bq, que, titulo) {
  const hoy = hoyBA();
  const prevTs = new Date().toISOString();
  await poner(env, 'oportunidades', o.id, {
    ...sinId(o),
    busqueda: { ...bq, cambiosSinVer: (o.busqueda.cambiosSinVer || 0) + 1, ultimoCambioTs: prevTs },
    fecha: hoy, proximo: 'Revisar cambios en la búsqueda', esperaTercero: false, actualizado: hoy,
  });
  const per = o.personaId ? await env.DB.prepare("SELECT data FROM docs WHERE col='personas' AND id=? AND del=0").bind(o.personaId).first() : null;
  const nom = per ? String(JSON.parse(per.data).nombre || '').trim().split(/\s+/)[0] : 'El cliente';
  await registrar(env, 'busqueda', `${nom || 'El cliente'} ${que}${titulo ? ': ' + titulo : ''}`, { oportunidadId: o.id, personaId: o.personaId || null });
}

// ---------- Sumar avisos desde el botón "Sumar a Malek" (sistema.malek.com.ar/sumar.html) ----------
// Rutas con sesión de Cloudflare Access:
//   POST /api/busquedas/lista  → búsquedas para elegir
//   POST /api/busquedas/sumar  → { oportunidadId, opcion } suma o actualiza una opción por su id
//   POST /api/busquedas/leer   → { url } trae el HTML del aviso, para cuando se pega el link

export async function busquedasLista(env) {
  const ops = (await todos(env, 'oportunidades')).filter((o) => o.tipo === 'busqueda' && o.busqueda && !o.borrada);
  const per = new Map((await todos(env, 'personas')).map((p) => [p.id, p]));
  const lista = ops.map((o) => ({
    id: o.id,
    nombre: String((per.get(o.personaId) || {}).nombre || o.busqueda.slug || 'Sin nombre').trim(),
    slug: o.busqueda.slug || '',
    opciones: (o.busqueda.opciones || []).length,
    activa: !['ganada', 'perdida', 'pausa'].includes(o.estado),
    actualizado: o.actualizado || '',
  }));
  lista.sort((a, b) => (b.activa - a.activa) || String(b.actualizado).localeCompare(String(a.actualizado)));
  return { ok: true, busquedas: lista };
}

const CAMPOS = ['titulo', 'zona', 'usd', 'expensas', 'm2Tot', 'm2Cub', 'antiguedad', 'ubicacion', 'descripcion', 'aTenerEnCuenta',
  'fotos', 'ambientes', 'dormitorios', 'banos', 'cochera', 'url', 'portal', 'notaPrivada'];

function limpiarOpcion(x) {
  const id = texto(x.id, 80).replace(/[^\w-]/g, '');
  if (!id) return null;
  const o = { id };
  for (const k of CAMPOS) {
    const v = x[k];
    if (v === undefined || v === null || v === '') continue;
    if (k === 'fotos') {
      if (v && Array.isArray(v.ids) && typeof v.path === 'string') o.fotos = { path: texto(v.path, 80), ids: v.ids.slice(0, 60).map((s) => texto(s, 40)) };
      else if (v && Array.isArray(v.urls)) o.fotos = { urls: v.urls.filter((u) => /^https:\/\//.test(String(u))).slice(0, 60).map((u) => texto(u, 400)) };
      continue;
    }
    if (k === 'cochera') { o.cochera = !!v; continue; }
    if (['usd', 'expensas', 'm2Tot', 'm2Cub', 'ambientes', 'dormitorios', 'banos'].includes(k)) {
      const n = Number(v);
      if (Number.isFinite(n)) o[k] = n; else o[k] = texto(v, 40);
      continue;
    }
    if (k === 'url' && !/^https:\/\//.test(String(v))) continue;
    o[k] = texto(v, k === 'descripcion' ? 2500 : 300);
  }
  if (!o.titulo) return null;
  return o;
}

export async function busquedaSumar(env, b) {
  const ops = await todos(env, 'oportunidades');
  const o = ops.find((x) => x.id === String(b.oportunidadId || '') && x.tipo === 'busqueda' && x.busqueda && !x.borrada);
  if (!o) return { ok: false, error: 'busqueda' };
  const x = limpiarOpcion(b.opcion || {});
  if (!x) return { ok: false, error: 'opcion' };
  const bq = o.busqueda;
  const lista = (bq.opciones || []).slice();
  const i = lista.findIndex((y) => String(y.id) === x.id);
  let nueva;
  if (i >= 0) {
    const v = lista[i];
    lista[i] = { ...v, ...x, visitada: v.visitada, fechaVisita: v.fechaVisita, notaPrivada: v.notaPrivada || x.notaPrivada || '', estadoAviso: v.estadoAviso || 'activa' };
    nueva = false;
  } else {
    lista.push({ estadoAviso: 'activa', visitada: false, fechaVisita: null, notaPrivada: '', ...x });
    nueva = true;
  }
  await poner(env, 'oportunidades', o.id, { ...sinId(o), busqueda: { ...bq, opciones: lista }, actualizado: hoyBA() });
  await registrar(env, 'nota', `Búsqueda: ${nueva ? 'sumé' : 'actualicé'} la opción ${x.titulo}${x.portal ? ' (' + x.portal + ')' : ''}`, { oportunidadId: o.id, personaId: o.personaId || null });
  return { ok: true, nueva, total: lista.length, slug: bq.slug || '' };
}

const PORTALES = /(^|\.)(zonaprop\.com\.ar|remax\.com\.ar|argenprop\.com|mercadolibre\.com\.ar|properati\.com\.ar)$/;

export async function leerAviso(env, b) {
  let u;
  try { u = new URL(String(b.url || '')); } catch { return { ok: false, error: 'link' }; }
  if (u.protocol !== 'https:' || !PORTALES.test(u.hostname)) return { ok: false, error: 'portal' };
  let r;
  try {
    r = await fetch(u.toString(), { redirect: 'follow', headers: {
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      'accept': 'text/html', 'accept-language': 'es-AR,es;q=0.9' } });
  } catch { return { ok: false, error: 'bloqueado' }; }
  if (!r.ok) return { ok: false, error: 'bloqueado', status: r.status };
  const html = await r.text();
  if (html.length < 5000) return { ok: false, error: 'bloqueado' };
  return { ok: true, url: r.url || u.toString(), html: html.slice(0, 4e6) };
}

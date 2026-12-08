// Entrada directa de consultas al Sistema Malek (para n8n u otro servidor).
// POST /api/entrada  · encabezado x-entrada-key (ENTRADA_KEY, o PANEL_KEY si no hay ENTRADA_KEY)
// Cuerpo JSON:
//   nombre, telefono, mail, fuente (zonaprop | mercadolibre | argenprop | web | ads | otra),
//   propiedad (dirección o título del aviso), mensaje, tipo (compra | venta; por defecto compra),
//   externoId (opcional: id del mail, evita cargar dos veces el mismo envío), notion (url de la página, si también se cargó ahí)
// Respuesta: { ok, resultado: 'nueva' | 'actualizada' | 'repetida', oportunidadId, personaId, num }

export const hoyBA = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
export const uid = (p) => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// teléfono normalizado: sin país, sin 9 de celular, sin 0 ni 15 (11 15 1234-5678 = 11 1234-5678)
const telNorm = (t) => {
  let d = String(t || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('54')) d = d.slice(2);
  if (d.startsWith('9') && d.length >= 11) d = d.slice(1);
  if (d.startsWith('0')) d = d.slice(1);
  // 15 después de la característica (2 a 4 dígitos) cuando sobran dos dígitos
  if (d.length === 12) { for (const k of [2, 3, 4]) { if (d.slice(k, k + 2) === '15') { d = d.slice(0, k) + d.slice(k + 2); break; } } }
  if (d.length === 10 && d.startsWith('15')) d = d.slice(2);
  return d;
};
// mismo número: iguales, o uno sin característica termina igual que el otro (mínimo 7 dígitos)
export const mismoTel = (a, b) => {
  const x = telNorm(a), y = telNorm(b);
  if (x.length < 7 || y.length < 7) return false;
  if (x === y) return true;
  const [c, l] = x.length < y.length ? [x, y] : [y, x];
  return l.length - c.length <= 4 && l.endsWith(c);
};
export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^av(enida)?\.?\s+/, '').replace(/[^a-z0-9]/g, '');
const FUENTES = { zonaprop: 'zonaprop', mercadolibre: 'mercadolibre', 'mercado libre': 'mercadolibre', ml: 'mercadolibre', argenprop: 'argenprop', web: 'web', 'malek.com.ar': 'web', meta: 'ads', ads: 'ads', facebook: 'ads', instagram: 'ads' };
const NOMBRE_FUENTE = { zonaprop: 'Zonaprop', mercadolibre: 'Mercado Libre', argenprop: 'Argenprop', web: 'malek.com.ar', ads: 'Publicidad (Meta)', otra: 'otra fuente' };

export async function todos(env, col) {
  const { results } = await env.DB.prepare('SELECT id,data FROM docs WHERE col=? AND del=0').bind(col).all();
  return results.map((r) => ({ id: r.id, ...JSON.parse(r.data) }));
}
export async function poner(env, col, id, data) {
  await env.DB.prepare('INSERT INTO docs(col,id,data,updated,del) VALUES(?,?,?,?,0) ON CONFLICT(col,id) DO UPDATE SET data=excluded.data,updated=excluded.updated,del=0')
    .bind(col, id, JSON.stringify(data), new Date().toISOString()).run();
}
export async function registrar(env, tipo, texto, refs) {
  await poner(env, 'registro', uid('r'), { ts: new Date().toISOString(), dia: hoyBA(), tipo, texto, ...refs });
}

export async function entrada(env, b) {
  const tipo = b.tipo === 'venta' ? 'venta' : 'compra';
  const nombre = String(b.nombre || '').trim().slice(0, 120) || 'Sin nombre';
  const tel = String(b.telefono || b.tel || '').trim().slice(0, 40);
  const mail = String(b.mail || b.email || '').trim().slice(0, 120);
  const fuente = FUENTES[String(b.fuente || '').toLowerCase().trim()] || (tipo === 'venta' ? 'ads' : 'otra');
  const propTxt = String(b.propiedad || '').trim().slice(0, 160);
  const mensaje = String(b.mensaje || '').replace(/\s+/g, ' ').trim().slice(0, 1500);
  const externoId = String(b.externoId || '').trim().slice(0, 200);
  const notion = String(b.notion || '').trim().slice(0, 300);
  if (!tel && !mail) return { ok: false, error: 'falta-telefono-o-mail' };

  const ops = await todos(env, 'oportunidades');
  if (externoId) {
    const rep = ops.find((o) => o.externoId === externoId || (o.externos || []).includes(externoId));
    if (rep) return { ok: true, resultado: 'repetida', oportunidadId: rep.id, personaId: rep.personaId, num: rep.num || null };
  }

  // la propiedad: por dirección, en cualquiera de los dos sentidos
  const props = await todos(env, 'propiedades');
  const pn = norm(propTxt);
  const pr = pn.length >= 5 ? props.find((p) => { const d = norm(p.direccion); return d.length >= 5 && (pn.includes(d) || d.includes(pn)); }) : null;
  const prop = pr ? pr.direccion : propTxt;

  // la persona: por teléfono o por mail
  const personas = await todos(env, 'personas');
  let per = (tel && personas.find((p) => mismoTel(p.tel, tel) || mismoTel(p.tel2, tel))) ||
    (mail && personas.find((p) => (p.email || '').toLowerCase() === mail.toLowerCase())) || null;
  const hoy = hoyBA();

  // ya tiene una consulta abierta del mismo tipo: se suma ahí
  const abierta = per && ops.find((o) => o.personaId === per.id && o.tipo === tipo && !['ganada', 'perdida'].includes(o.estado));
  if (abierta) {
    const extra = { actualizado: hoy };
    if (abierta.estado === 'pausa') { extra.estado = 'activa'; extra.fecha = hoy; }
    if (notion && abierta.notion !== notion) extra.notionOtras = [...(abierta.notionOtras || []), notion];
    if (externoId) extra.externos = [...(abierta.externos || []), externoId].slice(-30);
    await poner(env, 'oportunidades', abierta.id, { ...abierta, ...extra, id: undefined });
    await registrar(env, 'nota', 'Volvió a consultar' + (prop ? ' por ' + prop : '') + ' (' + (NOMBRE_FUENTE[fuente] || fuente) + ')' + (mensaje ? ': ' + mensaje : ''), { oportunidadId: abierta.id, personaId: per.id });
    return { ok: true, resultado: 'actualizada', oportunidadId: abierta.id, personaId: per.id, num: abierta.num || null };
  }

  if (!per) {
    per = { id: uid('p') };
    await poner(env, 'personas', per.id, { nombre, tel, tel2: '', email: mail, vinculo: 'contacto', tipo: 'transaccional', frecuencia: 90, ultimo: hoy, notas: '', creado: hoy });
  } else if (!per.email && mail) {
    const { id, ...resto } = per;
    await poner(env, 'personas', id, { ...resto, email: mail });
  }

  // número de comprador: sigue la numeración (la de Notion y la del sistema)
  let num = null;
  if (tipo === 'compra') {
    const cfgRow = await env.DB.prepare("SELECT data FROM docs WHERE col='config' AND id='numeracion' AND del=0").first();
    const cfg = cfgRow ? JSON.parse(cfgRow.data) : {};
    const max = ops.reduce((m, o) => (typeof o.num === 'number' && o.num > m ? o.num : m), 0);
    num = Math.max(max, cfg.ultimo || 0) + 1;
    await poner(env, 'config', 'numeracion', { ...cfg, ultimo: num });
  }

  const oid = uid('o');
  const op = tipo === 'compra'
    ? { personaId: per.id, tipo, etapa: 'nuevo', estado: 'activa', motivo: 'no_se', traba: 'no_se', paso: 0, fuente,
        propiedadId: pr ? pr.id : null, propiedadTxt: prop, proximo: 'E1 · Primer mensaje', fecha: hoy, esperaTercero: false,
        notas: '', feedback: mensaje ? 'Consulta: ' + mensaje : '', intentos: 0, creado: hoy, actualizado: hoy, ultimoContacto: null,
        num, numDe: 'sistema', turno: 'yo' }
    : { personaId: per.id, tipo, etapa: 'marketing', estado: 'activa', motivo: 'no_se', traba: 'no_se', paso: 0, fuente,
        propiedadId: null, propiedadTxt: prop, proximo: '', fecha: hoy, esperaTercero: false, notas: '',
        feedback: mensaje ? 'Consulta: ' + mensaje : '', intentos: 0, creado: hoy, actualizado: hoy, ultimoContacto: null, turno: 'yo' };
  if (externoId) op.externoId = externoId;
  if (notion) op.notion = notion;
  await poner(env, 'oportunidades', oid, op);
  await registrar(env, 'nueva', (tipo === 'compra' ? 'Consulta de ' : 'Lead de ') + (NOMBRE_FUENTE[fuente] || fuente) + (prop ? ' por ' + prop : ''), { oportunidadId: oid, personaId: per.id, fuente, canal: fuente });
  return { ok: true, resultado: 'nueva', oportunidadId: oid, personaId: per.id, num };
}

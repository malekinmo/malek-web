// Puente con el agendador de visitas (visitas.malek.com.ar).
// Reemplaza lo que el agendador leía y escribía en Notion: compradores por código y reuniones.
// Rutas (servidor a servidor, encabezado x-agenda-key = AGENDA_KEY o PANEL_KEY):
//   GET  /api/agenda/cliente/<num>   → datos del comprador para la página de reserva
//   POST /api/agenda/visita          → { num?, nombre?, telefono?, fecha, hora, direccion } crea la muestra
//   POST /api/agenda/confirmar       → { id, intake? }  confirma la muestra y pasa a etapa Muestra
//   POST /api/agenda/cancelar        → { id }           cancela; si estaba en Muestra vuelve a Coordinar
//   POST /api/agenda/info            → { num, valor }   guarda la calificación del cuestionario
import { todos, poner, registrar, hoyBA, uid, norm, entrada } from './entrada.js';

const ETAPAS = { nuevo: 'Nuevo', calificar: 'Calificar', coordinar: 'Coordinar', muestra: 'Muestra', seguimiento: 'Seguimiento', oferta: 'Oferta', reserva: 'Reserva', refuerzo: 'Refuerzo' };
const abierta = (o) => !['ganada', 'perdida'].includes(o.estado);
const fmtDia = (f) => { const [y, m, d] = f.split('-'); return `${d}/${m}`; };

async function uno(env, col, id) {
  const r = await env.DB.prepare('SELECT data FROM docs WHERE col=? AND id=? AND del=0').bind(col, id).first();
  return r ? { id, ...JSON.parse(r.data) } : null;
}
const sinId = ({ id, ...resto }) => resto;

async function opPorNum(env, num) {
  const n = Number(num);
  if (!Number.isInteger(n)) return null;
  const ops = (await todos(env, 'oportunidades')).filter((o) => o.tipo === 'compra' && o.num === n);
  return ops.find(abierta) || ops[0] || null;
}

export async function agendaCliente(env, num) {
  const o = await opPorNum(env, num);
  if (!o) return { ok: false, error: 'no-encontrado' };
  const p = (o.personaId && (await uno(env, 'personas', o.personaId))) || {};
  const pr = o.propiedadId ? await uno(env, 'propiedades', o.propiedadId) : null;
  const vis = (await todos(env, 'visitas')).filter((v) => v.oportunidadId === o.id);
  const hoy = hoyBA();
  const prox = vis.filter((v) => v.tipo === 'muestra' && v.fecha >= hoy && !['cancelada', 'hecha'].includes(v.estado))
    .sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')))[0];
  const visito = vis.some((v) => v.tipo === 'muestra' && v.estado === 'hecha') || ['seguimiento', 'oferta', 'reserva', 'refuerzo'].includes(o.etapa) || o.estado === 'ganada';
  return {
    ok: true,
    cliente: {
      num: o.num, nombre: p.nombre || '', mail: p.email || '', tel: p.tel || '',
      etapa: ETAPAS[o.etapa] || o.etapa || '', visito,
      propiedad: pr ? { direccion: pr.direccion || '', notion: pr.notion || pr.notionUrl || '' } : (o.propiedadTxt ? { direccion: o.propiedadTxt, notion: '' } : null),
      proxima: prox ? { id: prox.id, fecha: prox.fecha, hora: prox.hora || '' } : null,
    },
  };
}

export async function agendaVisita(env, b) {
  const fecha = String(b.fecha || ''), hora = String(b.hora || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{1,2}:\d{2}$/.test(hora)) return { ok: false, error: 'fecha-hora' };
  const direccion = String(b.direccion || '').slice(0, 160);
  let o = b.num ? await opPorNum(env, b.num) : null;
  if (!o) {
    if (!b.telefono && !b.mail) return { ok: false, error: 'sin-cliente' };
    const r = await entrada(env, { nombre: b.nombre, telefono: b.telefono, mail: b.mail, fuente: 'web', propiedad: direccion, mensaje: 'Agendó una visita desde el link' });
    if (!r.ok) return r;
    o = await uno(env, 'oportunidades', r.oportunidadId);
  }
  const props = await todos(env, 'propiedades');
  const dn = norm(direccion);
  const pr = (o.propiedadId && props.find((p) => p.id === o.propiedadId && dn && (norm(p.direccion).includes(dn) || dn.includes(norm(p.direccion))))) ||
    (dn.length >= 5 && props.find((p) => { const d = norm(p.direccion); return d.length >= 5 && (d.includes(dn) || dn.includes(d)); })) || null;
  const id = uid('v');
  await poner(env, 'visitas', id, {
    tipo: 'muestra', fecha, hora, estado: 'a_confirmar', personaId: o.personaId || null, oportunidadId: o.id,
    propiedadId: pr ? pr.id : (o.propiedadId || null), notas: 'Agendada por el cliente desde visitas.malek.com.ar', devolucion: '',
    origen: 'agendador', creado: hoyBA(),
  });
  await registrar(env, 'agenda', 'Muestra agendada por el cliente · ' + fmtDia(fecha) + ' ' + hora + (pr ? ' · ' + pr.direccion : ''), { oportunidadId: o.id, personaId: o.personaId || null, propiedadId: pr ? pr.id : null });
  return { ok: true, id, num: o.num || null };
}

export async function agendaConfirmar(env, b) {
  const v = await uno(env, 'visitas', String(b.id || ''));
  if (!v) return { ok: false, error: 'no-encontrada' };
  await poner(env, 'visitas', v.id, { ...sinId(v), estado: 'confirmada' });
  const o = v.oportunidadId && (await uno(env, 'oportunidades', v.oportunidadId));
  if (o) {
    const extra = { etapa: ['nuevo', 'calificar', 'coordinar'].includes(o.etapa) || !o.etapa ? 'muestra' : o.etapa,
      fecha: v.fecha, proximo: 'Muestra · ' + fmtDia(v.fecha) + ' ' + v.hora, esperaTercero: false, actualizado: hoyBA() };
    if (b.intake && typeof b.intake === 'object') extra.calificacion = { ...(o.calificacion || {}), ...b.intake, dia: hoyBA() };
    await poner(env, 'oportunidades', o.id, { ...sinId(o), ...extra });
  }
  const i = b.intake || {};
  const cal = [i.ventaPrevia && 'venta previa: ' + i.ventaPrevia, i.credito && 'crédito: ' + i.credito, i.presupuesto && 'presupuesto: ' + i.presupuesto].filter(Boolean).join(' · ');
  await registrar(env, 'agenda', 'El cliente confirmó la muestra del ' + fmtDia(v.fecha) + ' ' + v.hora + (cal ? ' (' + cal + ')' : ''), { oportunidadId: v.oportunidadId || null, personaId: v.personaId || null, propiedadId: v.propiedadId || null });
  return { ok: true };
}

export async function agendaCancelar(env, b) {
  const v = await uno(env, 'visitas', String(b.id || ''));
  if (!v) return { ok: true };
  if (v.estado === 'cancelada') return { ok: true };
  await poner(env, 'visitas', v.id, { ...sinId(v), estado: 'cancelada' });
  const o = v.oportunidadId && (await uno(env, 'oportunidades', v.oportunidadId));
  if (o && o.etapa === 'muestra') await poner(env, 'oportunidades', o.id, { ...sinId(o), etapa: 'coordinar', proximo: 'Coordinar otra visita', fecha: hoyBA(), actualizado: hoyBA() });
  await registrar(env, 'agenda', 'El cliente canceló la muestra del ' + fmtDia(v.fecha) + ' ' + (v.hora || ''), { oportunidadId: v.oportunidadId || null, personaId: v.personaId || null, propiedadId: v.propiedadId || null });
  return { ok: true };
}

export async function agendaInfo(env, b) {
  const o = await opPorNum(env, b.num);
  if (!o) return { ok: false, error: 'no-encontrado' };
  await poner(env, 'oportunidades', o.id, { ...sinId(o), infoNecesaria: String(b.valor || '').slice(0, 80), actualizado: hoyBA() });
  return { ok: true };
}

// Arma la respuesta del panel del cliente a partir de una propiedad y sus tareas.
// Solo devuelve etapas, condiciones y montos. Nada de comisión, notas, teléfonos ni otros clientes.
import { PANEL_G } from './catalogo.js';

const ORDEN = Object.fromEntries(PANEL_G.map((g, i) => [g.id, i]));
const BASE = Object.fromEntries(PANEL_G.map((g) => [g.id, g]));
const txt = (v) => (typeof v === 'string' ? v.trim() : '');

// La fecha de la tarea. Si está hecha, el día en que se hizo.
// Una tarea automática sin agendar no tiene fecha propia.
function fechaDe(t, listo) {
  if (listo) return t.hecha || t.fecha || null;
  if (t.origen === 'auto' && !t.agendada) return null;
  return t.fecha || null;
}

export function armarPanel(prop, tareas, vista) {
  const comprador = vista === 'comprador';
  const pn = prop.panel || {};
  const gOver = pn.grupos || {};

  const visibles = tareas
    .filter((t) => t.grupo && BASE[t.grupo] !== undefined || (t.grupo && gOver[t.grupo]))
    .filter((t) => { const v = t.vista || 'ambos'; return v === 'ambos' || v === vista; })
    .map((t) => {
      const listo = t.estado === 'hecha';
      const tituloP = txt(t.tituloP) || txt(t.titulo);
      return {
        grupo: t.grupo,
        orden: Number(t.orden) || 0,
        out: {
          id: t.id,
          titulo: comprador ? (txt(t.tituloC) || tituloP) : tituloP,
          ayuda: comprador ? (txt(t.ayudaC) || txt(t.ayuda)) : txt(t.ayuda),
          fecha: fechaDe(t, listo),
          listo,
        },
      };
    });

  const grupos = [...new Set(visibles.map((x) => x.grupo))].sort((a, b) => (ORDEN[a] ?? 99) - (ORDEN[b] ?? 99));
  const etapas = grupos.map((g) => {
    const b = BASE[g] || { titulo: g, fase: 'escritura', detalle: '', detalleC: '' };
    const o = gOver[g] || {};
    const ts = visibles
      .filter((x) => x.grupo === g)
      .sort((a, c) => (a.out.fecha || '9999').localeCompare(c.out.fecha || '9999') || a.orden - c.orden)
      .map((x) => x.out);
    const listo = ts.length > 0 && ts.every((t) => t.listo);
    const fechas = (listo ? ts : ts.filter((t) => !t.listo)).map((t) => t.fecha).filter(Boolean).sort();
    return {
      id: g,
      fase: (o.fase || b.fase) === 'reserva' ? 'reserva' : 'escritura',
      titulo: txt(o.titulo) || b.titulo,
      detalle: comprador ? (txt(o.detalleC) || b.detalleC || txt(o.detalle) || b.detalle) : (txt(o.detalle) || b.detalle),
      fecha: listo ? fechas[fechas.length - 1] || null : fechas[0] || null,
      listo,
      tareas: ts,
    };
  });

  const c = pn.condiciones || {};
  const m = pn.montos || {};
  const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v) || 0);
  return {
    ok: true,
    etapas,
    condiciones: {
      valor: txt(c.valor), formaPago: txt(c.formaPago), reserva: txt(c.reserva), plazoFirma: txt(c.plazoFirma),
      entrega: txt(c.entrega), lugarFirma: txt(c.lugarFirma), escribania: txt(c.escribania),
      inventario: Array.isArray(c.inventario) ? c.inventario.map(txt).filter(Boolean) : [],
      gastos: txt(c.gastos),
    },
    montos: { reserva: num(m.reserva), refuerzo: num(m.refuerzo) },
  };
}

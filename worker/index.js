// Worker de malek.com.ar
// Sirve el sitio estático (dist/) y dos rutas dinámicas:
//   /api/seguimiento/<slug>  → panel del propietario
//   /api/compra/<slug>       → panel del comprador
// Los datos salen del Sistema Malek (worker malek-sistema), ya no de Notion.
//
// Configuración en Cloudflare (Settings → Variables and Secrets / Bindings):
//   PANEL_KEY    secreto. La misma clave que tiene el worker malek-sistema.
//   SISTEMA      (recomendado) Service binding al worker "malek-sistema".
//   SISTEMA_URL  (alternativa) https://sistema.malek.com.ar, si no usás el service binding.

const FASES = [
  { id: 'reserva', titulo: 'Reserva' },
  { id: 'escritura', titulo: 'Escritura' },
];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
    },
  });

async function leerSistema(env, ruta) {
  const init = { headers: { 'x-panel-key': env.PANEL_KEY } };
  if (env.SISTEMA) return env.SISTEMA.fetch(new Request('https://sistema' + ruta, init));
  if (env.SISTEMA_URL) return fetch(env.SISTEMA_URL.replace(/\/$/, '') + ruta, init);
  throw new Error('sin-sistema');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/api\/(seguimiento|compra)\/([a-z0-9-]+)\/?$/);

    if (m) {
      if (!env.PANEL_KEY) return json({ ok: false, error: 'falta-clave' }, 503);
      try {
        const r = await leerSistema(env, `/api/${m[1]}/${m[2]}`);
        const d = await r.json();
        if (!r.ok || !d.ok) return json({ ok: false, error: d.error || 'sistema' }, r.status === 404 ? 404 : 502);
        return json({
          ...d,
          vista: m[1] === 'compra' ? 'Comprador' : 'Vendedor',
          fases: FASES.filter((f) => d.etapas.some((e) => e.fase === f.id)),
          actualizado: new Date().toISOString(),
        });
      } catch (e) {
        console.error(e);
        return json({ ok: false, error: 'sistema' }, 502);
      }
    }

    return env.ASSETS.fetch(request);
  },
};

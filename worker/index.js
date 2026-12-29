// Worker de malek.com.ar
// Sirve el sitio estático (dist/) y dos rutas dinámicas:
//   /api/seguimiento/<slug>  → panel del propietario
//   /api/compra/<slug>       → panel del comprador
//   /api/busqueda/<slug>     → búsqueda del cliente (GET lee, POST guarda sus respuestas)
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

    // Búsquedas: la página del cliente lee y guarda en el Sistema
    const mb = url.pathname.match(/^\/api\/busqueda\/([a-z0-9-]{2,40})\/?$/);
    if (mb) {
      if (!env.PANEL_KEY) return json({ ok: false, error: 'falta-clave' }, 503);
      if (!['GET', 'POST'].includes(request.method)) return json({ ok: false, error: 'metodo' }, 405);
      try {
        const ruta = `/api/busqueda/${mb[1]}`;
        const init = {
          method: request.method,
          headers: { 'x-panel-key': env.PANEL_KEY, 'content-type': 'application/json', 'x-cliente-ip': request.headers.get('cf-connecting-ip') || '' },
          body: request.method === 'POST' ? (await request.text()).slice(0, 8000) : undefined,
        };
        const r = env.SISTEMA
          ? await env.SISTEMA.fetch(new Request('https://sistema' + ruta, init))
          : env.SISTEMA_URL ? await fetch(env.SISTEMA_URL.replace(/\/$/, '') + ruta, init) : null;
        if (!r) return json({ ok: false, error: 'sin-sistema' }, 503);
        const d = await r.json();
        return json(d, r.status);
      } catch (e) {
        console.error(e);
        return json({ ok: false, error: 'sistema' }, 502);
      }
    }

    return env.ASSETS.fetch(request);
  },

  // Todos los días a las 00:05 (Buenos Aires) vuelve a armar el sitio,
  // así aparecen solas las notas del blog programadas para ese día.
  // Necesita el secreto DEPLOY_HOOK_URL (Settings → Variables and Secrets).
  async scheduled(event, env, ctx) {
    if (!env.DEPLOY_HOOK_URL) {
      console.log('Falta DEPLOY_HOOK_URL: no se vuelve a armar el sitio.');
      return;
    }
    ctx.waitUntil(
      fetch(env.DEPLOY_HOOK_URL, { method: 'POST' }).then((r) => console.log('Deploy hook:', r.status)),
    );
  },
};

// Google Calendar para el Sistema Malek.
// Conexión: OAuth de Google, una sola vez. El permiso queda guardado en D1 (tabla secretos).
// Las herramientas tienen la misma forma que el conector de Claude, así la app no cambia.

const TZ = 'America/Argentina/Buenos_Aires';
const SCOPE = 'https://www.googleapis.com/auth/calendar';
const API = 'https://www.googleapis.com/calendar/v3';
let TOKEN = { v: '', exp: 0 };

export class ErrorHerramienta extends Error {
  constructor(code, msg) { super(msg || code); this.code = code; }
}

export async function secretoLeer(env, k) {
  const r = await env.DB.prepare('SELECT v FROM secretos WHERE k=?').bind(k).first();
  return r ? r.v : null;
}
async function secretoGuardar(env, k, v) {
  await env.DB.prepare('INSERT INTO secretos(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(k, v).run();
}

const vuelta = (origin) => origin + '/api/google/vuelta';

export function googleConectar(env, origin) {
  if (!env.GOOGLE_CLIENT_ID) return new Response('Falta GOOGLE_CLIENT_ID en las variables del worker.', { status: 503 });
  const state = crypto.randomUUID();
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: vuelta(origin), response_type: 'code',
    scope: SCOPE, access_type: 'offline', prompt: 'consent', state,
  });
  return new Response(null, { status: 302, headers: { location: u.toString(), 'set-cookie': `g_state=${state}; Path=/api/google; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
}

export async function googleVuelta(env, request) {
  const url = new URL(request.url);
  const state = url.searchParams.get('state');
  const ck = (request.headers.get('cookie') || '').match(/g_state=([^;]+)/)?.[1];
  if (!state || state !== ck) return new Response('La conexión con Google venció. Volvé a intentar desde el sistema.', { status: 400 });
  const code = url.searchParams.get('code');
  if (!code) return Response.redirect(url.origin + '/?google=cancelado', 302);
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: vuelta(url.origin), grant_type: 'authorization_code' }),
  });
  const j = await r.json();
  if (!r.ok || !j.refresh_token) return new Response('Google no devolvió el permiso. Volvé a intentar. ' + (j.error || ''), { status: 400 });
  await secretoGuardar(env, 'google_refresh', j.refresh_token);
  TOKEN = { v: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 };
  return new Response(null, { status: 302, headers: { location: url.origin + '/?google=ok', 'set-cookie': 'g_state=; Path=/api/google; Max-Age=0' } });
}

async function token(env) {
  if (TOKEN.v && Date.now() < TOKEN.exp) return TOKEN.v;
  const rt = await secretoLeer(env, 'google_refresh');
  if (!rt) throw new ErrorHerramienta('google_sin_conectar');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ refresh_token: rt, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, grant_type: 'refresh_token' }),
  });
  const j = await r.json();
  if (!r.ok) throw new ErrorHerramienta(j.error === 'invalid_grant' ? 'google_sin_conectar' : 'upstream_error');
  TOKEN = { v: j.access_token, exp: Date.now() + (j.expires_in - 60) * 1000 };
  return TOKEN.v;
}

async function g(env, method, path, body, query) {
  const u = new URL(API + path);
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, v);
  const r = await fetch(u, { method, headers: { authorization: 'Bearer ' + (await token(env)), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401) { TOKEN = { v: '', exp: 0 }; throw new ErrorHerramienta('google_sin_conectar'); }
  if (r.status === 404 || r.status === 410) throw new ErrorHerramienta('tool_error', 'no-existe');
  if (!r.ok) throw new ErrorHerramienta(r.status === 400 ? 'tool_error' : 'upstream_error', (await r.text()).slice(0, 200));
  return r.status === 204 ? {} : r.json();
}

// "2026-12-04T10:00:00" (hora de Buenos Aires) → RFC 3339 con la zona
const conZona = (s) => (!s ? s : /[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : (s.length === 10 ? s + 'T00:00:00' : s) + '-03:00');
const cal = (i) => encodeURIComponent(i.calendarId || 'primary');

function cuerpo(i) {
  const b = { summary: i.summary, description: i.description || '' };
  if (i.colorId) b.colorId = String(i.colorId);
  if (i.location) b.location = i.location;
  if (i.allDay) { b.start = { date: i.startTime.slice(0, 10) }; b.end = { date: (i.endTime || i.startTime).slice(0, 10) }; }
  else { b.start = { dateTime: conZona(i.startTime), timeZone: TZ }; b.end = { dateTime: conZona(i.endTime), timeZone: TZ }; }
  if (i.overrideReminders) b.reminders = { useDefault: false, overrides: i.overrideReminders };
  else if (i.useDefaultReminders === false) b.reminders = { useDefault: false, overrides: [] };
  return b;
}

export async function googleHerramienta(env, tool, i = {}) {
  switch (tool) {
    case 'list_calendars': {
      const r = await g(env, 'GET', '/users/me/calendarList', null, { maxResults: i.pageSize || 50 });
      return { calendars: (r.items || []).map((c) => ({ id: c.id, summary: c.summaryOverride || c.summary, primary: !!c.primary, accessRole: c.accessRole })) };
    }
    case 'list_events': {
      const r = await g(env, 'GET', `/calendars/${cal(i)}/events`, null, {
        timeMin: conZona(i.startTime), timeMax: conZona(i.endTime), singleEvents: 'true',
        orderBy: i.orderBy === 'startTime' ? 'startTime' : undefined, maxResults: Math.min(i.pageSize || 100, 250),
        pageToken: i.pageToken, timeZone: TZ, showDeleted: 'false',
      });
      return { events: r.items || [], nextPageToken: r.nextPageToken || null };
    }
    case 'create_event': {
      const r = await g(env, 'POST', `/calendars/${cal(i)}/events`, cuerpo(i), { sendUpdates: 'none' });
      return { id: r.id, htmlLink: r.htmlLink };
    }
    case 'update_event': {
      const r = await g(env, 'PATCH', `/calendars/${cal(i)}/events/${encodeURIComponent(i.eventId)}`, cuerpo(i), { sendUpdates: 'none' });
      return { id: r.id };
    }
    case 'delete_event': {
      await g(env, 'DELETE', `/calendars/${cal(i)}/events/${encodeURIComponent(i.eventId)}`, null, { sendUpdates: 'none' });
      return { ok: true };
    }
  }
  throw new ErrorHerramienta('tool_error', 'herramienta desconocida');
}

# Sistema Malek en Cloudflare

Carpetas:
- `public/` → la app (index.html). No la edites a mano: sale de `build.py`.
- `worker/` → la API: base de datos y paneles del cliente.
- `schema.sql` → crea la tabla de la base D1.
- `para-malek-web/` → el worker nuevo de malek.com.ar y lo que hay que sumar a su wrangler.jsonc.

Rutas:
- `/api/db/*` y `/api/importar` → solo con sesión de Cloudflare Access.
- `GET /api/seguimiento/<slug>` → panel del propietario. Pide la clave en `x-panel-key` o `Authorization: Bearer`.
- `GET /api/compra/<slug>` → panel del comprador. Misma clave.

Variables del worker malek-sistema:
- `PANEL_KEY` (secreto) · `ACCESS_TEAM` · `ACCESS_AUD` · `ALLOWED_EMAILS` (opcional)
- Binding D1: `DB`

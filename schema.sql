-- Sistema Malek · base D1
-- Una sola tabla de documentos: misma forma que la base anterior (colección / id / datos).
CREATE TABLE IF NOT EXISTS docs (
  col     TEXT NOT NULL,
  id      TEXT NOT NULL,
  data    TEXT NOT NULL DEFAULT '{}',
  updated TEXT NOT NULL,
  del     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (col, id)
);
CREATE INDEX IF NOT EXISTS docs_col_updated ON docs (col, updated);
CREATE INDEX IF NOT EXISTS docs_tareas_prop ON docs (json_extract(data, '$.propiedadId')) WHERE col = 'tareas';
CREATE INDEX IF NOT EXISTS docs_prop_slug ON docs (json_extract(data, '$.panel.slug')) WHERE col = 'propiedades';
-- Permisos guardados (Google). No se leen desde la app.
CREATE TABLE IF NOT EXISTS secretos (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);

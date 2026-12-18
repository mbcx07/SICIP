CREATE TABLE IF NOT EXISTS pd44_envios(
 codigo TEXT PRIMARY KEY, accion TEXT NOT NULL, origen TEXT NOT NULL, destino TEXT NOT NULL,
 actor TEXT NOT NULL, nombre TEXT NOT NULL, fecha TEXT NOT NULL, casos TEXT NOT NULL CHECK(json_valid(casos)),
 recibido TEXT, receptor TEXT
);
CREATE INDEX IF NOT EXISTS pd44_unidad ON pd44_solicitudes(json_extract(snapshot,'$.unidad_clave'),estado,id);

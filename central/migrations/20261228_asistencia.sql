CREATE TABLE IF NOT EXISTS txt_ofertas(matricula TEXT PRIMARY KEY,datos TEXT NOT NULL,consentimiento TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS visita_diaria(id INTEGER PRIMARY KEY,fecha TEXT NOT NULL,matricula TEXT NOT NULL,plaza TEXT NOT NULL,unidad TEXT NOT NULL,turno TEXT NOT NULL,actor TEXT NOT NULL,estado TEXT NOT NULL,nota TEXT NOT NULL,registro TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS visitas_fecha ON visita_diaria(fecha,matricula,id);
CREATE INDEX IF NOT EXISTS txt_control_dia ON txt_control(fecha,sustituto);

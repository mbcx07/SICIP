CREATE TABLE IF NOT EXISTS pd44_historico (
 folio INTEGER PRIMARY KEY,
 busca TEXT NOT NULL,
 datos TEXT NOT NULL CHECK(json_valid(datos) AND json_extract(datos,'$.FOLIO') IS folio)
);

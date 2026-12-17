CREATE TABLE IF NOT EXISTS vacaciones_roles_madre (
 carga TEXT NOT NULL, matricula TEXT NOT NULL, inicio TEXT NOT NULL, fin TEXT NOT NULL,
 periodo TEXT NOT NULL, pago TEXT NOT NULL, rol INTEGER NOT NULL, pagina INTEGER NOT NULL,
 PRIMARY KEY(carga,matricula,inicio,fin), CHECK(fin>=inicio)
);

PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS cortes(id TEXT PRIMARY KEY, quincena TEXT NOT NULL, created_at TEXT NOT NULL, created_by TEXT NOT NULL, source_hash TEXT NOT NULL, source_name TEXT NOT NULL, expected TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'BORRADOR', validation TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS personas(corte TEXT NOT NULL REFERENCES cortes(id), matricula TEXT NOT NULL, nombre_search TEXT NOT NULL, tc TEXT NOT NULL, status TEXT NOT NULL, json TEXT NOT NULL CHECK(json_valid(json)), PRIMARY KEY(corte,matricula));
CREATE INDEX IF NOT EXISTS personas_search ON personas(corte,nombre_search);
CREATE TABLE IF NOT EXISTS plazas(corte TEXT NOT NULL REFERENCES cortes(id), plaza TEXT NOT NULL, ocupante TEXT, titular TEXT, puesto TEXT, departamento TEXT, json TEXT NOT NULL CHECK(json_valid(json)), PRIMARY KEY(corte,plaza));
CREATE INDEX IF NOT EXISTS plazas_ocupante ON plazas(corte,ocupante);
CREATE TABLE IF NOT EXISTS antiguedad(corte TEXT NOT NULL REFERENCES cortes(id), matricula TEXT NOT NULL, json TEXT NOT NULL CHECK(json_valid(json)), PRIMARY KEY(corte,matricula));
CREATE TABLE IF NOT EXISTS catalogos(corte TEXT NOT NULL REFERENCES cortes(id), clave TEXT NOT NULL, json TEXT NOT NULL CHECK(json_valid(json)), PRIMARY KEY(corte,clave));
CREATE TABLE IF NOT EXISTS chunks(corte TEXT NOT NULL REFERENCES cortes(id), dataset TEXT NOT NULL, numero INTEGER NOT NULL, hash TEXT NOT NULL, PRIMARY KEY(corte,dataset,numero));
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, usuario TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS auth_limits(key TEXT PRIMARY KEY, intentos INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id TEXT PRIMARY KEY, corte TEXT, accion TEXT NOT NULL, usuario TEXT NOT NULL, fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS curriculum_files(id TEXT PRIMARY KEY,owner TEXT NOT NULL,recipient TEXT NOT NULL,name TEXT NOT NULL,size INTEGER NOT NULL,sha256 TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS curriculum_chunks(file TEXT NOT NULL REFERENCES curriculum_files(id),numero INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(file,numero));
CREATE INDEX IF NOT EXISTS curriculum_owner ON curriculum_files(owner,recipient);
CREATE TABLE IF NOT EXISTS pase_folios(id INTEGER PRIMARY KEY AUTOINCREMENT,request_id TEXT UNIQUE NOT NULL,owner TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS contrataciones(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,request_key TEXT NOT NULL UNIQUE,creator TEXT NOT NULL,corte TEXT NOT NULL REFERENCES cortes(id),quincena TEXT NOT NULL,estado TEXT NOT NULL DEFAULT 'BORRADOR',version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,payload TEXT NOT NULL CHECK(json_valid(payload)),snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),plan TEXT NOT NULL CHECK(json_valid(plan)));
CREATE INDEX IF NOT EXISTS contrataciones_owner ON contrataciones(creator,id);
CREATE INDEX IF NOT EXISTS contrataciones_estado ON contrataciones(estado,id);
CREATE TABLE IF NOT EXISTS contratacion_events(id TEXT PRIMARY KEY,solicitud TEXT NOT NULL REFERENCES contrataciones(uuid),actor TEXT NOT NULL,accion TEXT NOT NULL,fecha TEXT NOT NULL,detalle TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cobertura_jornadas(id TEXT PRIMARY KEY,quincena TEXT NOT NULL,unidad TEXT NOT NULL,nombre TEXT NOT NULL,categorias TEXT NOT NULL,horas REAL NOT NULL,tarifa_centavos INTEGER NOT NULL CHECK(tarifa_centavos>0),presupuesto_centavos INTEGER NOT NULL CHECK(presupuesto_centavos>=0),estado TEXT NOT NULL DEFAULT 'BORRADOR',version INTEGER NOT NULL DEFAULT 1,actualizado_por TEXT NOT NULL,actualizado_en TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cobertura_reservas(solicitud TEXT PRIMARY KEY REFERENCES contrataciones(uuid),jornada TEXT NOT NULL REFERENCES cobertura_jornadas(id),centavos INTEGER NOT NULL CHECK(centavos>0));
CREATE TABLE IF NOT EXISTS cobertura_config_audit(id TEXT PRIMARY KEY,tipo TEXT NOT NULL,registro TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL,datos TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cobertura_tabuladores(id TEXT PRIMARY KEY,quincena TEXT NOT NULL,nombre TEXT NOT NULL,datos TEXT NOT NULL,hash TEXT NOT NULL,creado_por TEXT NOT NULL,creado_en TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS cobertura_tab_qna ON cobertura_tabuladores(quincena,creado_en);
CREATE TABLE IF NOT EXISTS cobertura_firmantes(owner TEXT NOT NULL,trabajador TEXT NOT NULL,jefe TEXT NOT NULL,dependencia TEXT NOT NULL,PRIMARY KEY(owner,trabajador));
CREATE TRIGGER IF NOT EXISTS cobertura_reglas_fijas BEFORE UPDATE ON cobertura_jornadas WHEN EXISTS(SELECT 1 FROM cobertura_reservas WHERE jornada=OLD.id) BEGIN SELECT RAISE(ABORT,'La jornada tiene presupuesto comprometido'); END;
CREATE TABLE IF NOT EXISTS cobertura_presupuestos(quincena TEXT NOT NULL,unidad TEXT NOT NULL,centavos INTEGER NOT NULL CHECK(centavos>=0),version INTEGER NOT NULL DEFAULT 1,actor TEXT NOT NULL,fecha TEXT NOT NULL,PRIMARY KEY(quincena,unidad));
DROP TRIGGER IF EXISTS cobertura_saldo;
CREATE TRIGGER IF NOT EXISTS cobertura_saldo BEFORE INSERT ON cobertura_reservas BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM cobertura_jornadas WHERE id=NEW.jornada AND estado='AUTORIZADA') OR NEW.centavos+COALESCE((SELECT SUM(r.centavos) FROM cobertura_reservas r JOIN cobertura_jornadas j ON j.id=r.jornada WHERE j.quincena=(SELECT quincena FROM cobertura_jornadas WHERE id=NEW.jornada) AND j.unidad=(SELECT unidad FROM cobertura_jornadas WHERE id=NEW.jornada)),0)>COALESCE((SELECT p.centavos FROM cobertura_presupuestos p JOIN cobertura_jornadas j ON p.quincena=j.quincena AND p.unidad=j.unidad WHERE j.id=NEW.jornada),0) THEN RAISE(ABORT,'Presupuesto insuficiente o jornada no autorizada') END; END;
CREATE TRIGGER IF NOT EXISTS cobertura_presupuesto_minimo BEFORE UPDATE ON cobertura_presupuestos WHEN NEW.centavos<COALESCE((SELECT SUM(r.centavos) FROM cobertura_reservas r JOIN cobertura_jornadas j ON r.jornada=j.id WHERE j.quincena=OLD.quincena AND j.unidad=OLD.unidad),0) BEGIN SELECT RAISE(ABORT,'Presupuesto inferior al comprometido'); END;
CREATE TABLE IF NOT EXISTS pases_registros(folio TEXT PRIMARY KEY,alias TEXT UNIQUE NOT NULL,matricula TEXT NOT NULL,creator TEXT NOT NULL,payload TEXT NOT NULL CHECK(json_valid(payload)),estado TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS pases_registros_matricula ON pases_registros(matricula,updated_at);
CREATE TABLE IF NOT EXISTS normativa_documentos(id TEXT PRIMARY KEY,clave TEXT NOT NULL,titulo TEXT NOT NULL,nombre TEXT NOT NULL,mime TEXT NOT NULL,bytes INTEGER NOT NULL,sha256 TEXT UNIQUE NOT NULL,paginas INTEGER NOT NULL,ambito TEXT NOT NULL,version TEXT NOT NULL,privado INTEGER NOT NULL DEFAULT 0,ocr INTEGER NOT NULL DEFAULT 0,publicado INTEGER NOT NULL DEFAULT 0,creado_en TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS normativa_archivos(documento TEXT NOT NULL REFERENCES normativa_documentos(id),numero INTEGER NOT NULL,data TEXT NOT NULL,bytes INTEGER NOT NULL,PRIMARY KEY(documento,numero));
CREATE VIRTUAL TABLE IF NOT EXISTS normativa_indice USING fts5(documento UNINDEXED,pagina UNINDEXED,texto,tokenize='unicode61 remove_diacritics 2');
CREATE TABLE IF NOT EXISTS vacaciones_periodos(id TEXT PRIMARY KEY,matricula TEXT NOT NULL,corte TEXT NOT NULL REFERENCES cortes(id),anio INTEGER NOT NULL,numero TEXT NOT NULL,regimen TEXT NOT NULL,modalidad TEXT NOT NULL,total INTEGER NOT NULL CHECK(total>=0),payload TEXT NOT NULL,snapshot TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL,UNIQUE(matricula,anio,regimen,modalidad,numero));
CREATE TABLE IF NOT EXISTS vacaciones_registros(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT UNIQUE NOT NULL,request_key TEXT UNIQUE NOT NULL,periodo TEXT NOT NULL REFERENCES vacaciones_periodos(id),matricula TEXT NOT NULL,creator TEXT NOT NULL,tipo TEXT NOT NULL,original TEXT,estado TEXT NOT NULL DEFAULT 'BORRADOR',version INTEGER NOT NULL DEFAULT 1,payload TEXT NOT NULL,plan TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,pago TEXT NOT NULL DEFAULT 'SIN_SOLICITUD',pago_referencia TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS vacaciones_reg_mat ON vacaciones_registros(matricula,updated_at);
CREATE TABLE IF NOT EXISTS vacaciones_eventos(id TEXT PRIMARY KEY,registro TEXT NOT NULL,accion TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL,detalle TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vacaciones_reservas(registro TEXT PRIMARY KEY REFERENCES vacaciones_registros(uuid),periodo TEXT NOT NULL REFERENCES vacaciones_periodos(id),dias INTEGER NOT NULL CHECK(dias>=0));
CREATE TRIGGER IF NOT EXISTS vacaciones_saldo BEFORE INSERT ON vacaciones_reservas WHEN NEW.dias+COALESCE((SELECT SUM(dias) FROM vacaciones_reservas WHERE periodo=NEW.periodo),0)>(SELECT total FROM vacaciones_periodos WHERE id=NEW.periodo) BEGIN SELECT RAISE(ABORT,'Saldo vacacional insuficiente'); END;
CREATE TABLE IF NOT EXISTS vacaciones_jornadas(registro TEXT NOT NULL,matricula TEXT NOT NULL,fecha TEXT NOT NULL,PRIMARY KEY(matricula,fecha));
CREATE TABLE IF NOT EXISTS vacaciones_assert(id TEXT PRIMARY KEY,value INTEGER NOT NULL CHECK(value=1));
CREATE TABLE IF NOT EXISTS vacaciones_coberturas(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT UNIQUE NOT NULL,request_key TEXT UNIQUE NOT NULL,registro TEXT NOT NULL,matricula TEXT NOT NULL,plaza TEXT NOT NULL,corte TEXT NOT NULL,inicio TEXT NOT NULL,fin TEXT NOT NULL,estado TEXT NOT NULL DEFAULT 'ASIGNADA',payload TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vacaciones_cobertura_dias(matricula TEXT NOT NULL,fecha TEXT NOT NULL,cobertura TEXT NOT NULL,PRIMARY KEY(matricula,fecha));
CREATE TABLE IF NOT EXISTS vacaciones_cobertura_cierre(matricula TEXT NOT NULL,anio INTEGER NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL,PRIMARY KEY(matricula,anio));

CREATE UNIQUE INDEX IF NOT EXISTS vacaciones_cobertura_activa ON vacaciones_coberturas(registro) WHERE estado='ASIGNADA';
CREATE TRIGGER IF NOT EXISTS vacaciones_no_cubrir_ausente BEFORE INSERT ON vacaciones_cobertura_dias WHEN EXISTS(SELECT 1 FROM vacaciones_jornadas WHERE matricula=NEW.matricula AND fecha=NEW.fecha) BEGIN SELECT RAISE(ABORT,'El cubre-vacaciones tiene vacaciones propias'); END;
CREATE TRIGGER IF NOT EXISTS vacaciones_no_ausencia_cubriendo BEFORE INSERT ON vacaciones_jornadas WHEN EXISTS(SELECT 1 FROM vacaciones_cobertura_dias WHERE matricula=NEW.matricula AND fecha=NEW.fecha) BEGIN SELECT RAISE(ABORT,'La fecha tiene una cobertura asignada; reordenar'); END;
CREATE TABLE IF NOT EXISTS vacaciones_reposiciones(registro TEXT NOT NULL,original TEXT NOT NULL,fecha TEXT NOT NULL,PRIMARY KEY(original,fecha));
CREATE TABLE IF NOT EXISTS vacaciones_adjuntos(id TEXT PRIMARY KEY,registro TEXT NOT NULL,owner TEXT NOT NULL,nombre TEXT NOT NULL,bytes INTEGER NOT NULL,sha256 TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vacaciones_adjunto_chunks(archivo TEXT NOT NULL REFERENCES vacaciones_adjuntos(id),numero INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(archivo,numero));

CREATE TRIGGER IF NOT EXISTS vacaciones_cobertura_validada BEFORE INSERT ON vacaciones_coberturas WHEN EXISTS(SELECT 1 FROM vacaciones_cobertura_cierre WHERE matricula=NEW.matricula AND anio=2027) OR NOT EXISTS(SELECT 1 FROM vacaciones_registros WHERE uuid=NEW.registro AND estado IN ('AUTORIZADA','CAPTURADA_SIAP')) BEGIN SELECT RAISE(ABORT,'Programación cerrada o vacaciones sin autorización vigente'); END;
CREATE TRIGGER IF NOT EXISTS vacaciones_reordenar_antes BEFORE UPDATE OF plan,estado ON vacaciones_registros WHEN (NEW.plan<>OLD.plan OR NEW.estado IN ('CANCELADA','SUSTITUIDA')) AND EXISTS(SELECT 1 FROM vacaciones_coberturas WHERE registro=OLD.uuid AND estado='ASIGNADA') BEGIN SELECT RAISE(ABORT,'Reordena la cobertura antes de modificar las vacaciones'); END;

CREATE TRIGGER IF NOT EXISTS vacaciones_previo_vigente BEFORE INSERT ON vacaciones_reservas WHEN EXISTS(SELECT 1 FROM vacaciones_registros r WHERE r.uuid=NEW.registro AND json_extract(r.payload,'$.antecedente_uuid') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM vacaciones_registros p WHERE p.uuid=json_extract(r.payload,'$.antecedente_uuid') AND p.matricula=r.matricula AND p.estado IN ('AUTORIZADA','CAPTURADA_SIAP','DISFRUTADA') AND json_extract(p.plan,'$.fin')<json_extract(r.plan,'$.inicio'))) BEGIN SELECT RAISE(ABORT,'El periodo previo cambió o dejó de estar autorizado'); END;
CREATE TRIGGER IF NOT EXISTS vacaciones_proteger_secuencia BEFORE UPDATE OF estado,plan ON vacaciones_registros WHEN EXISTS(SELECT 1 FROM vacaciones_registros s WHERE json_extract(s.payload,'$.antecedente_uuid')=OLD.uuid AND s.estado IN ('AUTORIZADA','CAPTURADA_SIAP','DISFRUTADA') AND (NEW.estado IN ('CANCELADA','SUSTITUIDA') OR json_extract(NEW.plan,'$.fin')>=json_extract(s.plan,'$.inicio'))) BEGIN SELECT RAISE(ABORT,'Existe un segundo periodo encadenado autorizado'); END;
CREATE TABLE IF NOT EXISTS vacaciones_calendarios(registro TEXT NOT NULL REFERENCES vacaciones_registros(uuid),tipo TEXT NOT NULL CHECK(tipo IN ('MADRE','REAL')),origen TEXT NOT NULL,actual TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(registro,tipo));
CREATE TABLE IF NOT EXISTS contactos(matricula TEXT PRIMARY KEY,institucional TEXT NOT NULL DEFAULT '',personal TEXT NOT NULL DEFAULT '',institucional_verificado TEXT,personal_verificado TEXT,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS notificaciones(id TEXT PRIMARY KEY,event_key TEXT UNIQUE NOT NULL,matricula TEXT NOT NULL,titulo TEXT NOT NULL,mensaje TEXT NOT NULL,url TEXT NOT NULL,fecha TEXT NOT NULL,leida TEXT,expandida INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS notificaciones_propias ON notificaciones(matricula,fecha);
CREATE TABLE IF NOT EXISTS push_suscripciones(id TEXT PRIMARY KEY,matricula TEXT NOT NULL,endpoint TEXT UNIQUE NOT NULL,p256dh TEXT NOT NULL,auth TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS push_owner ON push_suscripciones(matricula);
CREATE TABLE IF NOT EXISTS notificacion_envios(id TEXT PRIMARY KEY,notificacion TEXT,matricula TEXT NOT NULL,canal TEXT NOT NULL,destino TEXT NOT NULL,payload TEXT NOT NULL,estado TEXT NOT NULL DEFAULT 'PENDIENTE',intentos INTEGER NOT NULL DEFAULT 0,proximo INTEGER NOT NULL DEFAULT 0,lease TEXT,lease_until INTEGER NOT NULL DEFAULT 0,fecha TEXT NOT NULL,aceptado TEXT,error TEXT,UNIQUE(notificacion,canal,destino));
CREATE INDEX IF NOT EXISTS notificacion_cola ON notificacion_envios(estado,proximo,lease_until);
CREATE TABLE IF NOT EXISTS correo_verificaciones(matricula TEXT NOT NULL,tipo TEXT NOT NULL,correo TEXT NOT NULL,hash TEXT NOT NULL,expira INTEGER NOT NULL,intentos INTEGER NOT NULL DEFAULT 0,fecha INTEGER NOT NULL,PRIMARY KEY(matricula,tipo));
CREATE TABLE IF NOT EXISTS documentos_recibidos(folio TEXT PRIMARY KEY,tipo TEXT NOT NULL,registro TEXT NOT NULL,matricula TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS perfiles_personales(matricula TEXT PRIMARY KEY,payload TEXT NOT NULL CHECK(json_valid(payload)),updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS pd44_solicitudes(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,request_key TEXT NOT NULL UNIQUE,matricula TEXT NOT NULL,corte TEXT NOT NULL,quincena TEXT NOT NULL,payload TEXT NOT NULL CHECK(json_valid(payload)),snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),estado TEXT NOT NULL DEFAULT 'BORRADOR',version INTEGER NOT NULL DEFAULT 1,creator TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS pd44_matricula ON pd44_solicitudes(matricula,updated_at);
CREATE TABLE IF NOT EXISTS pd44_eventos(id TEXT PRIMARY KEY,solicitud TEXT NOT NULL REFERENCES pd44_solicitudes(uuid),accion TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL,detalle TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS pd44_historial ON pd44_eventos(solicitud,fecha);
CREATE TABLE IF NOT EXISTS pd44_adjuntos(id TEXT PRIMARY KEY,solicitud TEXT NOT NULL REFERENCES pd44_solicitudes(uuid),nombre TEXT NOT NULL,bytes INTEGER NOT NULL,sha256 TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS pd44_archivos(adjunto TEXT NOT NULL REFERENCES pd44_adjuntos(id),numero INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(adjunto,numero));
CREATE TABLE IF NOT EXISTS pd44_tabuladores(id TEXT PRIMARY KEY,quincena TEXT NOT NULL,nombre TEXT NOT NULL,hash TEXT NOT NULL,datos TEXT NOT NULL CHECK(json_valid(datos)),fuente TEXT NOT NULL,source_hash TEXT NOT NULL,referencia TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL,UNIQUE(quincena,hash));
CREATE INDEX IF NOT EXISTS pd44_tab_qna ON pd44_tabuladores(quincena,fecha);
CREATE TABLE IF NOT EXISTS personal_jornadas(matricula TEXT PRIMARY KEY,payload TEXT NOT NULL CHECK(json_valid(payload)),version INTEGER NOT NULL DEFAULT 1,actor TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS personal_jornada_audit(id TEXT PRIMARY KEY,matricula TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL,detalle TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS personal_jornada_guard(id TEXT PRIMARY KEY,value INTEGER NOT NULL CHECK(value=1));
CREATE UNIQUE INDEX IF NOT EXISTS vacaciones_solicitud_casilla ON vacaciones_registros(periodo,COALESCE(json_extract(payload,'$.fraccion'),1)) WHERE json_extract(payload,'$.flujo')='SOLICITUD_FIRMAS' AND estado IN ('PENDIENTE_AUTORIZACION','RECIBIDO_PERSONAL');
CREATE TABLE IF NOT EXISTS admin_personal_operaciones(id TEXT PRIMARY KEY,matricula TEXT NOT NULL,actor TEXT NOT NULL,tipo TEXT NOT NULL,fecha TEXT NOT NULL,huella TEXT NOT NULL,resultado TEXT);
CREATE TABLE IF NOT EXISTS herramientas_casos(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,tipo TEXT NOT NULL,matricula TEXT NOT NULL,nombre TEXT NOT NULL,quincena TEXT NOT NULL,relacion TEXT NOT NULL,estado TEXT NOT NULL,corte TEXT NOT NULL,snapshot TEXT NOT NULL,entrada TEXT NOT NULL,resultado TEXT NOT NULL,tabulador TEXT NOT NULL,hash TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL,updated_at TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS herramientas_casos_consulta ON herramientas_casos(tipo,quincena,estado,id);
CREATE TABLE IF NOT EXISTS unidades_servicio(clave TEXT PRIMARY KEY,nombre TEXT NOT NULL,activo INTEGER NOT NULL DEFAULT 1,version INTEGER NOT NULL DEFAULT 1,actor TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS personal_unidades(matricula TEXT PRIMARY KEY,unidad TEXT NOT NULL REFERENCES unidades_servicio(clave),version INTEGER NOT NULL DEFAULT 1,actor TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS personal_unidades_filtro(matricula TEXT PRIMARY KEY,claves TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS personal_incidencias(id TEXT PRIMARY KEY,matricula TEXT NOT NULL,tipo TEXT NOT NULL,fecha TEXT NOT NULL,estado TEXT NOT NULL DEFAULT 'REGISTRADA',payload TEXT NOT NULL,actor TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS personal_incidencias_mat_fecha ON personal_incidencias(matricula,fecha);
CREATE TABLE IF NOT EXISTS aura_participantes(matricula TEXT PRIMARY KEY,desde TEXT NOT NULL,proxima_revision INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS aura_quincenas(matricula TEXT NOT NULL,quincena TEXT NOT NULL,puntos INTEGER NOT NULL,payload TEXT NOT NULL,actualizado TEXT NOT NULL,PRIMARY KEY(matricula,quincena));
CREATE TABLE IF NOT EXISTS aura_estado(matricula TEXT NOT NULL,anio TEXT NOT NULL,max_nivel_notificado INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(matricula,anio));
CREATE TABLE IF NOT EXISTS aura_popups_vistos(matricula TEXT NOT NULL,notificacion TEXT NOT NULL,fecha TEXT NOT NULL,PRIMARY KEY(matricula,notificacion));
CREATE TABLE IF NOT EXISTS recepcion_catalogo(id TEXT PRIMARY KEY,clave TEXT NOT NULL UNIQUE,categoria TEXT NOT NULL,nombre TEXT NOT NULL,activo INTEGER NOT NULL DEFAULT 1,orden INTEGER NOT NULL DEFAULT 0,version INTEGER NOT NULL DEFAULT 1,actor TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS herramientas_calculos_audit(id INTEGER PRIMARY KEY AUTOINCREMENT,request_key TEXT NOT NULL UNIQUE,actor TEXT NOT NULL,nombre_actor TEXT NOT NULL,tipo TEXT NOT NULL,matricula TEXT NOT NULL,fecha TEXT NOT NULL,entrada TEXT NOT NULL,resultado TEXT NOT NULL,tabulador TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS herramientas_audit_actor_fecha ON herramientas_calculos_audit(actor,fecha,id);
CREATE TABLE IF NOT EXISTS pases_eventos(id TEXT PRIMARY KEY,folio TEXT NOT NULL REFERENCES pases_registros(folio),request_key TEXT UNIQUE NOT NULL,huella TEXT NOT NULL,actor TEXT NOT NULL,accion TEXT NOT NULL,motivo TEXT NOT NULL,antes TEXT NOT NULL,despues TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS pases_eventos_folio ON pases_eventos(folio,fecha);
CREATE TABLE IF NOT EXISTS pases_unidad_preferida(matricula TEXT PRIMARY KEY,unidad TEXT NOT NULL REFERENCES unidades_servicio(clave),fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS nomina_mando_fuentes(id TEXT PRIMARY KEY,quincena TEXT NOT NULL,nombre TEXT NOT NULL,fecha TEXT NOT NULL,conteos TEXT NOT NULL CHECK(json_valid(conteos)));
CREATE TABLE IF NOT EXISTS nomina_mando(matricula TEXT PRIMARY KEY,fuente TEXT NOT NULL REFERENCES nomina_mando_fuentes(id),json TEXT NOT NULL CHECK(json_valid(json)));
CREATE TABLE IF NOT EXISTS nomina_mando_historial(fuente TEXT NOT NULL REFERENCES nomina_mando_fuentes(id),matricula TEXT NOT NULL,json TEXT NOT NULL CHECK(json_valid(json)),PRIMARY KEY(fuente,matricula));
CREATE TABLE IF NOT EXISTS unidades_eliminadas(clave TEXT PRIMARY KEY REFERENCES unidades_servicio(clave),reemplazo TEXT REFERENCES unidades_servicio(clave),actor TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS unidad_eliminada_asignacion_insert BEFORE INSERT ON personal_unidades WHEN EXISTS(SELECT 1 FROM unidades_eliminadas WHERE clave=NEW.unidad) BEGIN SELECT RAISE(ABORT,'La unidad fue eliminada'); END;
CREATE TRIGGER IF NOT EXISTS unidad_eliminada_asignacion_update BEFORE UPDATE OF unidad ON personal_unidades WHEN EXISTS(SELECT 1 FROM unidades_eliminadas WHERE clave=NEW.unidad) BEGIN SELECT RAISE(ABORT,'La unidad fue eliminada'); END;
CREATE TRIGGER IF NOT EXISTS unidad_eliminada_preferencia_insert BEFORE INSERT ON pases_unidad_preferida WHEN EXISTS(SELECT 1 FROM unidades_eliminadas WHERE clave=NEW.unidad) BEGIN SELECT RAISE(ABORT,'La unidad fue eliminada'); END;
CREATE TRIGGER IF NOT EXISTS unidad_eliminada_preferencia_update BEFORE UPDATE OF unidad ON pases_unidad_preferida WHEN EXISTS(SELECT 1 FROM unidades_eliminadas WHERE clave=NEW.unidad) BEGIN SELECT RAISE(ABORT,'La unidad fue eliminada'); END;

-- Payroll extracts are versioned independently of the active workforce cut.
CREATE TABLE IF NOT EXISTS historial_cargas(id TEXT PRIMARY KEY,fecha TEXT NOT NULL,fuentes TEXT NOT NULL CHECK(json_valid(fuentes)),cobertura TEXT NOT NULL CHECK(json_valid(cobertura)),conteos TEXT NOT NULL CHECK(json_valid(conteos)),estado TEXT NOT NULL DEFAULT 'BORRADOR');
CREATE TABLE IF NOT EXISTS historial_nomina(carga TEXT NOT NULL REFERENCES historial_cargas(id),matricula TEXT NOT NULL,anio INTEGER NOT NULL,payload TEXT NOT NULL CHECK(json_valid(payload)),PRIMARY KEY(carga,matricula,anio));
CREATE INDEX IF NOT EXISTS historial_nomina_trabajador ON historial_nomina(matricula,anio,carga);
CREATE TABLE IF NOT EXISTS historial_faltas(carga TEXT NOT NULL REFERENCES historial_cargas(id),matricula TEXT NOT NULL,fecha TEXT NOT NULL,concepto TEXT NOT NULL,PRIMARY KEY(carga,matricula,fecha));
CREATE INDEX IF NOT EXISTS historial_faltas_fecha ON historial_faltas(carga,fecha,matricula);
CREATE TABLE IF NOT EXISTS faltas_anteriores(id TEXT PRIMARY KEY,matricula TEXT NOT NULL,fecha TEXT NOT NULL,estado TEXT NOT NULL,payload TEXT NOT NULL CHECK(json_valid(payload)));
CREATE INDEX IF NOT EXISTS faltas_anteriores_matricula ON faltas_anteriores(matricula,fecha);
CREATE TABLE IF NOT EXISTS fotos_perfil(matricula TEXT PRIMARY KEY,mime TEXT NOT NULL,data TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS recepcion_documentos(id TEXT PRIMARY KEY,request_key TEXT UNIQUE,folio TEXT UNIQUE,matricula TEXT NOT NULL,nombre TEXT NOT NULL,tipo TEXT NOT NULL,categoria TEXT NOT NULL,inicio TEXT NOT NULL,fin TEXT NOT NULL,dias INTEGER NOT NULL,descripcion TEXT NOT NULL DEFAULT '',recibido_por TEXT NOT NULL,recibido_nombre TEXT NOT NULL,fecha TEXT NOT NULL,unidad TEXT,custodio TEXT NOT NULL,estado TEXT NOT NULL DEFAULT 'RECIBIDO',envio TEXT,version INTEGER NOT NULL DEFAULT 1,origen TEXT NOT NULL DEFAULT 'CENTRAL',busqueda TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS recepcion_doc_fecha ON recepcion_documentos(fecha,id);
CREATE INDEX IF NOT EXISTS recepcion_doc_mat ON recepcion_documentos(matricula,fecha);
CREATE INDEX IF NOT EXISTS recepcion_doc_custodio ON recepcion_documentos(custodio,estado);
CREATE TABLE IF NOT EXISTS recepcion_envios(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,request_key TEXT NOT NULL UNIQUE,fingerprint TEXT NOT NULL,emisor TEXT NOT NULL,emisor_nombre TEXT NOT NULL,emisor_cargo TEXT NOT NULL,destino TEXT NOT NULL,destino_nombre TEXT NOT NULL,destino_cargo TEXT NOT NULL,unidad TEXT,fecha TEXT NOT NULL,observaciones TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS recepcion_envio_items(envio TEXT NOT NULL,documento TEXT NOT NULL,snapshot TEXT NOT NULL,estado TEXT NOT NULL DEFAULT 'ASIGNADO',receptor TEXT,version INTEGER NOT NULL DEFAULT 1,actualizado TEXT NOT NULL,observacion TEXT NOT NULL DEFAULT '',PRIMARY KEY(envio,documento));
CREATE INDEX IF NOT EXISTS recepcion_envio_destino ON recepcion_envios(destino,fecha);
CREATE TABLE IF NOT EXISTS recepcion_eventos(id TEXT PRIMARY KEY,documento TEXT NOT NULL,envio TEXT,actor TEXT NOT NULL,accion TEXT NOT NULL,fecha TEXT NOT NULL,detalle TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS recepcion_guardas(id TEXT PRIMARY KEY,ok INTEGER NOT NULL CHECK(ok=1));
CREATE TABLE IF NOT EXISTS examenes_resultados(id TEXT PRIMARY KEY,matricula TEXT NOT NULL,nombre TEXT NOT NULL,fecha INTEGER NOT NULL,payload TEXT NOT NULL,guardado TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS examenes_resultados_persona ON examenes_resultados(matricula,fecha,id);
CREATE TABLE IF NOT EXISTS convocatorias(id TEXT PRIMARY KEY,plaza TEXT NOT NULL,inicio TEXT NOT NULL,fin TEXT NOT NULL,fecha_emision TEXT NOT NULL,payload TEXT NOT NULL,hash TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS convocatorias_plaza ON convocatorias(plaza,inicio);
CREATE TABLE IF NOT EXISTS disposiciones_registros(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,oficina TEXT NOT NULL,estado TEXT NOT NULL,matricula TEXT NOT NULL,nombre TEXT NOT NULL,fecha_recepcion TEXT NOT NULL,fecha_gestion TEXT NOT NULL,datos TEXT NOT NULL,persona TEXT NOT NULL,busqueda TEXT NOT NULL,duplicate_key TEXT NOT NULL UNIQUE,creation_hash TEXT NOT NULL,creator TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS disposiciones_oficina ON disposiciones_registros(oficina,estado,fecha_recepcion,id);
CREATE INDEX IF NOT EXISTS disposiciones_matricula ON disposiciones_registros(matricula,id);
CREATE TABLE IF NOT EXISTS disposiciones_eventos(id TEXT PRIMARY KEY,registro TEXT NOT NULL REFERENCES disposiciones_registros(uuid),fecha_gestion TEXT NOT NULL,accion TEXT NOT NULL,actor TEXT NOT NULL,nombre_actor TEXT NOT NULL,motivo TEXT NOT NULL,datos TEXT NOT NULL,persona TEXT NOT NULL,version INTEGER NOT NULL,request_key TEXT NOT NULL UNIQUE,request_hash TEXT NOT NULL,creado TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS disposiciones_evento_periodo ON disposiciones_eventos(fecha_gestion,registro,creado);
CREATE TABLE IF NOT EXISTS disposiciones_informes(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT NOT NULL UNIQUE,quincena TEXT NOT NULL,hash TEXT NOT NULL UNIQUE,payload TEXT NOT NULL,actor TEXT NOT NULL,creado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS draft_plaza_ajustes(plaza TEXT PRIMARY KEY,version INTEGER NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL,json TEXT NOT NULL CHECK(json_valid(json)));
CREATE TABLE IF NOT EXISTS draft_plaza_eventos(id TEXT PRIMARY KEY,plaza TEXT NOT NULL,actor TEXT NOT NULL,fecha TEXT NOT NULL,huella TEXT NOT NULL,antes TEXT,despues TEXT NOT NULL CHECK(json_valid(despues)),resultado TEXT NOT NULL CHECK(json_valid(resultado)));
CREATE INDEX IF NOT EXISTS draft_eventos_plaza ON draft_plaza_eventos(plaza,fecha);
CREATE TABLE IF NOT EXISTS draft_suplentes_fuentes(id TEXT PRIMARY KEY,titulo TEXT NOT NULL,fecha TEXT NOT NULL,creado TEXT NOT NULL,conteos TEXT NOT NULL CHECK(json_valid(conteos)));
CREATE TABLE IF NOT EXISTS draft_suplentes_registros(fuente TEXT NOT NULL REFERENCES draft_suplentes_fuentes(id),matricula TEXT NOT NULL,zona_codigo TEXT NOT NULL,zona TEXT NOT NULL,especialidad_codigo TEXT NOT NULL,especialidad TEXT NOT NULL,tc TEXT NOT NULL,estado TEXT NOT NULL,PRIMARY KEY(fuente,matricula,zona_codigo,especialidad_codigo));
CREATE TABLE IF NOT EXISTS draft_bcs_operaciones(id TEXT PRIMARY KEY,actor TEXT NOT NULL,fecha TEXT NOT NULL,huella TEXT NOT NULL,estado TEXT NOT NULL,antes TEXT NOT NULL,despues TEXT NOT NULL,resultado TEXT);
CREATE TABLE IF NOT EXISTS draft_bcs_archivos(id TEXT PRIMARY KEY,owner TEXT NOT NULL,nombre TEXT NOT NULL,mime TEXT NOT NULL,bytes INTEGER NOT NULL,sha TEXT NOT NULL,fecha TEXT NOT NULL,listo INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS draft_bcs_archivo_chunks(archivo TEXT NOT NULL REFERENCES draft_bcs_archivos(id),numero INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(archivo,numero));
CREATE TABLE IF NOT EXISTS draft_bcs_estado(id TEXT PRIMARY KEY,version INTEGER NOT NULL,datos TEXT NOT NULL CHECK(json_valid(datos)),fecha TEXT NOT NULL,actor TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS herramientas_eliminados(uuid TEXT PRIMARY KEY REFERENCES herramientas_casos(uuid),actor TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS descansos_corte(corte TEXT NOT NULL,matricula TEXT NOT NULL,plaza TEXT NOT NULL,ciclo TEXT NOT NULL,PRIMARY KEY(corte,matricula,plaza));
CREATE TABLE IF NOT EXISTS confianza_b(id INTEGER PRIMARY KEY AUTOINCREMENT,uuid TEXT UNIQUE NOT NULL,datos TEXT NOT NULL,version INTEGER NOT NULL,operador TEXT NOT NULL,actualizado TEXT NOT NULL,eliminado INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS confianza_eventos(id TEXT PRIMARY KEY,registro TEXT NOT NULL,version INTEGER NOT NULL,accion TEXT NOT NULL,operador TEXT NOT NULL,fecha TEXT NOT NULL,datos TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vacaciones_roles_madre (
 carga TEXT NOT NULL, matricula TEXT NOT NULL, inicio TEXT NOT NULL, fin TEXT NOT NULL,
 periodo TEXT NOT NULL, pago TEXT NOT NULL, rol INTEGER NOT NULL, pagina INTEGER NOT NULL,
 PRIMARY KEY(carga,matricula,inicio,fin), CHECK(fin>=inicio)
);
CREATE TABLE IF NOT EXISTS pd44_historico (
 folio INTEGER PRIMARY KEY,
 busca TEXT NOT NULL,
 datos TEXT NOT NULL CHECK(json_valid(datos) AND json_extract(datos,'$.FOLIO') IS folio)
);
CREATE TABLE IF NOT EXISTS pd44_envios(
 codigo TEXT PRIMARY KEY, accion TEXT NOT NULL, origen TEXT NOT NULL, destino TEXT NOT NULL,
 actor TEXT NOT NULL, nombre TEXT NOT NULL, fecha TEXT NOT NULL, casos TEXT NOT NULL CHECK(json_valid(casos)),
 recibido TEXT, receptor TEXT
);
CREATE INDEX IF NOT EXISTS pd44_unidad ON pd44_solicitudes(json_extract(snapshot,'$.unidad_clave'),estado,id);

CREATE TABLE IF NOT EXISTS dotacion_recepciones(
 id INTEGER PRIMARY KEY AUTOINCREMENT, solicitud TEXT UNIQUE NOT NULL,
 subcomision TEXT NOT NULL, movimiento TEXT NOT NULL, tipo TEXT NOT NULL, observaciones TEXT NOT NULL,
 matricula TEXT NOT NULL, nombre TEXT NOT NULL, fecha TEXT NOT NULL,
 emisor TEXT NOT NULL, emisor_nombre TEXT NOT NULL, destino TEXT NOT NULL, destino_nombre TEXT NOT NULL,
 relacion TEXT, derivado TEXT
);
CREATE INDEX IF NOT EXISTS dotacion_emisor ON dotacion_recepciones(emisor,id);
CREATE INDEX IF NOT EXISTS dotacion_relacion ON dotacion_recepciones(relacion);
CREATE INDEX IF NOT EXISTS dotacion_destino ON dotacion_recepciones(destino,derivado);

CREATE TABLE IF NOT EXISTS txt_administrativo(
 id INTEGER PRIMARY KEY AUTOINCREMENT, solicitud TEXT UNIQUE NOT NULL, emisor TEXT NOT NULL,
 evidencia TEXT NOT NULL, registrado TEXT NOT NULL, fecha TEXT NOT NULL, datos TEXT NOT NULL CHECK(json_valid(datos)), cancelacion TEXT, cancelado_por TEXT, cancelado_en TEXT
);
CREATE INDEX IF NOT EXISTS txt_emisor ON txt_administrativo(emisor,id);
CREATE TABLE IF NOT EXISTS txt_historico(bloque INTEGER PRIMARY KEY, cantidad INTEGER NOT NULL, contenido TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS txt_nacional(folio TEXT PRIMARY KEY, datos TEXT NOT NULL, actor TEXT NOT NULL, fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS txt_control(folio TEXT PRIMARY KEY, fecha TEXT NOT NULL, titular TEXT NOT NULL, sustituto TEXT NOT NULL, ciclo_t TEXT NOT NULL, ciclo_s TEXT NOT NULL, actor TEXT NOT NULL, registrado TEXT NOT NULL, cancelado TEXT, motivo TEXT, cancela TEXT);
CREATE INDEX IF NOT EXISTS txt_control_t ON txt_control(titular,fecha);
CREATE INDEX IF NOT EXISTS txt_control_s ON txt_control(sustituto,fecha);
CREATE TABLE IF NOT EXISTS licencias_sicip(id INTEGER PRIMARY KEY AUTOINCREMENT, clave TEXT UNIQUE NOT NULL, matricula TEXT NOT NULL, datos TEXT NOT NULL, fecha TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS licencia_matricula ON licencias_sicip(matricula,id);
CREATE TABLE IF NOT EXISTS txt_ofertas(matricula TEXT PRIMARY KEY,datos TEXT NOT NULL,consentimiento TEXT NOT NULL,fecha TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS visita_diaria(id INTEGER PRIMARY KEY,fecha TEXT NOT NULL,matricula TEXT NOT NULL,plaza TEXT NOT NULL,unidad TEXT NOT NULL,turno TEXT NOT NULL,actor TEXT NOT NULL,estado TEXT NOT NULL,nota TEXT NOT NULL,registro TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS visitas_fecha ON visita_diaria(fecha,matricula,id);
CREATE INDEX IF NOT EXISTS txt_control_dia ON txt_control(fecha,sustituto);
CREATE TABLE IF NOT EXISTS omisiones_sicip(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 matricula TEXT NOT NULL, dia TEXT NOT NULL, tipo TEXT NOT NULL,
 fecha TEXT NOT NULL, datos TEXT NOT NULL,
 UNIQUE(matricula,dia,tipo)
);

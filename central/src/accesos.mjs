export const MANUAL_NIVELACION='/api/normativas/1a74-003-037-a91f568b7bb6/archivo';
export const MODULOS=[
 ['inicio','Inicio',[['inicio','Inicio','inicio']]],
 ['cuadros','Cuadros de Reemplazo',[['cuadros.mi','Mi Cuadro de Reemplazo','cuadros'],['cuadros.postular','Solicitar Puesto de Confianza','cuadros'],['cuadros.recibidas','Solicitudes de currículum recibidas','cuadros']]],
 ['tramites','Mis Trámites',[['tramites.seguimiento','Seguimiento de mis trámites','solicitudes']]],
 ['solicitudes','Solicitudes personales',[['solicitudes.pases','Solicitar y consultar pases','pases'],['solicitudes.pecv','Mi solicitud de PECV','solicitudes']]],
 ['jefe','Jefe de Servicio',[['jefe.historial','Historial de Trabajador','bandeja'],['jefe.cobertura.nueva','Nueva solicitud de cobertura','contrato'],['jefe.cobertura.historial','Mis solicitudes de cobertura','contrato']]],
 ['personal','Departamento de Personal',[['personal.pases','Trámite de Pases','pases'],['personal.cuadros','Resumen CR','cuadros'],['personal.bandeja','Bandeja de Trámites','bandeja'],['personal.txt','TXT Administrativo','recepciones'],['personal.recepcion','Recepción de Documentos','recepciones'],['personal.dotacion','Recepción de movimientos de dotación','recepciones'],['personal.faltas','Control de Faltas','licencias'],['personal.confianza','Confianza B','bandeja'],['personal.disposiciones','Disposiciones','bandeja'],['personal.vacaciones','Vacaciones: programación e historial','solicitudes'],['personal.herramientas.nivelacion','Herramientas · Calculadora de Nivelación','herramientas'],['personal.herramientas.conceptos','Herramientas · Conceptos por primera vez','herramientas'],['personal.herramientas.reintegro','Herramientas · Reintegro de Faltas','herramientas'],['personal.normativas','Normativas y búsqueda','plantilla'],['personal.reclamaciones','Reclamaciones: inclusión y exclusión (PD44)','solicitudes']]],
 ['herramientas','Herramientas',[['herramientas.nivelacion','Cálculo de nivelación','herramientas'],['herramientas.fuerza','Fuerza de Trabajo','herramientas'],['herramientas.transporte','Pago de transporte','herramientas']]],
 ['seguimiento','Monitor de Ausentismo',[['seguimiento.ausencias','Monitor de Ausentismo','seguimientoAusencias']]],
 ['examenes','Exámenes',[['examenes','Exámenes y resultados','solicitudes']]],
 ['draft','DRAFT BCS',[['draft.admin','Administración de DRAFT','admin'],['draft.reportes','Reportes de DRAFT','admin']]],
 ['administracion','Administración',[['administracion.personal','Personal y Plazas: cuentas y permisos','admin'],['administracion.jornadas','Jornadas, descansos y tabuladores','admin'],['administracion.cortes','Historial de cortes','admin'],['administracion.unidades','Nombres de las unidades de servicio','admin'],['administracion.recepcion','Catálogo de recepción','admin'],['administracion.calculos','Supervisión de cálculos','admin'],['administracion.menu','Orden del menú lateral','admin']]]
].map(([id,nombre,hijos])=>({id,nombre,hijos:hijos.map(([id,nombre,heredado])=>({id,nombre,heredado}))}));
export const ACCESOS=MODULOS.flatMap(m=>m.hijos.map(h=>h.id));
export const VERSION_ACCESOS_TRABAJADOR='trabajador-5.45';
export const ACCESOS_TRABAJADOR_INICIALES=['inicio','tramites.seguimiento','solicitudes.pases'];
export function accesosCuenta(raw={}){const worker=String(raw.rol||'TRABAJADOR').toUpperCase()==='TRABAJADOR';return worker&&raw.accesosVersion!==VERSION_ACCESOS_TRABAJADOR?{accesosDefinidos:true,accesos:[...ACCESOS_TRABAJADOR_INICIALES]}:{accesosDefinidos:raw.accesosDefinidos===true,accesos:Array.isArray(raw.accesos)?raw.accesos.filter(x=>ACCESOS.includes(x)):[]};}
export const esAdmin=u=>['ADMIN','ADMINISTRADOR'].includes(u?.rol);
export function puede(u,...ids){const a=accesosCuenta(u);return esAdmin(u)||!a.accesosDefinidos||ids.some(id=>a.accesos.includes(id)||id==='personal.herramientas.nivelacion'&&a.accesos.includes('herramientas.nivelacion'));}
export function permisosHeredados(ids){return [...new Set(MODULOS.flatMap(m=>m.hijos).filter(x=>ids.includes(x.id)).map(x=>x.heredado))];}
export function validarRuta(u,path){u={...u,...accesosCuenta(u)};if(esAdmin(u)||!u?.accesosDefinidos)return true;
 if(path==='/api/licencias'||path==='/api/omisiones'||path==='/api/normativas/1a74-003-034-27c85569bed4/archivo')return true;
 if(path==='/api/txt')return puede(u,'personal.txt');
 if(path.startsWith('/api/confianza/'))return puede(u,'personal.confianza');
 if(path.startsWith('/api/disposiciones/'))return puede(u,'personal.disposiciones');
 if(path.startsWith('/api/herramientas/'))return puede(u,'personal.herramientas.nivelacion','personal.herramientas.conceptos','personal.herramientas.reintegro','herramientas.nivelacion');
 if(path.startsWith('/api/draft-bcs/'))return esAdmin(u)||u.accesosDefinidos&&['draft.admin','draft.reportes'].some(id=>u.accesos.includes(id));
 if(path.startsWith('/api/examenes/'))return puede(u,'examenes');
 if(path==='/api/inicio')return puede(u,'inicio');
 if(path==='/api/personal/bandeja')return puede(u,'personal.bandeja');
 if(path.startsWith('/api/personal/historial'))return puede(u,'jefe.historial');
 if(path.startsWith('/api/personal/faltas/ranking'))return puede(u,'personal.faltas');
 if(path==='/api/personal/incidencias')return puede(u,'inicio','personal.faltas','tramites.seguimiento','jefe.historial');
 if(path.startsWith('/api/admin/'))return false;
 if(path.startsWith('/api/personal/jornadas'))return puede(u,'personal.vacaciones','jefe.cobertura.nueva','jefe.cobertura.historial');
 if(path.startsWith('/api/vacaciones/mi-pecv'))return puede(u,'solicitudes.pecv');
 if(path==='/api/vacaciones/foto')return puede(u,'jefe.historial','personal.vacaciones','solicitudes.pecv','tramites.seguimiento','personal.recepcion');
 if(path.startsWith('/api/vacaciones/'))return puede(u,'personal.vacaciones','solicitudes.pecv','tramites.seguimiento','personal.recepcion');
 if(path.startsWith('/api/pd44'))return puede(u,'personal.reclamaciones','tramites.seguimiento','personal.recepcion');
 if(path===MANUAL_NIVELACION)return puede(u,'personal.normativas','personal.herramientas.nivelacion','herramientas.nivelacion');
 if(path.startsWith('/api/normativas'))return puede(u,'personal.normativas');
 if(path.startsWith('/api/contratacion'))return puede(u,'jefe.cobertura.nueva','jefe.cobertura.historial','personal.bandeja','tramites.seguimiento','personal.recepcion');
 if(path.startsWith('/api/pases'))return puede(u,'solicitudes.pases','personal.pases','personal.recepcion','tramites.seguimiento');
 if(path.startsWith('/api/seguimiento/documento')||path==='/api/seguimiento/recepcion')return puede(u,'personal.recepcion');
 if(path==='/api/mis-tramites')return puede(u,'tramites.seguimiento');
 if(path.startsWith('/api/postulaciones'))return puede(u,'cuadros.postular','cuadros.recibidas');return true;}
export function puedeOtorgar(rol,id){if(rol==='ADMIN')return true;if(id.startsWith('administracion.'))return false;if(id==='seguimiento.ausencias')return ['AREA_PERSONAL','FUERZA_TRABAJO'].includes(rol);if(id.startsWith('draft.'))return ['AREA_PERSONAL','FUERZA_TRABAJO','JEFE_SERVICIO'].includes(rol);if(id==='personal.herramientas.nivelacion')return true;if(id.startsWith('personal.'))return id==='personal.disposiciones'&&rol==='JEFE_SERVICIO'||id==='personal.normativas'||id==='personal.vacaciones'&&rol==='JEFE_SERVICIO'||['AREA_PERSONAL','FUERZA_TRABAJO'].includes(rol);if(id.startsWith('jefe.')||['cuadros.mi','cuadros.recibidas'].includes(id))return rol!=='TRABAJADOR';return true;}

// La delegación se gestiona aparte. Nunca se obtiene al seleccionar módulos.
export const operativos=ACCESOS.filter(id=>!id.startsWith('administracion.')&&id!=='draft.admin')
export const inicialesGestor=['inicio','tramites.seguimiento','solicitudes.pases','solicitudes.pecv','jefe.historial','jefe.cobertura.nueva','jefe.cobertura.historial','personal.pases','personal.bandeja','personal.txt','personal.recepcion','personal.faltas','personal.vacaciones','personal.normativas']

export const puedeMonitorear=u=>esAdmin(u)||(['AREA_PERSONAL','FUERZA_TRABAJO'].includes(u?.rol)&&u.accesosDefinidos===true&&u.accesos?.includes('seguimiento.ausencias')===true)

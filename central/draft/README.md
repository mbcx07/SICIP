# Draft público conectado a SICIP (5.78)

Adaptación de `mbcx07/draftbcs`, revisión `f12bea4`. Entrada pública independiente `/draft/`, sin matrícula. Enlace desde Inicio. No carga el bootstrap, padrón ni sesión autenticada de SICIP.

## Fuentes y prioridad

- `GET /api/public/draft` consulta el corte **activo y validado** de D1 en cada petición. Médico Familiar / Médico No Familiar, sin ocupante; las restringidas y las asignadas manualmente en el Draft no se publican. No se importan ni duplican plazas para esta página.
- Clave única: número de plaza normalizado. La base de plazas determina ocupación, categoría, turno y adscripción. Los catálogos del mismo corte resuelven la unidad y localidad. La fuente de promoción original conserva especialidades identificadas, contactos, prestaciones, información salarial y multimedia.
- MO 00 sin titular: definitiva; las que conservan titular y no tienen MO definitiva se identifican como no definitivas. Códigos sin interpretación o inconsistencias quedan por validar. La aclaración del administrador para la plaza 1392 se guarda como ajuste puntual; no redefine MO 62 para otras plazas ni altera la nómina.
- El editor anterior Administración → **Plazas médicas · Draft** (5.78) permitía editar la promoción y ocultar/restablecer valores. Ajustes en `draft_plaza_ajustes`, clave plaza; auditoría inmutable en `draft_plaza_eventos`, con actor, motivo y clave de reintento. Control de versión y de la revisión de origen. Al cambiar una fuente, el campo anterior se ignora y se señala para revisar; los ajustes de otros campos se conservan. No se puede anunciar como definitiva una plaza que conserva titular.
- Las actualizaciones quincenales entran al activar el nuevo corte, sin repetir esta carga. La página vuelve a consultar cada minuto mientras está visible. Las ediciones de especialidades en el programa original se cruzan por plaza; los ajustes explícitos de SICIP prevalecen mientras su fuente no cambie. Los datos oficiales de plazas prevalecen sobre los valores iniciales de promoción.

## Jubilables

Proyección con la antigüedad reconocida del mismo corte. RJP previo al convenio 2005: mujeres 27 años / hombres 28, artículo 20, CCT 2025–2027 p. 422. Horizonte próximo: hasta 3 años convencionales (360 días por año, como el desglose de la fuente). Quien ya alcanza el mínimo no se vuelve a contar en próximos tres años. Ingresos posteriores al 15/10/2005: no aplicar 27/28; confirmar régimen y edad. Convenio adicional, cláusulas 3/5, p. 547: 60 años y 35 años de servicio, bonificación de un año a mujeres; nueva generación/AFORE diferenciada en cláusula 157, p. 79. No equivale a concesión del derecho ni convierte plazas ocupadas en vacantes.

Datos faltantes o sexo/CURP contradictorios quedan pendientes. Matrícula única en totales estatales; una persona puede pertenecer a más de una unidad. Sólo agregados en la página pública; nombres y matrículas únicamente en la consulta interna autenticada de Administración. No se infieren especialidades individuales a partir de un servicio genérico.

## Suplentes

`LISTADO 08 MNF.pdf`, corte al 30/11/2026: importación versionada por SHA-256, 110 registros únicos, 71 tipo 08 activos y 39 tipo 02 excluidos del contador. Verificado con extracción de texto y geometría independientes. Fuente y registros en `draft_suplentes_fuentes`/`draft_suplentes_registros`; una referencia activa en `settings`. No se borra el histórico al cargar otro listado. Conteos DISTINCT por zona/especialidad, sin matrículas ni nombres en la respuesta pública. Para Medicina Familiar se indica que este listado corresponde sólo a Médico No Familiar.

## Construcción y protección

`npm ci --prefix central` y `npm ci --prefix central/draft`, después el build general (`central/README.md`). JS y CSS locales; sin CDN de React/Tailwind/Firebase. Migración exclusivamente aditiva: `draft/schema.sql`; no importar snapshots ni modificar cuentas, roles o documentos al desplegar.

La API nunca devuelve el documento de promoción original, aspirantes, asignaciones ni identidades de jubilables/suplentes. La entrada pública no incluye Gestión, Reportes ni datos privados. Desde 5.80, ambos modos están integrados en la entrada autenticada `/draft-bcs/`, con comprobación de permisos en el servidor. Las nuevas capturas se guardan exclusivamente en D1 privado; no se escriben en el Firebase original.

## Corrección del visualizador (5.79)

La presentación pública vuelve a su diseño original: sin bloques de personal en portada/catálogo ni filtros añadidos. Sólo dos números al abrir la vacante, con sus etiquetas originales. `vacancyCounts` cruza especialidad y zona, normaliza equivalencias documentales y resuelve la zona con el hospital del catálogo. Una especialidad sin identificar permanece sin dato; no hereda el total general de la categoría.

**Gestión del DRAFT original es la fuente de esos contadores**: `jubilables` (una persona por matrícula, con especialidad/hospital editables) y `zoneSubstitutes` (cantidad por especialidad/zona). Una recaptura del mismo total reemplaza el valor anterior; no se suma. Un catálogo vacío es una decisión explícita del operador y no revive una importación anterior. El archivo de 08 se trasladó también a ese catálogo, con 71 suplentes, excluyendo TC 02. Los cambios de Gestión se leen al abrir la vacante y en la actualización periódica. No se publican nombres ni matrículas.

Los detalles de promoción existentes (especialidad, localidad, unidad y turno) se conservan y reflejan las ediciones de Gestión. El corte oficial sigue decidiendo que la plaza sea médica y esté vacante; una asignación de Gestión tampoco se publica como disponible. Se añadieron las 20 vacantes faltantes al catálogo original para poder administrarlas, conservando exactamente sus 55 registros previos, incluidos los 32 asignados. No se reemplazan expedientes ni asignaciones. La proyección RJP de SICIP continúa separada y no sustituye la lista que el operador administra en Gestión.


## DRAFT BCS integrado (5.80)

El módulo **DRAFT BCS → Administración / Reportes** integra las funciones del programa original, incluida la edición de localidades. Administración tiene acceso completo; los demás usuarios requieren permisos explícitos `draft.admin` o `draft.reportes`. Reportes permite consultar y exportar sin editar. El editor anterior enlaza al módulo integrado.

La fuente canónica es `draft_bcs_estado`, registro `principal`, en D1. La migración inicial conservó todos los campos de la fuente original, incluidas plazas asignadas, suplentes y prospectos; el Firebase original permanece intacto como respaldo. La API pública prefiere esta fuente privada y sólo expone la proyección de promoción. La ocupación oficial continúa limitando qué plazas se publican. Las eliminaciones de promoción no borran plazas oficiales ni trámites.

Las ediciones se confirman con **Guardar cambios en la nube**. El servidor combina cambios concurrentes de registros distintos y rechaza conflictos sobre el mismo registro. Las operaciones tienen clave idempotente y auditoría; un error conserva los cambios para reintentar. Reportes utiliza datos confirmados y ofrece CSV, PowerPoint e impresión/PDF. La publicidad consulta los cambios guardados al abrir y periódicamente.

Los documentos e imágenes del personal se almacenan en `draft_bcs_archivos` y sus fragmentos privados, con comprobación de sesión y permisos para descargar. No se copian al directorio público. Aplicar exclusivamente la migración aditiva `management/schema.sql`; nunca reinicializar `draft_bcs_estado` al desplegar. Los valores anteriores de ajustes por plaza se conservan por compatibilidad; el nuevo operador administra desde DRAFT BCS.

### Especialidad del área de responsabilidad (5.80.1)

Cuando la promoción no tiene especialidad o conserva el marcador «Especialidad por confirmar», utilizar `area_responsabilidad_nombre` (Descripción AR) del corte oficial. Conservar las especialidades editadas explícitamente. Se corrigieron los 16 marcadores iniciales por medio del guardado auditado de DRAFT BCS, respaldando el estado anterior y comprobando que los demás campos y catálogos permanecen iguales.

### Presentación y reinicio de captación (5.81)

Textos con ajuste de línea, títulos e indicadores centrados, tablas con desplazamiento propio y barras verdes redondeadas compartidas por las entradas pública y privada. Revisado desde 360 px hasta escritorio. Por instrucción expresa del administrador se respaldó el estado y se retiraron 66 suplentes captados, 81 aspirantes y 32 asignaciones del proceso anterior mediante la API auditada; se conservaron las 75 plazas, sus especialidades y los catálogos de referencia. La ocupación del padrón oficial continúa limitando la publicación de vacantes. Este reinicio fue una operación única: nunca ejecutarlo al desplegar ni al iniciar la aplicación.

### Reportes institucionales (5.82)

Reportes incorpora encabezado IMSS / OOAD / Departamento de Personal, fecha de corte local, tablas verdes con filas alternadas y estilos propios para PDF horizontal. La presentación PowerPoint usa formato panorámico, portada institucional, resumen ejecutivo, distribución por especialidad y anexos paginados de seis registros con pie y numeración. Aclara que el catálogo de gestión no equivale al universo público validado por ocupación. Se verificó la generación de PowerPoint y su conversión real a PDF con datos sintéticos; no se capturan ni alteran registros al exportar.

### Propuesta económica mensual (5.88.1)

Actualización solicitada el 02/12/2026: sueldo 13,357.96; renta 11,507.88; concepto 15 12,432.92; sobresueldo 4,973.16; estímulos 15,458.30; atención integral 4,102.86; otras ayudas 5,913.58; deducciones 17,361.20. Percepciones 67,746.66; neto mensual estimado 50,385.46. Los beneficios anuales no se modifican.

`salaryConfig.otherHelp` conserva el total de Otras ayudas aportado, sin inventar un reparto entre conceptos. Si existe, reemplaza la suma de tres componentes heredados en la proyección y el editor; esos valores anteriores se conservan por compatibilidad y no se suman otra vez. En fuentes antiguas sin el total agregado, la presentación conserva su suma original. Actualizar por la API auditada con respaldo y control de concurrencia; no inicializar ni reemplazar el resto del estado de promoción.

### Orden de plazas y asignaciones (5.88.2)

La pestaña Plazas de DRAFT BCS ordena numéricamente los identificadores, de menor a mayor, al consultar, agregar, editar o recargar. Se ordena una copia filtrada para la vista: no se reescriben ni renumeran las plazas guardadas. El aviso al preparar una asignación precisa que debe confirmarse con Guardar cambios en la nube para retirarla de la publicidad. La proyección pública existente excluye `ASSIGNED` y mantiene el registro privado, mientras el detalle público abierto se cierra al recibir la consulta actualizada. Prueba sintética: orden 1/2/3/10 tras agregar/guardar/recargar, asignación conservada en gestión y ausente de API/catálogo públicos, sin identidades expuestas. No se hicieron asignaciones de prueba en producción.

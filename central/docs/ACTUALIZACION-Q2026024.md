# Actualización del padrón y nómina · 12 de diciembre de 2026

El corte activo es **2026024**. Se integraron los cuatro archivos entregados por Administración:

- `TODAS LAS PLAZAS CON VACANTES 202624.xlsx`.
- `TODAS LAS MATRICULAS 2026024.xlsx`.
- `INC DIARIAS LIC MOISES NOVIEMBRE.xlsx`.
- `TRANSAC PROG WEB LIC MOISES NOVIEMBRE.xlsx`.

## Padrón

| Datos | Registros |
| --- | ---: |
| Matrículas después de depuración y complemento de Mando | 13,312 |
| Plazas | 5,517 |
| Plazas con ocupante | 5,291 |
| Plazas sin ocupante | 226 |
| Antigüedades disponibles en origen | 5,174 |

La fuente principal es **Todas las plazas**. La pestaña **VACANTES** contiene 157 referencias complementarias, todas presentes en el consolidado; no sustituye al consolidado ni determina su total de vacantes.

Se excluyeron del corte nuevo 245 matrículas antiguas cuya identidad coincidió con un ocupante vigente. Cinco posibles coincidencias con evidencia insuficiente se conservaron para revisión. No se borraron cuentas, trámites ni cortes históricos. Se mantuvo el complemento de Nómina de Mando y los catálogos anteriores que no se reemplazaron en esta entrega.

La pestaña del archivo de matrículas conserva el título `TODAS LAS MATRICULAS 2026023`. La carga usa **2026024**, conforme al nombre del archivo y a la entrega del usuario, y registra el título original como procedencia. Los dos campos de adscripción IP se conservaron por separado, aunque sus encabezados sólo difieren en una tilde. Los códigos de tipo de plaza y marca de ocupación conservan dos posiciones.

Las 117 plazas ocupadas con antigüedad `#N/A` conservan esa ausencia de información; no se inventaron antigüedades. Las personas incorporadas únicamente como referencia de titular conservan vacíos los datos de situación y contratación desconocidos.

## Nómina e incidencias

Se cruzaron 115,115 incidencias diarias y 10,628 transacciones con el histórico anual vigente. Se agregaron **61,199** hechos, se actualizaron **56,076** referencias existentes y se evitaron **8,468** repeticiones idénticas. Las fases E/I/V/T permanecen como metadatos del procesamiento.

El resultado contiene **679,387 incidencias** y **88,777 transacciones**, distribuidas en **6,062 historiales de matrícula/año** para 6,050 trabajadores. Se conservaron los hechos anteriores y la cobertura de enero a octubre. El archivo de transacciones incluye movimientos programados posteriores a noviembre, hasta marzo de 2027, que se conservaron en sus fechas originales.

El importador también reconoce correcciones de importe y horas inicial/final en una referencia ya existente. Una corrección no crea otro evento. Los importes permanecen en la fuente privada; las estadísticas del trabajador conservan su presentación en días, horas y pases. AD sigue excluido de las estadísticas.

## Validación y conservación

Antes de activar se respaldaron el padrón anterior, los historiales activos, el índice de faltas, las unidades, las jornadas, Mando, DRAFT y las capturas operativas. Se compararon todos los registros de las cuatro tablas del nuevo corte y todos los payloads de los 6,062 historiales contra la preparación validada. Se reconstruyó el índice de faltas con 3,462 fechas únicas por trabajador.

Ambas versiones se activaron mediante una sola actualización condicionada a las versiones anteriores esperadas. Las versiones previas permanecen disponibles. La actualización de datos no requiere sustituir el código de la aplicación ni modificar permisos, contraseñas o asignaciones de unidad.

Pruebas: seis comprobaciones del importador, tres de depuración y 22 de estadísticas, ausentismo y pases. Los respaldos, archivos normalizados y detalles de conciliación contienen datos privados y se guardan fuera de Git y de los archivos públicos.

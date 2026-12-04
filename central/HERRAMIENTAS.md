# Herramientas de Personal · 2026–2027

Ubicación: Departamento de Personal → Herramientas → Calculadora de Nivelación / Conceptos por primera vez / Reintegro de Faltas. Se usan las matrículas del corte central seleccionado, con el corte vigente por defecto; no se importaron las bases de trabajadores antiguas de los libros.

Se extrajeron 292 categorías de nivelación y 743 filas de conceptos. En conceptos, 292 filas contienen las 23 tarifas y 451 tienen columnas ausentes. Las celdas ausentes siguen ausentes: los cálculos que las requieran se bloquean. Las categorías con etiquetas repetidas se distinguen por la fila de origen.

Nivelación usa MV ×1.4, nocturno ×2.3334, acumulada ×3.5, unidades enteras, tabla de antigüedad para concepto 22 y límite de 35% SQ salvo R51/CRM. Por confirmación del usuario, los conceptos 50 y 20 se capturan y calculan por separado para titular y suplente, incluso si coinciden. Las demás bases conservan las fórmulas aportadas, incluida la base del 22 del suplente. El motor conserva un modo interno de reproducción histórica para contrastar las fórmulas originales en pruebas, pero la captura nueva exige conceptos independientes. La prueba de referencia reproduce el importe 1492.4358850417946 del archivo, con tolerancia numérica menor a una milmillonésima.

Conceptos reutiliza las reglas de captura SIAP del cuadro de decisiones 2026 ya incorporadas en PD44, con las tarifas nuevas. No representa los campos de días, horas o porcentajes como pago en pesos. Las discrepancias previamente identificadas (008 y cifra control del 015) se conservan como pendientes de revisión, sin aplicarlas a solicitudes PD44 automáticamente. Los conceptos sin regla validada se bloquean.

Los casos se recalculan en el servidor y se guardan en D1 con entradas, resultado, matrícula, corte, relación/lote, actor, versión y huella del archivo tabulador. Se exige revisar la aplicación del tabulador al caso; el nombre del archivo no establece por sí mismo su fecha legal inicial. Los reintentos del mismo guardado son idempotentes. Las cancelaciones conservan los cálculos originales en el historial y auditoría.

La consulta se actualiza en línea cada 10 segundos mientras esté visible, admite filtros y exporta todos los resultados por páginas a XLSX o a un informe imprimible/guardable como PDF. El detalle exporta el desglose. No se guardan casos en almacenamiento local del navegador. Las funciones antiguas de Fuerza de Trabajo no se migran ni se eliminan sus registros en esta entrega; la nueva herramienta central mantiene su propio historial.

## Reintegro de Faltas

El tercer archivo aporta su tabulador y justificaciones. El reintegro captura el importe realmente descontado en el tarjetón, genera el importe negativo del 172, su cifra de control y los movimientos del histórico. La inclusión estima `(sueldo + 011 + 015) / 15 / 8 × horas`, pero queda en revisión mientras no se capture un importe confirmado con su referencia: las fórmulas originales apuntan a columnas incorrectas. No se ejecutan macros ni enlaces externos.

Los meses se derivan de la tabla C23:G34 del libro: 172/672/622 con dos meses de desfase; DP/151/49B al mes siguiente; 55A seis meses después. Para TC08 se añaden 680 y SDI. La incidencia del año anterior se muestra en meses 14 y 15 conforme a la nota del libro, sin duplicar importes ni asignarlos a ambos meses automáticamente. Se evalúa el año de la quincena de proceso, no el reloj del equipo. Cada incidencia se registra por día.

El encabezado interno del tabulador aún dice 2025–2026 aunque el archivo se aportó como 2026–2027. Se conserva esta observación en pantalla y salida. Los meses y referencias se presentan para revisión del operador. El detalle imprimible incluye las columnas de modificación al histórico y la exportación XLSX agrega una hoja de movimientos de acumulados.

## Relación de nivelación y supervisión (5.84)

El historial muestra el operador autenticado y la fecha de elaboración. Filtros por nombre/matrícula de operador y día local UTC−7 se aplican en servidor a consulta, total, paginación e impresión/exportación. No se inventan nombres en históricos que no los conservaron. El PDF de relación utiliza las doce columnas del formato entregado: matrícula, concepto 10, unidades enteras (CAPTURA D25), importe, quincenas inicial/final, control 9996, observaciones, nombre, categoría sustituto, categoría a nivelar y cifra de control. Incluye logo IMSS, OOAD, Departamento de Personal y operadores/días consultados. Los registros cancelados se conservan y se advierten si el filtro los incluye.

Fuente confirmada de Nivelación: `Tabulador 26-27.xlsx`, Hoja1, 292 categorías verificadas por puesto, sueldo nuevo G, conceptos H/I/J/K/P/Q/R y SMI AD. Se conservaron identificadores y tabla de antigüedad. Sus nombres y tarifas coinciden con la fuente anterior; cambia la referencia y huella al archivo confirmado. `scripts/actualizar-tabulador-nivelacion.py` valida encabezados, tarifas y unicidad; no importa trabajadores, no modifica otras herramientas y no reemplaza cálculos históricos.

## Historial de nivelación como relación (5.85)

La tabla del historial muestra las mismas doce columnas y valores del PDF, además de selección, operador y acceso al caso. Filtros por columna se aplican en servidor a todas las páginas, totales y selección global. Mantiene filtros por operador, fecha local, lote y estado. Se puede marcar individualmente, seleccionar los registros consultados o todos los resultados filtrados (máximo 5000). Cambiar filtros limpia la selección. Imprimir/PDF y Excel utilizan únicamente los seleccionados y releen sus registros antes de generar el documento; no se imprime implícitamente toda la consulta. Una actualización automática no altera selecciones activas. Se conservan permisos, capturas y auditoría anteriores, sin migraciones destructivas.

## Filtros desplegables y eliminación (5.86)

Cada encabezado abre un cuadro independiente con valores únicos, conteos, búsqueda y selección por casillas, como Excel; no hay fila de entradas en la tabla. Los valores se consultan en servidor con paginación y respetan los demás filtros. Seleccionar todo utiliza exclusiones para conservar correctamente valores aún no descargados. Los filtros se pueden quitar o cancelar, y los activos se distinguen en dorado. Las entradas de operador/día/lote están agrupadas en un apartado plegable. Tabla y casillas centradas.

El botón Eliminar requiere confirmación y versión vigente. Marca el registro en `herramientas_eliminados` y registra el actor/fecha en auditoría, sin borrar el cálculo original ni sus tarifas. Los eliminados no se listan, no aportan valores al filtro y no se pueden imprimir por selección anterior. La migración es exclusivamente aditiva (`CREATE TABLE IF NOT EXISTS`); conservar respaldos y registros existentes.

### Encabezados estables (5.86.1)

La celda completa del título abre su filtro, sin botón o flecha adicional junto al texto. Altura de 72 px y columnas de ancho fijo; activar o quitar un filtro conserva el contenido y las dimensiones del encabezado. El filtro activo se indica con una línea dorada superpuesta, sin modificar el espacio del texto. Verificado mediante comparación de dimensiones antes/después de filtrar, junto con selección PDF, eliminación y vista móvil.

## Aviso R51 / CRM (5.87)

Se cotejó 1A74-003-037, punto 5.2.18, páginas 8–9. Con cambio de rama registrado en categoría igual, paga 100% de la diferencia. Sin requisito, para los supuestos de autorización del punto, paga la diferencia sin exceder 35% del salario de la persona nivelada. El porcentaje límite se calcula sobre el salario, no sobre la diferencia. La base de cómputo sigue el Excel aportado: SMI actual (con concepto 22) / 30 × días a pagar. El cálculo numérico anterior se conserva; se añade desglose estructurado con si topa, porcentaje pagado de diferencia, porcentaje de diferencia respecto del salario y porcentaje de pago respecto de esa base, incluyendo casos sin diferencia o al límite.

El aviso aparece en revisión y en el detalle de cálculos nuevos, con sustento en línea y enlace al PDF original autenticado desde la captura R51/CRM. Se conserva esa explicación en el resultado de cada caso nuevo. Las capturas anteriores no se recalculan ni se modifican. Casos de prueba: inferior/igual/superior al límite, con requisito y diferencia cero; navegador PC/móvil y PDF normativo disponible.

## Control escalafonario (5.88)

`nivelacion-escalafones.json` transcribe los 19 cuadros / 120 categorías aportados el 02/12/2026. Todos los nombres se cotejaron contra las 292 categorías de Nivelación, normalizando sólo espacios, tildes y puntuación. No se reasignan ramas por similitud ni por importe común entre cuadros. Los importes 002 del cuadro ordenan los niveles de esa referencia; no reemplazan las tarifas vigentes del cálculo.

Para origen y destino del mismo cuadro, permite únicamente el siguiente importe estrictamente superior. Empates representan un mismo nivel y todas sus categorías son alternativas. Rechaza saltos, destino igual/inferior y ausencia de nivel superior, en interfaz y servidor (tanto calcular como guardar). No afecta categorías fuera de los cuadros ni traslada el bloqueo a otra rama. El indicador R51/CRM sigue gobernando la regla de pago y no habilita saltos dentro de la misma rama. Sustento: 1A74-003-037, 5.2.8, p. 7; cambio de rama definido en 4.3, p. 3; criterios de pago en 5.2.18, pp. 8–9. No equivale a autorización de una plaza ni sustituye los demás requisitos del manual.

El botón Cuadros escalafonarios muestra la referencia filtrable por rama/categoría, marca origen/destino e inmediatas, y enlaza al manual. Los casos nuevos guardan la versión y resultado de esta validación. Los históricos no se recalculan ni se borran; al copiar uno, se valida la nueva captura. Pruebas exhaustivas de todos los pares de cada cuadro, empates, nombres, ramas distintas, validación API y captura PC/móvil.

## Acceso puntual a Nivelación (5.90)

El permiso explícito `personal.herramientas.nivelacion` permite abrir Nivelación desde Departamento de Personal → Herramientas sin cambiar el rol de Jefe de Servicio. No habilita Conceptos por primera vez ni Reintegro de Faltas. Las cuentas de Área de Personal con permisos definidos también respetan esa selección. Calcular y guardar releen los permisos vigentes; las modificaciones de accesos conservan contraseñas y capturas, invalidan las sesiones anteriores y registran la operación administrativa. Pruebas API de autorización, revocación y cálculo, y navegador en PC y celular con cuentas sintéticas.

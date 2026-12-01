# Draft 2026 público

Adaptación del catálogo de `mbcx07/draftbcs`, revisión `f12bea4`, dentro de SICIP.

- Entrada independiente: `/draft-2026/`. No carga el bootstrap autenticado, padrón, perfiles ni service worker de SICIP.
- Consulta: `GET /api/public/draft-2026`, sin matrícula. El Worker lee la fuente existente `draft2026-af96b/app_data/current_state` en Firebase y proyecta sólo campos de promoción. No devuelve el documento original, aspirantes, asignaciones, matrículas ni identidades de jubilables; éstos se reducen a especialidad para contar.
- La consulta se actualiza al abrir y cada minuto mientras la página está visible. Las fallas se muestran con opción de reintentar; no se sustituyen por plazas iniciales inventadas.
- Sólo se anuncian posiciones `AVAILABLE`. Se conservan sedes, contactos institucionales, material multimedia, prestaciones e información salarial de la fuente.
- La integración no escribe en Firebase ni D1. Los modos Gestión y Reportes del proyecto original no se distribuyen en el portal público. Su administración original continúa en el proyecto de origen.

Para construir desde un checkout limpio: `npm ci --prefix central` y `npm ci --prefix central/draft`; después utilizar el build general documentado en `central/README.md`. El build genera JS y CSS locales, sin CDN de React/Tailwind/Firebase. `npm run check --prefix central/draft` valida TypeScript; `node --test central/tests/draft-publico.test.mjs` prueba la frontera pública y las rutas protegidas.

La fuente original contiene controles de acceso implementados en el cliente y un documento compartido accesible sin autenticación. La proyección evita replicar esa exposición en la API de SICIP; no cambia las reglas del proyecto Firebase ajeno. Migrar la gestión y cerrar esa lectura requiere coordinar la aplicación original y sus reglas, para no interrumpirla.

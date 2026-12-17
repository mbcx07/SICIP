import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
await build({absWorkingDir:fileURLToPath(new URL('.',import.meta.url)),entryPoints:['../src/notificaciones-dispatch.mjs'],outfile:'dist/dispatch.mjs',bundle:true,platform:'browser',format:'esm',target:'es2022',external:['cloudflare:*'],inject:['../src/firestore-inject.mjs']})

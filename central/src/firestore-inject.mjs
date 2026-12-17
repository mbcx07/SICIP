import {env} from 'cloudflare:workers'
import {authorizedFetch} from './firestore-auth.mjs'
const privateFetch=authorizedFetch(()=>env.SICIP_FIRESTORE_PKCS8)
export {privateFetch as fetch}

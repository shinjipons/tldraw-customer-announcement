import { createHandlers } from '../server/handlers.js'
import { openStore } from '../server/store.js'

const { mcp } = createHandlers(openStore())

/** The address of the connector: a function on Vercel. While developing, vite.config.ts answers instead. */
export const config = { maxDuration: 60 }
export default { fetch: mcp }

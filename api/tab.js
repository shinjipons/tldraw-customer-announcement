import { createHandlers } from '../server/handlers.js'
import { openStore } from '../server/store.js'

const { tab } = createHandlers(openStore())

/** Where the app waits for requests from the AI agent: a function on Vercel. While developing, vite.config.ts answers instead. */
export const config = { maxDuration: 60 }
export default { fetch: tab }

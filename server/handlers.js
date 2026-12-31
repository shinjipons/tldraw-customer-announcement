import { answerAgent } from './mcp.js'
import { openRelay, RelayError } from './relay.js'

const NONE = 'The AI agent is not set up here. The README explains how to add a message store.'

/** What the app and the AI agent ask, at /api/tab and /api/mcp. */
export function createHandlers(store) {
  const relay = store && openRelay(store)
  return {
    async mcp(request) {
      if (!relay) return Response.json({ error: NONE }, { status: 503 })
      if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
      return answerAgent(request, relay)
    },
    async tab(request) {
      if (!relay) return Response.json({ error: NONE }, { status: 503 })
      // Other websites have no business here.
      const origin = request.headers.get('origin')
      if (request.method !== 'POST' || (origin && new URL(origin).host !== request.headers.get('host'))) return Response.json({ error: 'Not allowed.' }, { status: 403 })
      try {
        return Response.json(await relay.tab(request), { headers: { 'Cache-Control': 'no-store' } })
      } catch (error) {
        if (error instanceof RelayError || error instanceof SyntaxError) return Response.json({ error: error.message }, { status: 400 })
        console.error(error)
        return Response.json({ error: 'The server has a problem. Try again in a minute.' }, { status: 500 })
      }
    },
  }
}

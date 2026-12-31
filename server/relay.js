import { randomBytes, randomInt } from 'node:crypto'

/**
 * Passes requests from an AI agent to the browser tab that it was paired with, and the answers back.
 * The tab has a secret key. It shows a code that works once. An agent that has the code gets a secret key of its own,
 * which works until the tab stops, or asks for another code.
 */

/** Without letters and numbers that look alike. */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 8
export const CODE_SECONDS = 600
/** How long one question to the server can take. The tab asks again right after. */
const POLL_SECONDS = 20
/** A tab that did not ask for this long is gone. */
const TAB_SECONDS = 90
const AGENT_SECONDS = 12 * 3600
const ANSWER_SECONDS = 45
const MESSAGE_SECONDS = 60
/** For everyone together, per minute. Guessing a code would take ages at this rate. */
const MOST_WRONG_CODES = 60
const MOST_STARTS = 120
/** For one agent, per minute. */
const MOST_DOWNLOADS = 60
/** Vercel's limit is 4.5 MB. */
const MOST_BYTES = 4_000_000

const newKey = () => randomBytes(32).toString('base64url')
const isKey = (value) => typeof value === 'string' && /^[\w-]{43}$/.test(value)
const newCode = () => Array.from({ length: CODE_LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join('')

export class RelayError extends Error {}

export function openRelay(store) {
  /** A code for this tab. Whoever was paired with it before no longer is. */
  async function showCode(tab) {
    const before = JSON.parse((await store.get(`tab:${tab}`)) ?? '{}')
    const code = newCode()
    await store.drop(`code:${before.code}`, `agent:${before.agent}`, `in:${tab}`, `held:${tab}`)
    await store.set(`tab:${tab}`, JSON.stringify({ code }), TAB_SECONDS)
    await store.set(`code:${code}`, tab, CODE_SECONDS)
    return { tab, code, seconds: CODE_SECONDS }
  }

  /** The tab that this agent is paired with. */
  async function tabOf(agent) {
    const tab = isKey(agent) ? await store.get(`agent:${agent}`) : null
    const state = tab && JSON.parse((await store.get(`tab:${tab}`)) ?? '{}')
    if (state?.agent !== agent) throw new RelayError('The app is not connected. Ask the user to open it, turn on "Connect to Claude" under Options, Edit with Claude, and give you the code it shows. Then use connect.')
    return tab
  }

  const fromTab = {
    async start() {
      if ((await store.count('starts', 60)) > MOST_STARTS) throw new RelayError('Too many people are connecting right now. Try again in a minute.')
      return showCode(newKey())
    },
    code: ({ tab }) => showCode(tab),
    /**
     * Waits for the next request. `got` is the last one that arrived, so one that was lost on the way is sent again.
     * `listener` changes when the page is reloaded, with `fresh` the first time. The wait from before can go on for a
     * while and take a request that nobody is there to receive, so it passes that on.
     */
    async poll({ tab, got, listener, fresh }) {
      if (!(await store.keep(`tab:${tab}`, TAB_SECONDS))) return { gone: true }
      if (fresh) await store.set(`listener:${tab}`, String(listener), AGENT_SECONDS)
      const held = await store.get(`held:${tab}`)
      if (held && JSON.parse(held).id !== got) return JSON.parse(held)
      const message = await store.wait(`in:${tab}`, POLL_SECONDS)
      if (!message) return {}
      if ((await store.get(`listener:${tab}`)) !== String(listener)) {
        await store.push(`in:${tab}`, message, MESSAGE_SECONDS)
        return { gone: true }
      }
      await store.set(`held:${tab}`, message, MESSAGE_SECONDS)
      return JSON.parse(message)
    },
    async reply({ tab, id, result, error }) {
      await store.push(`out:${tab}:${id}`, JSON.stringify(error ? { error: String(error) } : { result }), MESSAGE_SECONDS)
      return {}
    },
    async stop({ tab }) {
      const { code, agent } = JSON.parse((await store.get(`tab:${tab}`)) ?? '{}')
      await store.drop(`tab:${tab}`, `code:${code}`, `agent:${agent}`, `in:${tab}`, `held:${tab}`, `listener:${tab}`)
      return {}
    },
  }

  return {
    /** Everything the app asks. */
    async tab(request) {
      const body = await request.text()
      if (body.length > MOST_BYTES) throw new RelayError('This is too large to send.')
      const { action, ...input } = JSON.parse(body)
      if (!Object.hasOwn(fromTab, action)) throw new RelayError('Unknown action.')
      if (action !== 'start' && !isKey(input.tab)) throw new RelayError('Unknown tab.')
      return fromTab[action](input)
    },

    /** Trades a code for the key that an agent needs for everything else. */
    async pair(typed) {
      const code = String(typed).toUpperCase().replace(/[^A-Z0-9]/g, '')
      const wrong = 'This code is not right, was used before or is older than 10 minutes. Ask the user for the code that the app shows now, under Options, Edit with Claude.'
      if (Number(await store.get('wrong-codes')) >= MOST_WRONG_CODES) throw new RelayError('Too many wrong codes. Wait a minute.')
      const tab = code.length === CODE_LENGTH ? await store.take(`code:${code}`) : null
      const state = tab && JSON.parse((await store.get(`tab:${tab}`)) ?? '{}')
      if (state?.code !== code) {
        await store.count('wrong-codes', 60)
        throw new RelayError(wrong)
      }
      const agent = newKey()
      await store.set(`tab:${tab}`, JSON.stringify({ agent }), TAB_SECONDS)
      await store.set(`agent:${agent}`, tab, AGENT_SECONDS)
      await store.push(`in:${tab}`, JSON.stringify({ id: newKey(), paired: true }), MESSAGE_SECONDS)
      return agent
    },

    /** Lets a paired agent get things from the web, and nobody else. */
    async allowDownloads(agent, count) {
      await tabOf(agent)
      for (let i = 0; i < count; i++) {
        if ((await store.count(`web:${agent}`, 60)) > MOST_DOWNLOADS) throw new RelayError('Too many downloads. Wait a minute.')
      }
    },

    /** Asks the paired tab to do something, and waits for the answer. */
    async ask(agent, method, params = {}) {
      const tab = await tabOf(agent)
      const id = newKey()
      await store.push(`in:${tab}`, JSON.stringify({ id, method, params }), MESSAGE_SECONDS)
      const answer = await store.wait(`out:${tab}:${id}`, ANSWER_SECONDS)
      if (!answer) throw new RelayError('The app did not answer in time. It may still have made the change, so look with get_clip before you try again.')
      const { result, error } = JSON.parse(answer)
      if (error) throw new RelayError(error)
      return result
    },
  }
}

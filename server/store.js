import { createClient } from 'redis'

/**
 * Where a function leaves a message for another one, because functions on Vercel don't share memory.
 * Everything in it deletes itself after a while.
 */

/** For one computer: `npm run dev` and `npm run preview`. The messages outlive a restart after a change to the code. */
function inMemory() {
  const { values, waiting } = (globalThis.announcementMessages ??= { values: new Map(), waiting: new Map() })
  const read = (key) => {
    const entry = values.get(key)
    if (entry && entry.until > Date.now()) return entry
    values.delete(key)
  }
  const write = (key, value, seconds) => {
    const until = Date.now() + seconds * 1000
    values.set(key, { value, until })
    setTimeout(() => read(key), seconds * 1000 + 10).unref()
  }
  return {
    get: async (key) => read(key)?.value ?? null,
    set: async (key, value, seconds) => write(key, value, seconds),
    keep: async (key, seconds) => {
      const entry = read(key)
      if (entry) write(key, entry.value, seconds)
      return Boolean(entry)
    },
    take: async (key) => {
      const value = read(key)?.value ?? null
      values.delete(key)
      return value
    },
    drop: async (...keys) => keys.forEach((key) => values.delete(key)),
    count: async (key, seconds) => {
      const entry = read(key)
      if (!entry) write(key, 1, seconds)
      return entry ? ++entry.value : 1
    },
    push: async (key, value, seconds) => {
      const next = waiting.get(key)?.shift()
      if (next) next(value)
      else write(key, [...(read(key)?.value ?? []), value], seconds)
    },
    wait: (key, seconds) => {
      const list = read(key)?.value
      if (list?.length) return Promise.resolve(list.shift())
      return new Promise((resolve) => {
        const queue = waiting.get(key) ?? []
        const done = (value) => {
          clearTimeout(timer)
          resolve(value)
        }
        const timer = setTimeout(() => {
          queue.splice(queue.indexOf(done), 1)
          if (!queue.length) waiting.delete(key)
          resolve(null)
        }, seconds * 1000)
        waiting.set(key, queue)
        queue.push(done)
      })
    },
  }
}

function inRedis(url) {
  /** Gives up after a few tries, so a function says that something is wrong instead of hanging. */
  const socket = { connectTimeout: 5000, reconnectStrategy: (tries) => (tries < 3 ? 200 * (tries + 1) : false) }
  let client
  let connecting
  const redis = async () => {
    if (!client?.isOpen) {
      client = createClient({ url, RESP: 2, socket }).on('error', () => {})
      connecting = client.connect()
    }
    await connecting
    return client
  }
  return {
    get: async (key) => (await redis()).get(key),
    set: async (key, value, seconds) => void (await (await redis()).set(key, value, { EX: seconds })),
    /** Makes it last longer. False when it is gone. */
    keep: async (key, seconds) => (await (await redis()).expire(key, seconds)) === 1,
    take: async (key) => (await redis()).getDel(key),
    drop: async (...keys) => void (await (await redis()).del(keys)),
    count: async (key, seconds) => {
      const [count] = await (await redis()).multi().incr(key).expire(key, seconds, 'NX').exec()
      return Number(count)
    },
    push: async (key, value, seconds) => void (await (await redis()).multi().rPush(key, value).expire(key, seconds).exec()),
    wait: async (key, seconds) => {
      // Waiting holds up a connection, so it gets one of its own.
      const own = await (await redis()).duplicate().on('error', () => {}).connect()
      try {
        return (await own.blPop(key, seconds))?.element ?? null
      } finally {
        own.destroy()
      }
    },
  }
}

/** Null when the app is hosted without a message store. The AI agent section then says that it isn't available. */
export function openStore({ local = false } = {}) {
  const url = process.env.REDIS_URL || process.env.KV_URL
  if (url) return inRedis(url)
  return local ? inMemory() : null
}

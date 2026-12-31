import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { buffer } from 'node:stream/consumers'
import { defineConfig, type Connect, type Plugin } from 'vite'
import { createHandlers } from './server/handlers.js'
import { openStore } from './server/store.js'

/** Fills in the list of files that the service worker keeps, so the finished app works without internet. */
function offline(): Plugin {
  let out = ''
  return {
    name: 'offline',
    apply: 'build',
    configResolved: (config) => void (out = join(config.root, config.build.outDir)),
    closeBundle() {
      const files = (readdirSync(out, { recursive: true }) as string[])
        .filter((file) => statSync(join(out, file)).isFile() && !/(^sw\.js|\.md)$/.test(file))
        .map((file) => relative(out, join(out, file)).replaceAll('\\', '/'))
        .sort()
      const version = createHash('sha256')
      for (const file of files) version.update(file).update(readFileSync(join(out, file)))
      const worker = readFileSync(join(out, 'sw.js'), 'utf8')
      writeFileSync(join(out, 'sw.js'), worker.replace("'__VERSION__'", JSON.stringify(version.digest('hex').slice(0, 12))).replace("['__FILES__']", JSON.stringify(files)))
    },
  }
}

/** Runs the functions of the api folder on this computer, for `npm run dev` and `npm run preview`. On Vercel they run by themselves. */
function api(): Plugin {
  const { mcp, tab } = createHandlers(openStore({ local: true }))
  const on = (middlewares: Connect.Server) => {
    for (const [path, answer] of [['/api/mcp', mcp], ['/api/tab', tab]] as const) {
      middlewares.use(path, async (request, response, next) => {
        try {
          const headers = Object.entries(request.headers).flatMap(([name, value]) => (value === undefined ? [] : [[name, String(value)] as [string, string]]))
          const body = request.method === 'POST' ? await buffer(request) : undefined
          const answered = await answer(new Request(`http://${request.headers.host}${path}`, { method: request.method, headers, body }))
          response.writeHead(answered.status, Object.fromEntries(answered.headers)).end(Buffer.from(await answered.arrayBuffer()))
        } catch (error) {
          next(error)
        }
      })
    }
  }
  return {
    name: 'api',
    configureServer: ({ middlewares }) => on(middlewares),
    configurePreviewServer: ({ middlewares }) => on(middlewares),
  }
}

/**
 * While developing, React times every component for the Performance panel, which makes the clip stutter.
 * It skips that when the browser doesn't have these. The finished app never does it.
 */
function smoothPlayback(): Plugin {
  return {
    name: 'smooth-playback',
    apply: 'serve',
    transformIndexHtml: () => [{ tag: 'script', children: 'console.timeStamp = console.createTask = undefined', injectTo: 'head-prepend' }],
  }
}

/**
 * Reloads the page by itself after every change to the code, instead of updating it in place. In place, a change to the
 * clip loads the store a second time, empty, so parts of the app lose touch with each other. And effects that run once,
 * such as the one for the keys, keep their old code.
 */
function reloadOnChange(): Plugin {
  return {
    name: 'reload-on-change',
    apply: 'serve',
    hotUpdate({ file, modules }) {
      if (this.environment.name !== 'client' || modules.length === 0 || file.endsWith('.css')) return
      // Among these is the stylesheet, which Tailwind makes again for the classes in the changed file.
      for (const module of modules) this.environment.moduleGraph.invalidateModule(module)
      this.environment.hot.send({ type: 'full-reload' })
      return []
    },
  }
}

export default defineConfig({
  // Relative addresses, so the app can be hosted anywhere, even in a subfolder.
  base: './',
  // The clip's photos and sounds, shared with Remotion Studio.
  publicDir: 'remotion/public',
  // Only Remotion Studio needs this, and it is large.
  resolve: { alias: { '@remotion/studio': join(import.meta.dirname, 'src/lib/noStudio.ts') } },
  plugins: [react(), tailwindcss(), api(), offline(), smoothPlayback(), reloadOnChange()],
})

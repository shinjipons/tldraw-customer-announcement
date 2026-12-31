import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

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

export default defineConfig({
  // Relative addresses, so the app can be hosted anywhere, even in a subfolder.
  base: './',
  // The clip's photos and sounds, shared with Remotion Studio.
  publicDir: 'remotion/public',
  // Only Remotion Studio needs this, and it is large.
  resolve: { alias: { '@remotion/studio': join(import.meta.dirname, 'src/lib/noStudio.ts') } },
  plugins: [react(), tailwindcss(), offline(), smoothPlayback()],
})

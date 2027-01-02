// Renders every clip in optionClips.tsx into remotion/public/options, for the Options panel of the app. Give names to only render those.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const NAMES = ['showFrameCursors', 'swipePhotos', 'turnTogether', 'gridRipple', 'showInkAndPen', 'buildLogo', 'grid', 'hands']
const names = process.argv.length > 2 ? process.argv.slice(2) : NAMES
const remotion = (...args) => execFileSync(process.execPath, ['node_modules/@remotion/cli/remotion-cli.js', ...args, '--log=error'], { stdio: 'inherit' })

// Bundled once for all of them.
const bundle = mkdtempSync(join(tmpdir(), 'option-clips-'))
try {
  remotion('bundle', 'remotion/optionClips.tsx', `--out-dir=${bundle}`)
  for (const name of names) {
    // As many frames as LENGTH in optionClips.tsx.
    remotion('render', bundle, name, `remotion/public/options/${name}.mp4`, '--frames=0-149', '--muted', '--crf=20')
    console.log(name)
  }
} finally {
  if (existsSync(bundle)) rmSync(bundle, { recursive: true })
}

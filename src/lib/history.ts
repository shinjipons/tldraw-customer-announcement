import type { Clip } from './store'

/** The parts of a project that undo brings back. */
export type Step = Pick<Clip, 'name' | 'customer' | 'logo' | 'logoSize' | 'logoPart' | 'logoShiftY' | 'photos' | 'options'>
/** Earlier versions of a project, oldest first, and the undone ones, next first. */
export interface History {
  past: Step[]
  future: Step[]
}

export const NO_HISTORY: History = { past: [], future: [] }
const MOST_STEPS = 100
/** Typing, or moving a slider with the keyboard, is one step until a pause this long. */
const PAUSE = 1000

export const stepOf = ({ name, customer, logo, logoSize, logoPart, logoShiftY, photos, options }: Clip): Step => ({ name, customer, logo, logoSize, logoPart, logoShiftY, photos, options })

/** The settings that differ, however deep they are, such as "options.ellipses.1:1.rotation". */
function changed(a: unknown, b: unknown, path = ''): string[] {
  if (Object.is(a, b)) return []
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return [path]
  const [before, after] = [a as Record<string, unknown>, b as Record<string, unknown>]
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((key) => changed(before[key], after[key], path ? `${path}.${key}` : key))
}

/** Goes up whenever the pointer is pressed or released, so that everything during one drag is one step. */
let gesture = 0
let held = false
let last: { project: string; what: string; gesture: number; time: number } | null = null

/** The next edit is a step of its own. */
export const endStep = () => void (last = null)

for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'blur']) {
  window.addEventListener(type, (event) => {
    // Only when the window itself loses focus, not when a text field does.
    if (type === 'blur' && event.target !== window) return
    gesture++
    held = type === 'pointerdown'
  }, { capture: true })
}

/** Adds an edit to the history. Edits that belong together, such as all those of one drag, become one step. */
export function record(history: History, project: string, before: Step, after: Step): History {
  const paths = changed(before, after)
  if (!paths.length) return history
  const what = paths.join()
  const now = performance.now()
  const goesOn =
    last?.project === project &&
    last.gesture === gesture &&
    history.past.length > 0 &&
    // Photos and the logo are picked one at a time.
    (held || (last.what === what && now - last.time < PAUSE && !/^(photos|logo)\b/.test(what)))
  // Back where the step began, such as after the browser's own undo in a text field.
  if (goesOn && !changed(history.past.at(-1), after).length) {
    endStep()
    return { past: history.past.slice(0, -1), future: [] }
  }
  last = { project, what, gesture, time: now }
  return { past: goesOn ? history.past : [...history.past, before].slice(-MOST_STEPS), future: [] }
}

/** Changes every version in the history, such as when a file is deleted, and drops the steps that no longer do anything. */
export function rewrite({ past, future }: History, current: Step, change: (step: Step) => Step): History {
  const now = change(current)
  const differ = (steps: Step[]) => steps.map(change).reduceRight<Step[]>((kept, step) => (changed(step, kept[0] ?? now).length ? [step, ...kept] : kept), [])
  return { past: differ(past), future: differ([...future].reverse()).reverse() }
}

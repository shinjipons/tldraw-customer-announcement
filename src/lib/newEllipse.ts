import { landingTimes, reachOf, type Orbit } from '../../remotion/layout'
import { SHAPES, SHOTS, type Shape } from '../../remotion/shots'
import { ellipseFor, MAIN_SHAPES, type Ellipse, type Ellipses, type MainShape } from './ellipse'
import { DEFAULT_OPTIONS, DEFAULTS } from './options'
import { useStore } from './store'

/** How far images may go past the edge of the frame, as a share of it. The usual ellipse does it a little too. */
const PAST_EDGE = 0.02
/** In between two main shapes, there is nothing to correct it with. */
const PAST_EDGE_BETWEEN = 0.05
/** How much of the width and the height the images reach at least. */
const FILLS: Record<MainShape, { across: number; down: number }> = {
  '16:9': { across: 0.88, down: 0.88 },
  '1:1': { across: 0.94, down: 0.94 },
  '9:16': { across: 0.94, down: 0.78 },
}
/** How much of the tldraw logo an image may cover while it passes. */
const HIDES_LOGO = 0.12
/** The clicks are timed to the usual ellipse. Up to this many seconds off, they still sound right. */
const OFF_CLICK = 3.5 / 60
const TILTS: Record<MainShape, [number, number]> = { '16:9': [3, 26], '1:1': [5, 45], '9:16': [3, 40] }
/** Finished ellipses to choose the most different one from. */
const CHOICES = 4
/** Takes the best so far after this many milliseconds, because the app stands still meanwhile. */
const PATIENCE = 700

/** The limits in Reveal.tsx. */
const RADIUS = { min: 0.1, max: 0.6, step: 0.005 }
const between = (min: number, max: number) => min + Math.random() * (max - min)
const down = (n: number, step: number) => Math.round(Math.floor(n / step + 1e-6) * step * 1000) / 1000

function orbitOf(ellipse: Ellipse, shape: Shape): Orbit {
  const shot = SHOTS[shape]
  const path = { ...DEFAULTS.ellipseProperties, ...ellipse }
  return { ...path, radiusX: path.radiusX * shot.ring.x, radiusY: path.radiusY * shot.ring.y, shot, images: DEFAULTS.imageCount, rowWidth: shot.customer.w, turnTogether: true }
}

function measure(ellipse: Ellipse, shape: Shape) {
  const orbit = orbitOf(ellipse, shape)
  const { w, h } = orbit.shot
  const { left, right, top, bottom, hidesLogo } = reachOf(orbit)
  return { across: (right - left) / w, down: (bottom - top) / h, past: Math.max(-left / w, right / w - 1, -top / h, bottom / h - 1), hidesLogo }
}

const usual = new Map<Shape, number[]>()
function onTheClicks(ellipse: Ellipse, shape: Shape) {
  if (!usual.has(shape)) usual.set(shape, landingTimes(orbitOf(ellipseFor(DEFAULT_OPTIONS.ellipses, shape), shape)))
  return landingTimes(orbitOf(ellipse, shape)).every((time, i) => Math.abs(time - usual.get(shape)![i]) <= OFF_CLICK)
}

/** An ellipse at a random tilt, as large as fits. Null when it leaves too much of the frame empty, or does not work. */
function tryOne(shape: MainShape, lean: number, depth: number): Ellipse | null {
  const { across, down: high } = FILLS[shape]
  const rotation = Math.round(lean * between(...TILTS[shape]))
  /** The height compared with the width, both as shares of the frame. */
  const roundness = between(0.55, 1.5)
  const at = (radiusX: number): Ellipse => ({ ...DEFAULT_OPTIONS.ellipses[shape], radiusX: down(radiusX, RADIUS.step), radiusY: down(radiusX * roundness, RADIUS.step), rotation, depth })
  let [small, large] = [Math.max(RADIUS.min, RADIUS.min / roundness), Math.min(RADIUS.max, RADIUS.max / roundness)]
  for (let i = 0; i < 7; i++) {
    const middle = (small + large) / 2
    if (measure(at(middle), shape).past <= PAST_EDGE) small = middle
    else large = middle
  }
  const ellipse = at(small)
  const reach = measure(ellipse, shape)
  const works = reach.past <= PAST_EDGE && reach.across >= across && reach.down >= high && reach.hidesLogo <= HIDES_LOGO
  return works && onTheClicks(ellipse, shape) ? ellipse : null
}

/** Ellipses for all shapes that go together, or null. Pauses after every try, so that it can also run a little at a time. */
function* search(): Generator<void, Ellipses | null> {
  // The same for all shapes: the depth has to be, and leaning one way, the shapes in between can blend.
  const lean = Math.random() < 0.5 ? -1 : 1
  const depth = Math.round(between(8, 20)) / 20
  const found: Partial<Ellipses> = {}
  for (const shape of MAIN_SHAPES) {
    for (let i = 0; i < 40 && !found[shape]; i++) {
      found[shape] = tryOne(shape, lean, depth) ?? undefined
      yield
    }
    if (!found[shape]) return null
  }
  const ellipses = found as Ellipses
  const blends = SHAPES.filter((shape) => !(MAIN_SHAPES as readonly Shape[]).includes(shape)).every((shape) => {
    const ellipse = ellipseFor(ellipses, shape)
    const { past, hidesLogo } = measure(ellipse, shape)
    return past <= PAST_EDGE_BETWEEN && hidesLogo <= HIDES_LOGO && onTheClicks(ellipse, shape)
  })
  return blends ? ellipses : null
}

/** The same, all at once. */
function tryAll() {
  const steps = search()
  for (;;) {
    const { done, value } = steps.next()
    if (done) return value
  }
}

/** How different two sets look, where about 1 is clearly different. */
const difference = (a: Ellipses, b: Ellipses) =>
  MAIN_SHAPES.reduce((sum, shape) => sum + Math.abs(a[shape].rotation - b[shape].rotation) / 20 + Math.abs(a[shape].radiusX - b[shape].radiusX) / 0.1 + Math.abs(a[shape].radiusY - b[shape].radiusY) / 0.1, 0) / MAIN_SHAPES.length + Math.abs(a['16:9'].depth - b['16:9'].depth)

/** Ellipses that fill the frame in every shape, and look unlike the ones that other projects have. */
function newEllipses(others: Ellipses[]): Ellipses {
  const choices: Ellipses[] = []
  const start = performance.now()
  for (let i = 0; i < 60 && choices.length < CHOICES && (!choices.length || performance.now() - start < PATIENCE); i++) {
    const found = tryAll()
    if (found) choices.push(found)
  }
  const distance = (choice: Ellipses) => Math.min(...[DEFAULT_OPTIONS.ellipses, ...others].map((other) => difference(choice, other)))
  return choices.sort((a, b) => distance(b) - distance(a))[0] ?? DEFAULT_OPTIONS.ellipses
}

/** An ellipse that fills the frame, unlike the one it has now and those of the other projects. */
export function giveNewEllipse() {
  const { clips, setOptions } = useStore.getState()
  setOptions({ ellipses: newEllipses(clips.map(({ options }) => options.ellipses)) })
}

/** Ellipses that are ready for the button, because finding them takes too long to do on a click. */
const ready: Ellipses[] = []
const READY = 8
/** Milliseconds to search for, and to leave free after that. */
const WORK = 5
const REST = 5
/** While the clip plays, it needs all the time there is. */
const WAIT = 250
let steps: ReturnType<typeof search> | null = null
let searching = false

/** Fills `ready`, a little at a time so that nothing stutters. */
export function prepareEllipses() {
  if (searching) return
  searching = true
  const work = () => {
    if (ready.length >= READY) {
      searching = false
      return
    }
    if (useStore.getState().playing) return void setTimeout(work, WAIT)
    const start = performance.now()
    while (performance.now() - start < WORK) {
      steps ??= search()
      const { done, value } = steps.next()
      if (!done) continue
      steps = null
      if (value) ready.push(value)
    }
    setTimeout(work, REST)
  }
  setTimeout(work, REST)
}

/** An ellipse that fills the frame, clearly different from the one it has now. */
export function randomizeEllipse() {
  const { clip, setOptions } = useStore.getState()
  const now = clip.options.ellipses
  const differs = (ellipses: Ellipses) => difference(ellipses, now) >= 1
  const place = ready.findIndex(differs)
  let next = place < 0 ? null : ready.splice(place, 1)[0]
  // Only after many quick clicks, or right after the app opens.
  for (const start = performance.now(); !next && performance.now() - start < PATIENCE; ) {
    const found = tryAll()
    if (found && differs(found)) next = found
  }
  if (next) setOptions({ ellipses: next })
  prepareEllipses()
}

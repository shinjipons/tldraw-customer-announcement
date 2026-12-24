import { Easing, interpolate } from 'remotion'
import { T } from './timeline'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Orbit {
  centerX: number
  centerY: number
  radiusX: number
  radiusY: number
  degreesPerSecond: number
}

export const W = 1920
export const H = 1080

/** The customer logo file is 1223 × 231. This is the part of it that holds artwork. */
const LOGO_FILE = { w: 1223, h: 231 }
const LOGO_ART = { x: 35, y: 15, w: 1128, h: 179 }

/** Wide logos get five images, medium ones four, and compact ones three. */
export function imageCount(aspectRatio: number) {
  if (aspectRatio >= 4) return 5
  if (aspectRatio >= 2) return 4
  return 3
}
export const COUNT = imageCount(LOGO_ART.w / LOGO_ART.h)
/** Degrees between neighbours once the ring is complete. */
const STEP = 360 / COUNT

/** Frames 0 to 2 are drawn by the cursors and open the clip. Any others appear later. */
const DRAWN = 3
const isDrawn = (k: number) => k < DRAWN
/** Position of each frame around the complete ring: drawn frames stay close to where they began. */
const DRAWN_PLACES = [0, 1, 2].map((k) => Math.round((k * COUNT) / DRAWN))
const PLACES = [...DRAWN_PLACES, ...Array.from({ length: COUNT }, (_, i) => i).filter((i) => !DRAWN_PLACES.includes(i))]

/** Shape of each frame, relative to a 195 × 165 base. */
const SIZES = [
  [1.5, 1], [1.35, 0.95], [1.4, 1], [1.1, 1.1], [1.3, 0.95],
]
/** Large enough to hide the whole tldraw logo. */
const COVER = { w: 930, h: 560 }

export const TLDRAW: Rect = { x: 630, y: 454, w: 660, h: 171 }

/** The customer artwork is centred and scaled to 840 px wide. */
const LOGO_SCALE = 840 / LOGO_ART.w
export const CUSTOMER: Rect = {
  x: W / 2 - (LOGO_ART.x + LOGO_ART.w / 2) * LOGO_SCALE,
  y: H / 2 - (LOGO_ART.y + LOGO_ART.h / 2) * LOGO_SCALE,
  w: LOGO_FILE.w * LOGO_SCALE,
  h: LOGO_FILE.h * LOGO_SCALE,
}

/** The bars share one row, just wider than whichever logo is wider. */
const ROW_WIDTH = Math.max(LOGO_ART.w * LOGO_SCALE, TLDRAW.w) + 24
const ROW_LEFT = (W - ROW_WIDTH) / 2
const BAR_WIDTH = ROW_WIDTH / COUNT

/** What the bars reveal: the customer alone, or tldraw above the customer with an X between them. */
export type Stage = 'customer' | 'lockup'

export const LOCKUP = {
  tldraw: { x: 660, y: 300, w: 600, h: 155.5 },
  cross: { x: 926, y: 521, w: 68, h: 68 },
  customer: { ...CUSTOMER, y: 647 - LOGO_ART.y * LOGO_SCALE },
}

/** The bars stand on the baseline, and grow by `extra` so they still hide everything behind them. */
const STAGES = {
  customer: { baseline: 660, extra: 0, rowY: 510 },
  lockup: { baseline: 830, extra: 290, rowY: 525 },
}
const BAR_HEIGHTS = [310, 268, 352, 285, 330]

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const
const ramp = (t: number, from: number, to: number, easing: (n: number) => number) =>
  interpolate(t, [from, to], [0, 1], { ...clamp, easing })
export const mix = (a: number, b: number, p: number) => a + (b - a) * p
const mixRect = (a: Rect, b: Rect, p: number): Rect => ({
  x: mix(a.x, b.x, p),
  y: mix(a.y, b.y, p),
  w: mix(a.w, b.w, p),
  h: mix(a.h, b.h, p),
})

/** Degrees turned since the orbit began: easing up to full speed, then coasting to a stop as the ring unrolls. */
function turned(t: number, speed: number) {
  const s = Math.max(0, Math.min(t, T.gatherStart) - T.orbitStart)
  const cruising = speed * (s < T.orbitRamp ? (s * s) / (2 * T.orbitRamp) : s - T.orbitRamp / 2)
  const p = Math.min(1, Math.max(0, (t - T.gatherStart) / T.gatherLength))
  return cruising + speed * T.gatherLength * (p - (p * p) / 2)
}

/** Drawn frames open evenly spaced, then shuffle along to make room for the new ones. */
function place(k: number, t: number) {
  const settled = STEP * PLACES[k]
  if (!isDrawn(k)) return settled
  return mix((360 / DRAWN) * k, settled, ramp(t, T.spawnStart, T.coverOut, Easing.inOut(Easing.cubic)))
}

const wrap = (degrees: number, by: number) => ((degrees % by) + by) % by
/** Angle of the leftmost bar when the ring has stopped, so the row is centred on the bottom of the ring. */
const FIRST_REST = 270 - ((COUNT - 1) / 2) * STEP

/** Starting angle of the ring: it has to stop level, with a drawn frame near the front when tldraw is swapped out. */
function startAngle(speed: number) {
  const level = wrap(FIRST_REST - turned(T.gatherStart + T.gatherLength, speed), STEP)
  const missesFront = (start: number) =>
    Math.min(...[0, 1, 2].map((k) => Math.abs(wrap(start + turned(T.hideTldraw, speed) + place(k, T.hideTldraw) - 90, 360) - 180)))
  const options = Array.from({ length: COUNT }, (_, i) => level + i * STEP)
  return options.reduce((best, option) => (missesFront(option) < missesFront(best) - 0.01 ? option : best))
}

const travelled = (t: number, speed: number) => startAngle(speed) + turned(t, speed)

/** Anticlockwise on screen. Frames at the bottom are nearest, so they are largest. */
function onOrbit(k: number, t: number, o: Orbit) {
  const angle = ((place(k, t) + travelled(t, o.degreesPerSecond)) * Math.PI) / 180
  const near = -Math.sin(angle)
  const scale = 1 + 0.32 * near
  const w = 195 * SIZES[k][0] * scale
  const h = 165 * SIZES[k][1] * scale
  const cx = W * (o.centerX + o.radiusX * Math.cos(angle))
  const cy = H * (o.centerY - o.radiusY * Math.sin(angle))
  return { rect: { x: cx - w / 2, y: cy - h / 2, w, h }, near, cx }
}

/** The drawn frame closest to the front when tldraw has to disappear. */
function coverIndex(o: Orbit) {
  let best = 0
  for (let k = 1; k < DRAWN; k++) {
    if (onOrbit(k, T.hideTldraw, o).near > onOrbit(best, T.hideTldraw, o).near) best = k
  }
  return best
}

/** Left to right, bars keep the anticlockwise order of the orbit: down the left, along the bottom, up the right. */
function barSlot(k: number, o: Orbit) {
  const rest = T.gatherStart + T.gatherLength
  return Math.round(wrap(place(k, rest) + travelled(rest, o.degreesPerSecond) - FIRST_REST, 360) / STEP) % COUNT
}

/**
 * The ring opens at the top and straightens into a row, like a strip being unrolled.
 * At amount 0 this is the orbit itself; at 1 it is an evenly spaced line.
 */
function unrolled(degreesFromBottom: number, o: Orbit, amount: number, rowY: number) {
  const fromBottom = (degreesFromBottom * Math.PI) / 180
  const bend = Math.max(1 - amount, 0.001)
  const a = W * o.radiusX
  const b = H * o.radiusY
  const length = mix(1, ROW_WIDTH / (a * 2 * Math.PI), amount)
  return {
    x: mix(W * o.centerX, W / 2, amount) + (length * a * Math.sin(fromBottom * bend)) / bend,
    y: mix(H * o.centerY + b, rowY, amount) + (length * b * (Math.cos(fromBottom * bend) - 1)) / bend,
  }
}

/** Degrees the ring still has to turn before it comes to rest. */
const leftToTurn = (t: number, o: Orbit) =>
  travelled(T.gatherStart + T.gatherLength, o.degreesPerSecond) - travelled(t, o.degreesPerSecond)

const unrollAmount = (t: number) =>
  ramp(t, T.gatherStart, T.gatherStart + T.gatherLength, Easing.bezier(0.45, 0, 0.2, 1))

/** The pen goes a little past where it started, as a hand-drawn loop does. */
const OVERLAP = 13

/** One point on the inked ellipse: the orbit plus a slight, repeatable unsteadiness of the hand. */
function inkPoint(degrees: number, o: Orbit) {
  const a = (degrees * Math.PI) / 180
  // The hand drifts inwards, so the two ends of the loop miss each other.
  const drift = 11 - (22 * (degrees - travelled(0, o.degreesPerSecond))) / 360
  const wobble = 5 * Math.sin(2 * a + 0.6) + 3 * Math.sin(3 * a + 2.1) + 1.6 * Math.sin(7 * a)
  return {
    x: W * o.centerX + (W * o.radiusX + drift + wobble) * Math.cos(a),
    y: H * o.centerY - (H * o.radiusY + drift + wobble) * Math.sin(a),
    pressure: 0.5 + 0.2 * Math.sin(a + 0.9) + 0.1 * Math.sin(3 * a),
  }
}

/** The ink on screen at time t. The pen pulls the head around, and later the tail chases it until nothing is left. */
export function inkPoints(t: number, o: Orbit) {
  if (t < T.pathStart || t >= T.eraseStart + T.eraseLength) return []
  const first = travelled(0, o.degreesPerSecond)
  const head = first + penProgress(t) * (360 + OVERLAP)
  const tail = first + eraseProgress(t) * (360 + OVERLAP)
  const count = Math.max(2, Math.ceil((head - tail) / 2))
  return Array.from({ length: count + 1 }, (_, i) => inkPoint(mix(tail, head, i / count), o))
}

const eraseProgress = (t: number) => ramp(t, T.eraseStart, T.eraseStart + T.eraseLength, Easing.bezier(0.5, 0, 0.6, 1))
const penProgress = (t: number) => ramp(t, T.pathStart, T.pathStart + T.pathLength, Easing.bezier(0.4, 0.1, 0.45, 1))

/** Vertical scale of a bar. Bars squash into the baseline until nothing is left, and stretch back up from it. */
function barScale(slot: number, t: number) {
  const drop = T.dropStart + slot * T.dropStagger
  const rise = T.riseStart + slot * T.riseStagger
  const close = T.closeStart + (COUNT - 1 - slot) * T.closeStagger
  if (t < T.riseStart) return 1 - ramp(t, drop, drop + T.dropLength, Easing.bezier(0.6, 0, 0.2, 1))
  if (t < T.closeStart) return ramp(t, rise, rise + T.riseLength, Easing.out(Easing.back(1.4)))
  return 1 - ramp(t, close, close + T.closeLength, Easing.bezier(0.6, 0, 0.3, 1))
}

/** Undrawn frames burst out from behind the large frame, one after another. */
const spawnTime = (k: number) => T.spawnStart + (k - DRAWN) * T.spawnStagger

export function layoutFrames(t: number, o: Orbit, stage: Stage) {
  const { baseline, extra, rowY } = STAGES[stage]
  const cover = coverIndex(o)
  return Array.from({ length: COUNT }, (_, k) => {
    const slot = barSlot(k, o)
    const orbit = onOrbit(k, t, o)
    let rect = orbit.rect
    let z = 10 + orbit.near * 5

    if (!isDrawn(k)) {
      const out = ramp(t, spawnTime(k), spawnTime(k) + T.spawnLength, Easing.out(Easing.back(1.1)))
      rect = mixRect({ x: W / 2 - rect.w / 4, y: H / 2 - rect.h / 4, w: rect.w / 2, h: rect.h / 2 }, rect, out)
    }

    if (k === cover) {
      const inOut = Easing.inOut(Easing.cubic)
      const amount = ramp(t, T.coverIn, T.coverFull, inOut) - ramp(t, T.coverHoldEnd, T.coverOut, inOut)
      rect = mixRect(rect, { x: W / 2 - COVER.w / 2, y: H / 2 - COVER.h / 2, w: COVER.w, h: COVER.h }, amount)
      if (amount > 0) z = 30
    }

    if (t > T.gatherStart) {
      const amount = unrollAmount(t)
      const height = BAR_HEIGHTS[slot] + extra
      const bar = { x: ROW_LEFT + slot * BAR_WIDTH, y: baseline - height, w: BAR_WIDTH, h: height }
      const path = unrolled((slot - (COUNT - 1) / 2) * STEP - leftToTurn(t, o), o, amount, rowY)
      const w = mix(rect.w, bar.w, amount)
      const h = mix(rect.h, bar.h, amount)
      const cx = mix(path.x, bar.x + bar.w / 2, amount ** 3)
      const cy = mix(path.y, bar.y + bar.h / 2, amount ** 3)
      rect = { x: cx - w / 2, y: cy - h / 2, w, h }
    }
    return { k, rect, z, scaleY: barScale(slot, t) }
  })
}

/** How much of frame k is visible: dragged out by its cursor from 0 to 1, or there at once when it spawns. */
export function drawn(k: number, t: number) {
  if (!isDrawn(k)) return t >= spawnTime(k) ? 1 : 0
  const start = T.drawStarts[k]
  return ramp(t, start, start + T.drawLength, Easing.bezier(0.45, 0, 0.15, 1))
}

/**
 * Each cursor comes in from the edge nearest its frame, drags the frame out, and leaves the way it came.
 * The first one inks the ellipse before drawing its frame.
 */
export function cursorAt(k: number, t: number, o: Orbit): { x: number; y: number; tool: 'pointer' | 'frame' | 'pen' | 'hand' } {
  const { rect } = onOrbit(k, 0, o)
  const angle = ((place(k, 0) + travelled(0, o.degreesPerSecond)) * Math.PI) / 180
  const outside = { x: W * (o.centerX + 0.75 * Math.cos(angle)), y: H * (o.centerY - 0.85 * Math.sin(angle)) }
  const start = T.drawStarts[k]
  const end = start + T.drawLength
  if (k === 0 && t < start) {
    const first = travelled(0, o.degreesPerSecond)
    const pen = inkPoint(first + penProgress(t) * (360 + OVERLAP), o)
    const arrive = ramp(t, T.cursorsIn, T.pathStart, Easing.out(Easing.cubic))
    const lift = ramp(t, T.pathStart + T.pathLength, start, Easing.inOut(Easing.cubic))
    return {
      x: mix(mix(outside.x, pen.x, arrive), rect.x, lift),
      y: mix(mix(outside.y, pen.y, arrive), rect.y, lift),
      tool: t < T.pathStart + T.pathLength ? 'pen' : 'frame',
    }
  }
  if (t < start) {
    const p = ramp(t, start - 0.42, start - 0.04, Easing.inOut(Easing.cubic))
    return { x: mix(outside.x, rect.x, p), y: mix(outside.y, rect.y, p), tool: p === 1 ? 'frame' : 'pointer' }
  }
  const p = drawn(k, t)
  const leaving = ramp(t, end + 0.06, end + 0.06 + T.cursorsOut, Easing.in(Easing.cubic))
  return {
    x: mix(rect.x + rect.w * p, outside.x, leaving),
    y: mix(rect.y + rect.h * p, outside.y, leaving),
    tool: leaving === 0 ? 'frame' : 'pointer',
  }
}

/** The pen on its own: it inks the ellipse, then leaves the way it came instead of drawing a frame. */
export function penAt(t: number, o: Orbit): ReturnType<typeof cursorAt> {
  const inked = T.pathStart + T.pathLength
  if (t < inked) return cursorAt(0, t, o)
  const from = inkPoint(travelled(0, o.degreesPerSecond) + 360 + OVERLAP, o)
  const to = cursorAt(0, 0, o)
  const p = ramp(t, inked, inked + T.cursorsOut, Easing.in(Easing.cubic))
  return { x: mix(from.x, to.x, p), y: mix(from.y, to.y, p), tool: 'pen' }
}

/** The customer cursor whose frame gets pushed. */
export const HAND = 1

/** Off screen, straight out from where frame k is at time t. */
function outsideOf(k: number, t: number, o: Orbit) {
  const angle = ((place(k, t) + travelled(t, o.degreesPerSecond)) * Math.PI) / 180
  return { x: W * (o.centerX + 0.75 * Math.cos(angle)), y: H * (o.centerY - 0.85 * Math.sin(angle)) }
}

/** The hand holds its frame while the ring gets up to speed, then lets go and leaves as a pointer. */
export function handAt(t: number, o: Orbit, drawsFrame: boolean): ReturnType<typeof cursorAt> {
  const drawnBy = T.drawStarts[HAND] + T.drawLength + 0.06
  if (drawsFrame && t < drawnBy) return cursorAt(HAND, t, o)
  const { rect } = onOrbit(HAND, Math.min(t, T.handRelease), o)
  const grip = { x: rect.x + rect.w * 0.6, y: rect.y + rect.h * 0.6 }
  const from = drawsFrame ? { x: rect.x + rect.w, y: rect.y + rect.h } : outsideOf(HAND, 0, o)
  const arrive = ramp(t, drawsFrame ? drawnBy : T.handIn, T.handGrab, Easing.inOut(Easing.cubic))
  const leave = ramp(t, T.handRelease, T.handRelease + T.cursorsOut, Easing.in(Easing.quad))
  const to = outsideOf(HAND, T.handRelease, o)
  return {
    x: mix(mix(from.x, grip.x, arrive), to.x, leave),
    y: mix(mix(from.y, grip.y, arrive), to.y, leave),
    tool: t >= T.handGrab && t < T.handRelease + 0.1 ? 'hand' : 'pointer',
  }
}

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
export const COUNT = 9
/** Every third frame is drawn by a cursor, so three open the clip evenly spaced. The rest appear later. */
const DRAWN_EVERY = 3
const isDrawn = (k: number) => k % DRAWN_EVERY === 0

/** Shape of each frame, relative to a 177 × 150 base. */
const SIZES = [
  [1.5, 1], [1, 1.2], [1.45, 0.95], [1.35, 0.95], [1.5, 0.9], [0.95, 1.2], [1.4, 1], [1.2, 0.9], [1, 1.1],
]
/** Large enough to hide the whole tldraw logo. */
const COVER = { w: 930, h: 560 }

export const TLDRAW: Rect = { x: 630, y: 454, w: 660, h: 171 }

/** The customer logo file is 1223 × 231; its artwork is centred and scaled to 840 px wide. */
const LOGO_SCALE = 840 / 1128
export const CUSTOMER: Rect = { x: 960 - 599 * LOGO_SCALE, y: 540 - 104.5 * LOGO_SCALE, w: 1223 * LOGO_SCALE, h: 231 * LOGO_SCALE }

/** Left and right edge of each symbol or letter in the customer logo file. */
const GLYPHS = [
  [35, 200], [214, 287], [299, 388], [401, 493], [526, 662], [677, 806], [825, 869], [883, 1021], [1034, 1163],
]
const EDGES = [
  GLYPHS[0][0] - 10,
  ...GLYPHS.slice(1).map((g, i) => (GLYPHS[i][1] + g[0]) / 2),
  GLYPHS[COUNT - 1][1] + 10,
].map((px) => CUSTOMER.x + px * LOGO_SCALE)

const BASELINE = 660
const BAR_HEIGHTS = [315, 255, 352, 278, 375, 300, 338, 262, 322]
const STRIP = 14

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

/** Rotation of the ring in degrees: easing up to full speed, then coasting to a stop as the ring unrolls. */
function travelled(t: number, speed: number) {
  const turned = (at: number) => {
    const s = Math.max(0, at - T.orbitStart)
    return speed * (s < T.orbitRamp ? (s * s) / (2 * T.orbitRamp) : s - T.orbitRamp / 2)
  }
  // Start at the angle that brings a drawn frame to the front exactly when tldraw is swapped out.
  const spacing = 40 * DRAWN_EVERY
  const first = (((270 - turned(T.hideTldraw)) % spacing) + spacing) % spacing
  const free = (at: number) => first + turned(at)
  if (t <= T.gatherStart) return free(t)
  // Stop where one frame is exactly at the bottom, so four frames sit on each side of it.
  const from = free(T.gatherStart)
  const shortest = (speed * T.gatherLength) / 2.8
  const distance = shortest + ((((270 - from - shortest) % 40) + 40) % 40)
  const p = Math.min(1, (t - T.gatherStart) / T.gatherLength)
  return from + speed * T.gatherLength * (p ** 3 - 2 * p ** 2 + p) + distance * (3 * p ** 2 - 2 * p ** 3)
}

/** Anticlockwise on screen. Frames at the bottom are nearest, so they are largest. */
function onOrbit(k: number, t: number, o: Orbit) {
  const angle = ((40 * k + travelled(t, o.degreesPerSecond)) * Math.PI) / 180
  const near = -Math.sin(angle)
  const scale = 1 + 0.32 * near
  const w = 177 * SIZES[k][0] * scale
  const h = 150 * SIZES[k][1] * scale
  const cx = W * (o.centerX + o.radiusX * Math.cos(angle))
  const cy = H * (o.centerY - o.radiusY * Math.sin(angle))
  return { rect: { x: cx - w / 2, y: cy - h / 2, w, h }, near, cx }
}

/** The drawn frame closest to the front when tldraw has to disappear. */
function coverIndex(o: Orbit) {
  let best = 0
  for (let k = DRAWN_EVERY; k < COUNT; k += DRAWN_EVERY) {
    if (onOrbit(k, T.hideTldraw, o).near > onOrbit(best, T.hideTldraw, o).near) best = k
  }
  return best
}

/** Left to right, bars keep the anticlockwise order of the orbit: down the left, along the bottom, up the right. */
function barSlot(k: number, o: Orbit) {
  const angle = 40 * k + travelled(T.gatherStart + T.gatherLength, o.degreesPerSecond)
  return Math.round((((angle - 110) % 360) + 360) % 360 / 40) % COUNT
}

/**
 * The ring opens at the top and straightens into a row, like a strip being unrolled.
 * At amount 0 this is the orbit itself; at 1 it is an evenly spaced line.
 */
function unrolled(degreesFromBottom: number, o: Orbit, amount: number) {
  const fromBottom = (degreesFromBottom * Math.PI) / 180
  const bend = Math.max(1 - amount, 0.001)
  const a = W * o.radiusX
  const b = H * o.radiusY
  const spacing = (EDGES[COUNT] - EDGES[0]) / COUNT
  const length = mix(1, spacing / ((a * 40 * Math.PI) / 180), amount)
  return {
    x: mix(W * o.centerX, (EDGES[0] + EDGES[COUNT]) / 2, amount) + (length * a * Math.sin(fromBottom * bend)) / bend,
    y: mix(H * o.centerY + b, BASELINE - 150, amount) + (length * b * (Math.cos(fromBottom * bend) - 1)) / bend,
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
function inkPoint(degrees: number, t: number, o: Orbit) {
  const first = travelled(0, o.degreesPerSecond)
  const amount = unrollAmount(t)
  const a = (degrees * Math.PI) / 180
  // The two ends miss each other when drawn, then meet before the ring opens.
  const loose = 1 - ramp(t, T.gatherStart - 0.3, T.gatherStart, Easing.inOut(Easing.cubic))
  const turn = (degrees - first) / 360
  const drift = t < T.gatherStart ? (11 - 22 * turn) * loose : 0
  const wobble = (5 * Math.sin(2 * a + 0.6) + 3 * Math.sin(3 * a + 2.1) + 1.6 * Math.sin(7 * a)) * (1 - amount)
  const point = unrolled(degrees - 270, o, amount)
  return {
    x: point.x + (drift + wobble) * Math.cos(a),
    y: point.y - (drift + wobble) * Math.sin(a),
    pressure: 0.5 + 0.2 * Math.sin(a + 0.9) + 0.1 * Math.sin(3 * a),
  }
}

/** The ink on screen at time t, or nothing before the pen lands and after the bars have covered it. */
export function inkPoints(t: number, o: Orbit) {
  if (t < T.pathStart || t >= T.gatherStart + T.gatherLength) return []
  const first = travelled(0, o.degreesPerSecond)
  const loose = 1 - ramp(t, T.gatherStart - 0.3, T.gatherStart, Easing.inOut(Easing.cubic))
  let from = first
  let to = first + penProgress(t) * (360 + OVERLAP * loose)
  if (t >= T.gatherStart) {
    // Draw the ends in as it straightens, so they finish hidden behind the outer bars.
    const trim = 24 * unrollAmount(t) ** 2
    from = 90 - leftToTurn(t, o) + trim
    to = from + 360 - 2 * trim
  }
  const count = Math.max(2, Math.ceil((to - from) / 2))
  return Array.from({ length: count + 1 }, (_, i) => inkPoint(mix(from, to, i / count), t, o))
}

const penProgress = (t: number) => ramp(t, T.pathStart, T.pathStart + T.pathLength, Easing.bezier(0.4, 0.1, 0.45, 1))

function barHeight(slot: number, t: number) {
  const full = BAR_HEIGHTS[slot]
  const drop = T.dropStart + slot * T.dropStagger
  const rise = T.riseStart + slot * T.riseStagger
  const close = T.closeStart + (COUNT - 1 - slot) * T.closeStagger
  if (t < T.riseStart) return mix(full, STRIP, ramp(t, drop, drop + T.dropLength, Easing.bezier(0.6, 0, 0.2, 1)))
  if (t < T.closeStart) return mix(STRIP, full, ramp(t, rise, rise + T.riseLength, Easing.out(Easing.back(1.4))))
  return mix(full, 0, ramp(t, close, close + T.closeLength, Easing.bezier(0.6, 0, 0.3, 1)))
}

/** Undrawn frames burst out from behind the large frame, one after another. */
const spawnTime = (k: number) => T.spawnStart + (k - 1 - Math.floor(k / DRAWN_EVERY)) * T.spawnStagger

export function layoutFrames(t: number, o: Orbit) {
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

    const height = barHeight(slot, t)
    if (t > T.gatherStart) {
      const amount = unrollAmount(t)
      const bar = { x: EDGES[slot], y: BASELINE - height, w: EDGES[slot + 1] - EDGES[slot], h: height }
      const path = unrolled((slot - 4) * 40 - leftToTurn(t, o), o, amount)
      const w = mix(rect.w, bar.w, amount)
      const h = mix(rect.h, bar.h, amount)
      const cx = mix(path.x, bar.x + bar.w / 2, amount ** 3)
      const cy = mix(path.y, bar.y + bar.h / 2, amount ** 3)
      rect = { x: cx - w / 2, y: cy - h / 2, w, h }
    }
    return { k, slot, rect, z }
  })
}

/** How much of frame k is visible: dragged out by its cursor from 0 to 1, or there at once when it spawns. */
export function drawn(k: number, t: number) {
  if (!isDrawn(k)) return t >= spawnTime(k) ? 1 : 0
  const start = T.drawStarts[k / DRAWN_EVERY]
  return ramp(t, start, start + T.drawLength, Easing.bezier(0.45, 0, 0.15, 1))
}

/**
 * Each cursor comes in from the edge nearest its frame, drags the frame out, and leaves the way it came.
 * The first one inks the ellipse before drawing its frame.
 */
export function cursorAt(cursor: number, t: number, o: Orbit) {
  const k = cursor * DRAWN_EVERY
  const { rect } = onOrbit(k, 0, o)
  const angle = ((40 * k + travelled(0, o.degreesPerSecond)) * Math.PI) / 180
  const outside = { x: W * (o.centerX + 0.75 * Math.cos(angle)), y: H * (o.centerY - 0.85 * Math.sin(angle)) }
  const start = T.drawStarts[cursor]
  const end = start + T.drawLength
  if (cursor === 0 && t < start) {
    const first = travelled(0, o.degreesPerSecond)
    const pen = inkPoint(first + penProgress(t) * (360 + OVERLAP), t, o)
    const arrive = ramp(t, T.cursorsIn, T.pathStart, Easing.out(Easing.cubic))
    const lift = ramp(t, T.pathStart + T.pathLength, start, Easing.inOut(Easing.cubic))
    return {
      x: mix(mix(outside.x, pen.x, arrive), rect.x, lift),
      y: mix(mix(outside.y, pen.y, arrive), rect.y, lift),
      drawing: arrive === 1,
    }
  }
  if (t < start) {
    const p = ramp(t, start - 0.42, start - 0.04, Easing.inOut(Easing.cubic))
    return { x: mix(outside.x, rect.x, p), y: mix(outside.y, rect.y, p), drawing: p === 1 }
  }
  const p = drawn(k, t)
  const leaving = ramp(t, end + 0.06, end + 0.06 + T.cursorsOut, Easing.in(Easing.cubic))
  return {
    x: mix(rect.x + rect.w * p, outside.x, leaving),
    y: mix(rect.y + rect.h * p, outside.y, leaving),
    drawing: leaving === 0,
  }
}

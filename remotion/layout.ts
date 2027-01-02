import { Easing, interpolate } from 'remotion'
import type { Logo } from './customers'
import type { Shot } from './shots'
import { T } from './timeline'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Orbit {
  /** The shape of the video. The ring's radii are already adjusted to it. */
  shot: Shot
  centerX: number
  centerY: number
  radiusX: number
  radiusY: number
  /** Turns the whole ring on screen, in degrees. Positive is clockwise. */
  rotation: number
  degreesPerSecond: number
  /** Degrees per second at which a frame already travels along the ring while its cursor draws it. 0 keeps it still. */
  speedWhileDrawn: number
  /** 0 keeps the ring flat; 1 gives it full perspective. */
  depth: number
  /** Images on the ring, and later in the row. At least the three that are drawn. */
  images: number
  /** Width of the row the images stack into, in pixels. */
  rowWidth: number
  /** The boxes in the row all turn at once, instead of one after another. */
  turnTogether: boolean
}

/** The image count that the timings, the frame sizes and the opening layout were tuned for. */
const TUNED_FOR = 5
/** Degrees between neighbours once the ring is complete. */
const stepOf = (images: number) => 360 / images

/** Frames 0 to 2 are drawn by the cursors and open the clip. Any others appear later. */
export const DRAWN = 3
const isDrawn = (k: number) => k < DRAWN
/** Position of frame k around the complete ring: drawn frames stay close to where they began, and the others fill the gaps. */
function placeOnRing(k: number, images: number) {
  const drawnPlaces = [0, 1, 2].map((i) => Math.round((i * images) / DRAWN))
  if (isDrawn(k)) return drawnPlaces[k]
  return Array.from({ length: images }, (_, i) => i).filter((i) => !drawnPlaces.includes(i))[k - DRAWN]
}

/** Shape of each frame, relative to a 195 × 165 base. Further frames repeat these. */
const SIZES = [
  [1.5, 1], [1.35, 0.95], [1.4, 1], [1.1, 1.1], [1.3, 0.95],
]
/** Frames shrink when there are more than the ring has room for. */
const crowding = (images: number) => Math.min(1, Math.sqrt(TUNED_FOR / images))
/** The large frame never stops drifting to the right. It is centred at this many seconds. */
const COVER_CENTRED_AT = 2.95

export type Size = Pick<Rect, 'w' | 'h'>

/** The tldraw logo as Opening.tsx draws it, in a 1920 × 1080 shot. */
export const OPENING = { w: 1920, h: 1080 }
export const TLDRAW: Rect = { x: 630, y: 454, w: 660, h: 171 }

/** The tldraw logo on its own, at the start and the end of the clip. */
export const tldrawAlone = ({ w, h, tldraw }: Shot): Rect => ({
  x: w / 2 + (TLDRAW.x - OPENING.w / 2) * tldraw,
  y: h / 2 + (TLDRAW.y - OPENING.h / 2) * tldraw,
  w: TLDRAW.w * tldraw,
  h: TLDRAW.h * tldraw,
})

/** How much of the shot a logo may fill when its artwork reaches past its main part. */
const FILL = 0.92

/** Space around the centre of a logo's main part that holds all of its artwork. */
function around({ art, part = art }: Logo): Size {
  const reach = (start: number, size: number, centre: number) => 2 * Math.max(centre - start, start + size - centre)
  return { w: reach(art.x, art.w, part.x + part.w / 2), h: reach(art.y, art.h, part.y + part.h / 2) }
}

/**
 * Places a logo file so that its main part is centred on the shot, or above that by `lift`, and fits the space: wide logos fill the width, and
 * compact ones the height. `largest` keeps the artwork outside of that part on the canvas.
 */
function placeLogo({ w, h, art, part, size = 1 }: Logo, space: Size, shot: Shot, largest: number): Rect {
  const main = part ?? art
  const fits = Math.min(space.w / main.w, space.h / main.h) * size
  const scale = part ? Math.min(fits, largest) : fits
  const top = (shot.h - main.h * scale) / 2 - (shot.lift ?? 0)
  return { x: shot.w / 2 - (main.x + main.w / 2) * scale, y: top - main.y * scale, w: w * scale, h: h * scale }
}

/** The customer on its own, as the images reveal it. */
export function logoAlone(logo: Logo, shot: Shot) {
  const { w, h } = around(logo)
  // The row of images reveals it, so it can't be taller than the row.
  return placeLogo(logo, shot.customer, shot, FILL * Math.min(shot.w / w, shot.rowHeight / h))
}

/** A cross in the centre of the shot, or above it by `lift`, with tldraw on its left and the customer on its right, or above and below it. The main parts of both are equally far from it. Side by side, `shiftY` moves the customer off the line through the cross. */
export function lockup(logo: Logo, shot: Shot) {
  const { stacked, tldraw: width, customer: space, gap, cross } = shot.lockup
  const { lift = 0 } = shot
  const fromCentre = gap + cross / 2
  const tldraw = { w: width, h: (width * TLDRAW.h) / TLDRAW.w }
  const { art, part = art, shiftY = 0 } = logo
  const whole = around(logo)
  /** From the far side of the gap to the edge of the shot. */
  const room = (length: number) => (FILL * length) / 2 - fromCentre
  const placed = placeLogo(logo, space, shot, stacked ? Math.min(room(shot.h) / art.h, (FILL * shot.w) / whole.w) : Math.min(room(shot.w) / art.w, (FILL * shot.h) / whole.h))
  const scale = placed.w / logo.w
  /** Artwork before the main part may reach a little into the gap. Any more moves the logo away, so that it never touches the cross, also as it leaves. */
  const clear = (before: number) => fromCentre + Math.max(0, before * scale - 0.3 * gap)
  const centred = { x: (shot.w - tldraw.w) / 2, y: (shot.h - tldraw.h) / 2 }
  // Both start centred on the shot, and move away from the cross.
  if (stacked) {
    return {
      tldraw: { ...tldraw, x: centred.x, y: shot.h / 2 - lift - fromCentre - tldraw.h },
      customer: { ...placed, y: placed.y + clear(part.y - art.y) + (part.h * scale) / 2 },
    }
  }
  // A tall logo stops at the edge of the shot.
  const most = Math.max(0, (shot.h - whole.h * scale) / 2)
  const down = Math.min(most, Math.max(-most, shiftY * tldraw.h))
  return {
    tldraw: { ...tldraw, x: shot.w / 2 - fromCentre - tldraw.w, y: centred.y - lift },
    customer: { ...placed, x: placed.x + clear(part.x - art.x) + (part.w * scale) / 2, y: placed.y + down },
  }
}

/** The bars share one row, just wider than whichever logo is wider. */
export const rowWidthFor = (logo: Logo, shot: Shot) => Math.max((logoAlone(logo, shot).w * around(logo).w) / logo.w, tldrawAlone(shot).w) + 24

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const
export const ramp = (t: number, from: number, to: number, easing: (n: number) => number) =>
  interpolate(t, [from, to], [0, 1], { ...clamp, easing })
export const mix = (a: number, b: number, p: number) => a + (b - a) * p
const mixRect = (a: Rect, b: Rect, p: number): Rect => ({
  x: mix(a.x, b.x, p),
  y: mix(a.y, b.y, p),
  w: mix(a.w, b.w, p),
  h: mix(a.h, b.h, p),
})

/** Where the first frame is when the ring starts to speed up, in degrees: upper right, heading up and over to the left. */
const EXIT = 48

/** Left edge of a place in the row, which is also the right edge of the one before. Whole pixels, so nothing shows through between neighbours. */
const barLeft = (slot: number, o: Orbit) => Math.round((o.shot.w - o.rowWidth) / 2 + (slot * o.rowWidth) / o.images)

/** Keeps the answers for each orbit. Every frame asks for the same few, and they take long to work out. */
function remember<Places extends number[], Answer>(workOut: (...args: [...Places, Orbit]) => Answer) {
  const known = new WeakMap<Orbit, Map<string, Answer>>()
  return (...args: [...Places, Orbit]): Answer => {
    const o = args[args.length - 1] as Orbit
    const key = args.slice(0, -1).join()
    let answers = known.get(o)
    if (!answers) known.set(o, (answers = new Map()))
    if (!answers.has(key)) answers.set(key, workOut(...args))
    return answers.get(key)!
  }
}

/** Centre of a bar in the row. */
const barCentre = (slot: number, o: Orbit) => (barLeft(slot, o) + barLeft(slot + 1, o)) / 2

/** Degrees the ring turns, from the moment it speeds up, until the frame for this slot is just short of its bar. */
const runUp = remember((slot: number, o: Orbit) => {
  const x = barCentre(slot, o) + o.shot.dropAhead
  // Over the top, from its rightmost to its leftmost point, x only ever falls as the angle grows, so halving the range finds the angle.
  let [low, high] = sidesOf(T.gatherStart, o)
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2
    if (onRing(middle, T.gatherStart, o).x > x) low = middle
    else high = middle
  }
  return low - EXIT + stepOf(o.images) * slot
})

/** How fast the ring gains speed while it empties, in degrees per second squared, so that the last frame drops on time. */
const whip = (o: Orbit) =>
  Math.max(0, (2 * (runUp(o.images - 1, o) - o.degreesPerSecond * T.gatherLength)) / T.gatherLength ** 2)

/** Seconds of full-speed travel covered after `s` seconds, when the first `length` seconds go into getting up to speed. */
const easedIn = (s: number, length: number) => (s <= 0 ? 0 : s < length ? (s * s) / (2 * length) : s - length / 2)

/** Degrees turned since the orbit began: easing up to full speed, then faster and faster as the ring whips its frames into the row. */
function turned(t: number, o: Orbit) {
  const speed = o.degreesPerSecond
  const cruising = speed * easedIn(t - T.orbitStart, T.orbitRamp)
  const g = Math.max(0, t - T.gatherStart)
  return g > 0 ? cruising + (whip(o) * g * g) / 2 : cruising
}

/** When the frame in this slot leaves the ellipse. */
function leavesAt(slot: number, o: Orbit) {
  const [turn, speed, gain] = [runUp(slot, o), o.degreesPerSecond, whip(o)]
  return T.gatherStart + (gain < 1e-6 ? turn / speed : (Math.sqrt(speed * speed + 2 * gain * turn) - speed) / gain)
}

const wrap = (degrees: number, by: number) => ((degrees % by) + by) % by
/** The same angle moved by whole steps to be as close to 0 as possible. */
const nearest = (degrees: number, step: number) => wrap(degrees + step / 2, step) - step / 2

/** Starting angle of the ring, just past the right-hand side. The pen starts here, whatever the speed or the number of images. */
const START = -1.5

const travelled = (t: number, o: Orbit) => START + turned(t, o)

/** How far the ring has rearranged itself for all its images, from 0 to 1. The large frame hides most of it. */
const settled = (t: number) => ramp(t, T.spawnStart, T.spawnStart + T.settleLength, Easing.inOut(Easing.cubic))

/** Drawn frames open evenly spaced, then shuffle along to make room for the new ones. */
function place(k: number, t: number, o: Orbit) {
  const step = stepOf(o.images)
  // One frame has to reach the exit exactly at gatherStart, whatever the number of images.
  const target = step * placeOnRing(k, o.images) + nearest(EXIT - travelled(T.gatherStart, o), step)
  if (!isDrawn(k)) return target
  return mix((360 / DRAWN) * k, target, settled(t))
}

/** The ring is drawn flat and tips into 3D as it starts to spin. */
const tipped = (t: number) => ramp(t, T.orbitStart, T.orbitStart + T.tipLength, Easing.inOut(Easing.cubic))

/** How strongly perspective distorts the ring at time t. 0 is flat. */
export const ringStrength = (t: number, o: Orbit) => 0.3 * o.depth * tipped(t)

/**
 * A point on the ring as the camera sees it. The ellipse is a circle seen at an angle, so its bottom is
 * nearest: points there spread out and points at the top draw together. `push` moves the point outwards in pixels.
 */
export function onRing(degrees: number, t: number, o: Orbit, push = 0) {
  const { w: W, h: H } = o.shot
  const a = (degrees * Math.PI) / 180
  const strength = ringStrength(t, o)
  const zoom = 1 / (1 + strength * Math.sin(a))
  // Perspective lowers the ring's middle, so lift it back to the centre of the logo.
  const lift = (H * o.radiusY * strength) / (1 - strength ** 2)
  const centre = { x: W * o.centerX, y: H * o.centerY }
  const flat = {
    x: centre.x + (W * o.radiusX + push) * Math.cos(a) * zoom,
    y: centre.y - (H * o.radiusY + push) * Math.sin(a) * zoom - lift,
  }
  return { ...rotate(flat, centre, o.rotation), zoom }
}

/** Turns a point around another one, clockwise on screen. */
export function rotate(p: Point, around: Point, degrees: number): Point {
  const a = (degrees * Math.PI) / 180
  const [dx, dy] = [p.x - around.x, p.y - around.y]
  return { x: around.x + dx * Math.cos(a) - dy * Math.sin(a), y: around.y + dx * Math.sin(a) + dy * Math.cos(a) }
}

/** The angles where the ring reaches furthest right and furthest left on screen: where the slope of x in `onRing` is 0. */
function sidesOf(t: number, o: Orbit) {
  const { w: W, h: H } = o.shot
  const a = (o.rotation * Math.PI) / 180
  const wide = W * o.radiusX * Math.cos(a)
  const tall = H * o.radiusY * Math.sin(a)
  const turn = Math.atan2(tall, wide)
  const shift = Math.asin((ringStrength(t, o) * wide) / Math.hypot(wide, tall))
  return [turn - shift, turn + Math.PI + shift].map((radians) => (radians * 180) / Math.PI)
}

/** Seconds a frame takes to start moving under its cursor. */
const DRAWN_RAMP = 0.15

/**
 * Degrees that a drawn frame is still behind its place on the ring. It starts moving as soon as its cursor starts
 * to draw, and has caught up exactly when the ring reaches full speed. From then on this is 0.
 */
function behind(k: number, t: number, o: Orbit) {
  if (!isDrawn(k)) return 0
  const start = T.drawStarts[k]
  const covered = (at: number) => easedIn(at - start, DRAWN_RAMP) - easedIn(at - T.orbitStart, T.orbitRamp)
  return o.speedWhileDrawn * (covered(T.orbitStart + T.orbitRamp) - covered(t))
}

/** Frame k on the ring at time t. Anticlockwise on screen. Frames at the bottom are nearest, so they are largest. */
const onOrbit = (k: number, t: number, o: Orbit) => frameAt(k, place(k, t, o) + travelled(t, o) - behind(k, t, o), t, o)

/** Frame k at any angle of the ring. */
function frameAt(k: number, degrees: number, t: number, o: Orbit) {
  const angle = (degrees * Math.PI) / 180
  const near = -Math.sin(angle)
  const { x: cx, y: cy, zoom } = onRing(degrees, t, o)
  const [wide, tall] = SIZES[k % SIZES.length]
  // Shrinks behind the large frame, while the others spawn.
  const fit = mix(1, crowding(o.images), settled(t))
  const scale = mix(1 + 0.32 * near, zoom, o.depth * tipped(t)) * fit
  const w = 195 * wide * scale * o.shot.images
  const h = 165 * tall * scale * o.shot.images
  return { rect: { x: cx - w / 2, y: cy - h / 2, w, h }, near }
}

/**
 * Place in the row, from the left. Frames stack in the order they are travelling: the first to reach the exit
 * lands on the far left, and each one behind it lands to the right of the last.
 */
const barSlot = remember((k: number, o: Orbit) => {
  const angle = place(k, T.gatherStart, o) + travelled(T.gatherStart, o)
  return Math.round(wrap(EXIT - angle, 360) / stepOf(o.images)) % o.images
})

/** A frame drops in this share of the time it would need at the speed it leaves the ring with. Below 1, it lands faster than it left. */
const DROP_TIME = 0.8

const centreOf = ({ x, y, w, h }: Rect) => ({ x: x + w / 2, y: y + h / 2 })

/** The last stretch of a frame's way into the row. It carries on in the direction of the ellipse, then bends straight down into its bar. */
const dropOf = remember((k: number, slot: number, o: Orbit) => {
  const leaves = leavesAt(slot, o)
  const start = centreOf(onOrbit(k, leaves, o).rect)
  const before = centreOf(onOrbit(k, leaves - 0.002, o).rect)
  const end = { x: barCentre(slot, o), y: o.shot.h / 2 - (o.shot.lift ?? 0) }
  const reach = (end.x - start.x) / (start.x - before.x)
  const bend = { x: end.x, y: start.y + (start.y - before.y) * reach }
  const curve = (u: number) => ({
    x: mix(mix(start.x, bend.x, u), mix(bend.x, end.x, u), u),
    y: mix(mix(start.y, bend.y, u), mix(bend.y, end.y, u), u),
  })
  // Lengths along the curve, so that the speed on screen follows the timing exactly.
  const points = Array.from({ length: 41 }, (_, i) => curve(i / 40))
  const lengths = [0]
  points.slice(1).forEach((p, i) => lengths.push(lengths[i] + Math.hypot(p.x - points[i].x, p.y - points[i].y)))
  const speed = Math.hypot(start.x - before.x, start.y - before.y) / 0.002
  return { leaves, lands: leaves + (DROP_TIME * lengths[40]) / speed, curve, lengths }
})

/**
 * A frame on its way into the row. It races along the ellipse with the ring, which keeps speeding up, then drops
 * into its bar, faster still.
 * `picture` is the size of the image inside. It grows with the frame, and never changes once it has landed.
 */
function hop(k: number, bar: Rect, t: number, o: Orbit, { leaves, lands, curve, lengths }: ReturnType<typeof dropOf>): { rect: Rect; picture: Size } {
  const p = ramp(t, leaves, lands, (n) => n)
  const flown = (DROP_TIME * p + (1 - DROP_TIME) * p ** 3) * lengths[40]
  const next = Math.max(1, lengths.findIndex((length) => length >= flown - 1e-6))
  const at = t < leaves ? centreOf(onOrbit(k, t, o).rect) : curve((next - 1 + (flown - lengths[next - 1]) / (lengths[next] - lengths[next - 1])) / 40)

  // Takes the shape of its bar while it is still on the ellipse, because the drop itself is very short.
  const from = onOrbit(k, lands - T.shapeLength, o).rect
  const shaped = ramp(t, lands - T.shapeLength, lands, Easing.in(Easing.quad))
  const w = mix(from.w, bar.w, shaped)
  const h = mix(from.h, bar.h, shaped)
  // Keeps its proportions, and ends just large enough to fill the bar.
  const grown = mix(1, Math.max(bar.w / from.w, bar.h / from.h), shaped)
  return { rect: { x: at.x - w / 2, y: at.y - h / 2, w, h }, picture: { w: from.w * grown, h: from.h * grown } }
}

/** When the first box starts to turn, how much later the last one starts, and when the whole customer logo has been revealed. */
export function turnTimes({ turnTogether }: Pick<Orbit, 'turnTogether'>) {
  const start = turnTogether ? T.turnTogetherStart : T.turnStart
  const spread = turnTogether ? 0 : T.turnSpread
  return { start, spread, done: start + spread + T.turnLength }
}

/** One after another, the boxes always take the same time in total, however many there are. */
function turnsAt(slot: number, o: Orbit) {
  const { start, spread } = turnTimes(o)
  return start + (spread * slot) / (o.images - 1)
}

const quarter = (t: number, from: number) => ramp(t, from, from + T.turnLength, Easing.bezier(0.6, 0, 0.25, 1))

/** Quarter turns made by the box in this slot: 0 shows its image, and 1 the customer logo. */
const turnOf = (slot: number, t: number, o: Orbit) => quarter(t, turnsAt(slot, o))

/** The pen goes a little past where it started, as a hand-drawn loop does. */
const OVERLAP = 13

/** One point on the inked ellipse: the orbit plus a slight, repeatable unsteadiness of the hand. */
function inkPoint(degrees: number, t: number, o: Orbit) {
  const a = (degrees * Math.PI) / 180
  // The hand drifts inwards, so the two ends of the loop miss each other.
  const drift = 11 - (22 * (degrees - travelled(0, o))) / 360
  const wobble = 5 * Math.sin(2 * a + 0.6) + 3 * Math.sin(3 * a + 2.1) + 1.6 * Math.sin(7 * a)
  const point = onRing(degrees, t, o, drift + wobble)
  return {
    x: point.x,
    y: point.y,
    // 0 at the top of the ring, 1 at the bottom, turned slightly so it looks drawn by hand.
    near: (1 - Math.sin(a + 0.35)) / 2,
  }
}

/** The ink on screen at time t. The pen pulls the head around, and later the tail chases it until nothing is left. */
export function inkPoints(t: number, o: Orbit) {
  if (t < T.pathStart || t >= T.eraseStart + T.eraseLength) return []
  const first = travelled(0, o)
  const head = first + penProgress(t) * (360 + OVERLAP)
  const tail = first + eraseProgress(t) * (360 + OVERLAP)
  const count = Math.max(2, Math.ceil((head - tail) / 2))
  return Array.from({ length: count + 1 }, (_, i) => inkPoint(mix(tail, head, i / count), t, o))
}

const eraseProgress = (t: number) => ramp(t, T.eraseStart, T.eraseStart + T.eraseLength, Easing.bezier(0.5, 0, 0.6, 1))
const penProgress = (t: number) => ramp(t, T.pathStart, T.pathStart + T.pathLength, Easing.bezier(0.4, 0.1, 0.45, 1))

/** Undrawn frames burst out from behind the large frame, one after another. */
function spawnTime(k: number, images: number) {
  const spawned = images - DRAWN
  // They all have to come out while the large frame is still there to hide them.
  const stagger = Math.min(T.spawnStagger, T.spawnSpread / Math.max(1, spawned - 1))
  return T.spawnStart + (k - DRAWN) * stagger
}

/** Corner radius of the semicolon tile, relative to its shorter side. */
const TILE_RADIUS = 29.7333 / 228.773

export function layoutFrames(t: number, o: Orbit) {
  const { w: W, h: H, cover: large, drift: speed, rowHeight: full, lift = 0 } = o.shot
  return Array.from({ length: o.images }, (_, k) => {
    const slot = barSlot(k, o)
    const orbit = onOrbit(k, t, o)
    let rect = orbit.rect
    let z = 10 + orbit.near * 5
    let picture: Size | null = null
    let turn = 0
    /** The same as `turn`, but even in speed: how far the swipe that replaces the image with the customer logo is. */
    let leaving = 0
    /** 0 on the ring, and 1 while this is the large frame in front of tldraw. */
    let cover = 0
    // Square when drawn, as round as the semicolon tile on the ring, and square again on landing in the row.
    const drop = dropOf(k, slot, o)
    const reshapes = drop.lands - T.shapeLength
    const round =
      ramp(t, T.orbitStart, T.orbitStart + T.tipLength, Easing.inOut(Easing.cubic)) -
      ramp(t, reshapes, drop.lands, Easing.inOut(Easing.quad))

    if (!isDrawn(k)) {
      const out = ramp(t, spawnTime(k, o.images), spawnTime(k, o.images) + T.spawnLength, Easing.out(Easing.back(1.1)))
      rect = mixRect({ x: W / 2 - rect.w / 4, y: H / 2 - rect.h / 4, w: rect.w / 2, h: rect.h / 2 }, rect, out)
    }

    // The frame the hand holds swings in front of tldraw.
    if (k === HAND) {
      const inOut = Easing.inOut(Easing.cubic)
      cover = ramp(t, T.coverIn, T.coverFull, inOut) - ramp(t, T.coverHoldEnd, T.coverOut, inOut)
      const drift = speed * (t - COVER_CENTRED_AT)
      rect = mixRect(rect, { x: W / 2 - large.w / 2 + drift, y: H / 2 - large.h / 2, ...large }, cover)
      if (cover > 0) z = 30
    }

    if (t > reshapes) {
      const left = barLeft(slot, o)
      const bar = { x: left, y: (H - full) / 2 - lift, w: barLeft(slot + 1, o) - left, h: full }
      ;({ rect, picture } = hop(k, bar, t, o, drop))
      turn = turnOf(slot, t, o)
      leaving = ramp(t, turnsAt(slot, o), turnsAt(slot, o) + T.turnLength, (n) => n)
      // Each image lands on top of the one before it.
      z = 20 + slot / 10
    }
    return { k, rect, landed: t >= drop.lands, picture: picture ?? { w: rect.w, h: rect.h }, z, turn, leaving, cover, radius: TILE_RADIUS * Math.min(rect.w, rect.h) * round }
  })
}

/** All that the images reach on their way around the ellipse, before and after it tips into 3D, and how much of the tldraw logo they cover at most, from 0 to 1. */
export function reachOf(o: Orbit): { left: number; top: number; right: number; bottom: number; hidesLogo: number } {
  const { w: W, h: H } = o.shot
  const logo = tldrawAlone(o.shot)
  const reach = { left: W, top: H, right: 0, bottom: 0, hidesLogo: 0 }
  for (const t of [T.drawStarts[1], T.gatherStart]) {
    for (let k = 0; k < o.images; k++) {
      for (let degrees = 0; degrees < 360; degrees += 10) {
        const { x, y, w, h } = frameAt(k, degrees, t, o).rect
        reach.left = Math.min(reach.left, x)
        reach.top = Math.min(reach.top, y)
        reach.right = Math.max(reach.right, x + w)
        reach.bottom = Math.max(reach.bottom, y + h)
        const across = Math.min(x + w, W / 2 + logo.w / 2) - Math.max(x, W / 2 - logo.w / 2)
        const down = Math.min(y + h, H / 2 + logo.h / 2) - Math.max(y, H / 2 - logo.h / 2)
        reach.hidesLogo = Math.max(reach.hidesLogo, (Math.max(0, across) * Math.max(0, down)) / (logo.w * logo.h))
      }
    }
  }
  return reach
}

/** When each image lands in the row, from left to right, in seconds. */
export const landingTimes = (o: Orbit) => Array.from({ length: o.images }, (_, k) => k).sort((a, b) => barSlot(a, o) - barSlot(b, o)).map((k) => dropOf(k, barSlot(k, o), o).lands)

/** How much of frame k is visible: dragged out by its cursor from 0 to 1, or there at once when it spawns. */
export function drawn(k: number, t: number, o: Orbit) {
  if (!isDrawn(k)) return t >= spawnTime(k, o.images) ? 1 : 0
  const start = T.drawStarts[k]
  return ramp(t, start, start + T.drawLengths[k], Easing.bezier(0.45, 0, 0.15, 1))
}

/**
 * Each cursor comes in from the edge nearest its frame, drags the frame out, and leaves the way it came.
 * The first one inks the ellipse and twirls its pen before drawing its frame. `spin` turns the pen, in degrees.
 */
export function cursorAt(k: number, t: number, o: Orbit): { x: number; y: number; tool: 'pointer' | 'frame' | 'pen' | 'hand'; spin?: number } {
  // The frame may already be moving, so the cursor moves along with it.
  const { rect } = onOrbit(k, t, o)
  const outside = outsideOf(k, 0, o)
  const start = T.drawStarts[k]
  const end = start + T.drawLengths[k]
  if (k === 0 && t < start) {
    const first = travelled(0, o)
    const pen = inkPoint(first + penProgress(t) * (360 + OVERLAP), t, o)
    const arrive = ramp(t, T.cursorsIn, T.pathStart, Easing.out(Easing.cubic))
    const lift = ramp(t, INKED, start, Easing.inOut(Easing.cubic))
    const { spin, hop } = twirl(t)
    return {
      x: mix(mix(outside.x, pen.x, arrive), rect.x, lift),
      y: mix(mix(outside.y, pen.y, arrive), rect.y, lift) - hop,
      tool: 'pen',
      spin,
    }
  }
  if (t < start) {
    const p = ramp(t, start - 0.42, start - 0.04, Easing.inOut(Easing.cubic))
    return { x: mix(outside.x, rect.x, p), y: mix(outside.y, rect.y, p), tool: p === 1 ? 'frame' : 'pointer' }
  }
  const p = drawn(k, t, o)
  const leaving = ramp(t, end + 0.06, end + 0.06 + T.cursorsOut, Easing.in(Easing.cubic))
  return {
    x: mix(rect.x + rect.w * p, outside.x, leaving),
    y: mix(rect.y + rect.h * p, outside.y, leaving),
    tool: leaving === 0 ? 'frame' : 'pointer',
  }
}

/** The ink is done and the pen is free to twirl. */
const INKED = T.pathStart + T.pathLength

/** How high the twirling pen bounces, in pixels, and the smaller bounce when it lands. */
const TWIRL_BOUNCE = { up: 48, again: 10, landsAt: 0.76 }

/** One full clockwise turn while the pen bounces up off the line. */
function twirl(t: number) {
  const p = ramp(t, INKED, INKED + T.twirlLength, (n) => n)
  const { up, again, landsAt } = TWIRL_BOUNCE
  const arc = (n: number) => 4 * n * (1 - n)
  return {
    spin: 360 * Easing.inOut(Easing.sin)(p),
    hop: p < landsAt ? up * arc(p / landsAt) : again * arc((p - landsAt) / (1 - landsAt)),
  }
}

/** The pen on its own: it inks the ellipse, twirls, then leaves the way it came instead of drawing a frame. */
export function penAt(t: number, o: Orbit): ReturnType<typeof cursorAt> {
  if (t < INKED) return cursorAt(0, t, o)
  const from = inkPoint(travelled(0, o) + 360 + OVERLAP, t, o)
  const to = cursorAt(0, 0, o)
  const p = ramp(t, INKED, INKED + T.twirlLength + T.cursorsOut, Easing.in(Easing.cubic))
  const { spin, hop } = twirl(t)
  return { x: mix(from.x, to.x, p), y: mix(from.y, to.y, p) - hop, tool: 'pen', spin }
}

/** The customer cursor whose frame gets pushed. */
export const HAND = 1

/** Off screen, straight out from where frame k is at time t. */
function outsideOf(k: number, t: number, o: Orbit) {
  const angle = ((place(k, t, o) + travelled(t, o) - o.rotation) * Math.PI) / 180
  const { w, h } = o.shot
  // Far enough for the name next to the cursor to be out of sight too, however narrow the shot is.
  // Further still when the ellipse is not in the middle.
  const reach = { x: w / 2 + 480 + w * Math.abs(o.centerX - 0.5), y: h * (0.85 + Math.abs(o.centerY - 0.5)) }
  return { x: w * o.centerX + reach.x * Math.cos(angle), y: h * o.centerY - reach.y * Math.sin(angle) }
}

/** The hand holds its frame while the ring gets up to speed, then lets go and leaves as a pointer. */
export function handAt(t: number, o: Orbit, drawsFrame: boolean): ReturnType<typeof cursorAt> {
  const drawnBy = T.drawStarts[HAND] + T.drawLengths[HAND] + 0.06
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

interface Point {
  x: number
  y: number
}

/** Moves from a to b, leaving and arriving at the given velocities, so a hand follows through after a throw. */
function glide(a: Point, va: Point, b: Point, vb: Point, seconds: number, elapsed: number): Point {
  const u = Math.min(1, Math.max(0, elapsed / seconds))
  const axis = (p0: number, v0: number, p1: number, v1: number) =>
    (2 * u ** 3 - 3 * u ** 2 + 1) * p0 + (u ** 3 - 2 * u ** 2 + u) * v0 * seconds + (3 * u ** 2 - 2 * u ** 3) * p1 + (u ** 3 - u ** 2) * v1 * seconds
  return { x: axis(a.x, va.x, b.x, vb.x), y: axis(a.y, va.y, b.y, vb.y) }
}

const STILL: Point = { x: 0, y: 0 }
const speedOf = (at: (t: number) => Point, t: number): Point => {
  const [a, b] = [at(t - 0.02), at(t)]
  return { x: (b.x - a.x) / 0.02, y: (b.y - a.y) / 0.02 }
}

/** Where a hand holds frame k. */
const gripOn = (k: number, o: Orbit) => (t: number): Point => {
  const { rect } = layoutFrames(t, o)[k]
  return { x: rect.x + rect.w * 0.6, y: rect.y + rect.h * 0.6 }
}

/** Where the hand lets go of the large frame, and how fast it moves then. */
const throwOf = remember((o: Orbit) => ({ from: gripOn(HAND, o)(T.throwCover), speed: speedOf(gripOn(HAND, o), T.throwCover) }))

/**
 * The customer's hand when it throws the large frame over the tldraw logo. It leaves to the right and stays away:
 * the images go into the row by themselves. Returns null when it has nothing to throw yet.
 */
export function throwingHandAt(t: number, o: Orbit): ReturnType<typeof cursorAt> | null {
  if (t < T.handGrab) return null
  if (t < T.throwCover) return { ...gripOn(HAND, o)(t), tool: 'hand' }
  const { from, speed } = throwOf(o)
  const since = t - T.throwCover
  const out = glide(from, speed, { x: o.shot.w + 200, y: (o.shot.h * 700) / 1080 }, STILL, T.cursorsOut, since)
  return { ...out, tool: since < 0.1 ? 'hand' : 'pointer' }
}

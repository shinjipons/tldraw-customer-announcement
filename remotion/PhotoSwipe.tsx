import type { ReactNode } from 'react'
import { Easing } from 'remotion'
import { ramp, type Size } from './layout'
import { T } from './timeline'

const INK = '#1d1d1d'
const WHITE = '#fff'

/** Squares on top of each other in a band. */
const ROWS = 3
/** How far some bands shoot past the frame, in squares. */
const LONGEST = 3

/**
 * The bands that sweep across a frame, from top to bottom, or from left to right for a swipe that goes down. `late` and `length` are shares of the whole swipe, and the
 * uneven ones make its front jagged. `past` is how many squares the band goes past the frame, where it breaks up into stripes.
 */
const BANDS = [
  { late: 0.12, length: 0.72, past: 2 },
  { late: 0, length: 0.68, past: 3 },
  { late: 0.28, length: 0.72, past: 0 },
  { late: 0.08, length: 0.8, past: 2 },
]

/** The colours of the two blocks in each band: first the one at the back, then the one in front. `null` is the colour of the cursor that drew the frame. */
const PAINT: [string | null, string | null][] = [
  [null, INK],
  [WHITE, null],
  [INK, null],
  [null, WHITE],
]

const ease = Easing.bezier(0.45, 0, 0.3, 1)

/** Measured along the way the swipe goes, and across it: for a swipe to the right, `start` is the top of the band and `breadth` its height. */
interface Band {
  start: number
  breadth: number
  /** Side of a square, in pixels. */
  cell: number
  /** Where the back is, where the two blocks meet, and how far the front has come, in pixels from where the swipe enters the frame. */
  tail: number
  middle: number
  head: number
  end: number
  paint: [string | null, string | null]
}

interface Swipe {
  /** From 0 to 1. */
  progress: number
  k: number
  size: Size
  /** Goes from top to bottom, instead of from left to right. Nothing shows below the frame: every band slides out behind its bottom edge. */
  down?: boolean
  /** How many bands there are. */
  count?: number
}

/** Where every band is, `progress` of the way through the swipe of frame k. */
function bandsAt({ progress, k, size, down, count = BANDS.length }: Swipe): Band[] {
  const [along, across] = down ? [size.h, size.w] : [size.w, size.h]
  return Array.from({ length: count }, (_, i) => {
    // Each round through the bands starts one further, so that many bands do not look like a pattern.
    const { late, length, past } = BANDS[(i + Math.floor(i / BANDS.length)) % BANDS.length]
    // Whole pixels, so that no gaps show between the bands.
    const start = Math.round((across * i) / count)
    const breadth = Math.round((across * (i + 1)) / count) - start
    const cell = breadth / ROWS
    // Going down, far enough for the last squares to be out of sight.
    const end = along + (down ? ROWS : past) * cell
    // The back sets off later than the front, so the blocks stretch while they are fast, and close up as they stop.
    const at = (from: number, to: number) => end * ramp(progress, late + length * from, late + length * to, ease)
    return { start, breadth, cell, tail: at(0.3, 1), middle: at(0.14, 0.86), head: at(0, 0.7), end, paint: PAINT[(i + k) % PAINT.length] }
  })
}

/** When the swipe of frame k starts, in seconds. */
export const swipeStart = (k: number) => Math.max(T.swipeStarts[k], T.drawStarts[k] + T.drawLengths[k])

/** How far the swipe of frame k is, from 0 to 1. */
export const swipeProgress = (k: number, t: number) => ramp(t, swipeStart(k), swipeStart(k) + T.swipeLength, (n) => n)

/** When the first swipe starts and the last one ends, in seconds. */
export const swipeTimes = (): [from: number, to: number] => {
  const starts = T.swipeStarts.map((_, k) => swipeStart(k))
  return [Math.min(...starts), Math.max(...starts) + T.swipeLength]
}

/** What the swipe replaces, where it still has to come: the empty frame, or at the end the photo. It goes on top of what replaces it, so that needs no mask. */
export function SwipeCover({ children, ...swipe }: Swipe & { children: ReactNode }) {
  const { size, down } = swipe
  const edge = down ? size.h : size.w
  const bands = bandsAt(swipe)
  return bands.map(({ start, breadth, cell, head }, i) => {
    if (head >= edge) return null
    // When the clip is scaled, what is below would show through the seams. So this reaches a little below the blocks, and over
    // the bands on both sides where those still have to be swept too.
    const front = Math.max(0, Math.floor(head) - 1)
    const waits = (band?: Band) => band && band.head <= head
    const from = waits(bands[i - 1]) ? start - cell : start
    const to = start + breadth + (waits(bands[i + 1]) ? cell : 0)
    const part = down ? { x: from, y: front, w: to - from, h: edge - front } : { x: front, y: from, w: edge - front, h: to - from }
    return (
      <div key={i} style={{ position: 'absolute', left: part.x, top: part.y, width: part.w, height: part.h, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: -part.x, top: -part.y, width: size.w, height: size.h, background: WHITE }}>{children}</div>
      </div>
    )
  })
}

/** The blocks that sweep across the frame. They go over its edges, so they belong outside of anything that cuts them off. With several colours, the bands take turns. */
export function SwipeBlocks({ colors, ...swipe }: Swipe & { colors: string[] }) {
  const { size, down } = swipe
  const bands = bandsAt(swipe)
  const width = size.w + (down ? 0 : Math.ceil(LONGEST * Math.max(...bands.map(({ cell }) => cell))))
  const height = size.h
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} shapeRendering="crispEdges" style={{ position: 'absolute', left: 0, top: 0 }}>
      {bands.map((band, i) => <Blocks key={i} band={band} edge={down ? size.h : size.w} down={down} color={colors[i % colors.length]} />)}
    </svg>
  )
}

function Blocks({ band: { start, breadth, cell, tail, middle, head, end, paint }, edge, down, color }: { band: Band; edge: number; down?: boolean; color: string }) {
  const [back, front] = paint.map((fill) => fill ?? color)
  if (head <= 0 || tail >= end) return null
  /** A piece of a band between two places, cut off where the swipe enters the frame and at the front, and going down also where it leaves. */
  const piece = (key: string, from: number, to: number, fill: string, side = start, across = breadth) => {
    const near = Math.max(0, from)
    const along = Math.min(head, to, down ? edge : end) - near
    return along > 0 && <rect key={key} {...(down ? { x: side, y: near, width: across, height: along } : { x: near, y: side, width: along, height: across })} fill={fill} />
  }
  /** Four squares around a gap, like the tile in the tldraw logo, just behind `x`. What is below shows in the gap and the corners. */
  const squares = (name: string, x: number, fill: string) =>
    [1, 2, 3].flatMap((column) => Array.from({ length: ROWS }, (_, row) => (row + column) % 2 === 0 && piece(`${name} ${column} ${row}`, x - column * cell, x - (column - 1) * cell, fill, start + row * cell, cell)))

  // Once the back has reached the edge of the frame, only stripes are left of what is past it.
  if (tail >= edge && !down) {
    const stripe = cell / 4
    const count = Math.floor((end - edge) / (2 * stripe))
    return Array.from({ length: count }, (_, i) => edge + (2 * i + 1) * stripe).filter((x) => x > tail).map((x) => piece(`stripe ${x}`, x, x + stripe, back === WHITE ? front : back))
  }
  return (
    <>
      {piece('back', tail, middle, back)}
      {squares('tail', tail, back)}
      {piece('front', middle, head, front)}
      {middle > tail && squares('middle', middle, front)}
    </>
  )
}

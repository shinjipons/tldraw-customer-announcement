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
 * The bands that sweep across a frame, from top to bottom. `late` and `length` are shares of the whole swipe, and the
 * uneven ones make its front jagged. `past` is how many squares the band goes past the frame, where it breaks up into stripes.
 */
const BANDS = [
  { late: 0.12, length: 0.72, past: 2 },
  { late: 0, length: 0.68, past: 3 },
  { late: 0.28, length: 0.72, past: 0 },
  { late: 0.08, length: 0.8, past: 2 },
]

/** The colours of the two blocks in each band: first the one next to the photo, then the one in front. `null` is the colour of the cursor that drew the frame. */
const PAINT: [string | null, string | null][] = [
  [null, INK],
  [WHITE, null],
  [INK, null],
  [null, WHITE],
]

const ease = Easing.bezier(0.45, 0, 0.3, 1)

interface Band {
  top: number
  height: number
  /** Side of a square, in pixels. */
  cell: number
  /** Where the photo ends, where the two blocks meet, and how far the front has come, in pixels from the left of the frame. */
  tail: number
  middle: number
  head: number
  end: number
  paint: [string | null, string | null]
}

/** Where every band is, `progress` of the way through the swipe of frame k. */
function bandsAt(progress: number, k: number, { w, h }: Size): Band[] {
  return BANDS.map(({ late, length, past }, i) => {
    // Whole pixels, so that no gaps show between the bands.
    const top = Math.round((h * i) / BANDS.length)
    const height = Math.round((h * (i + 1)) / BANDS.length) - top
    const cell = height / ROWS
    const end = w + past * cell
    // The back sets off later than the front, so the blocks stretch while they are fast, and close up as they stop.
    const at = (from: number, to: number) => end * ramp(progress, late + length * from, late + length * to, ease)
    return { top, height, cell, tail: at(0.3, 1), middle: at(0.14, 0.86), head: at(0, 0.7), end, paint: PAINT[(i + k) % PAINT.length] }
  })
}

/** How far the swipe of frame k is, from 0 to 1. It starts as soon as the frame is drawn, one frame after another. */
export function swipeProgress(k: number, t: number) {
  const start = swipeStart(k)
  return ramp(t, start, start + T.fillLength, (n) => n)
}

const swipeStart = (k: number) => Math.max(T.fillStart + k * T.fillStagger, T.drawStarts[k] + T.drawLengths[k])

/** When the first swipe starts and the last one ends, in seconds. */
export const swipeTimes = (): [from: number, to: number] => {
  const starts = T.drawStarts.map((_, k) => swipeStart(k))
  return [Math.min(...starts), Math.max(...starts) + T.fillLength]
}

/** The empty frame, where the swipe still has to come. It goes on top of the photo, so the photo itself needs no mask. */
export function SwipeCover({ progress, k, size, children }: { progress: number; k: number; size: Size; children: ReactNode }) {
  const bands = bandsAt(progress, k, size)
  return bands.map(({ top, height, cell, head }, i) => {
    if (head >= size.w) return null
    // When the clip is scaled, the photo would show through the seams. So this reaches a little below the blocks, and over
    // the bands above and below where those are still empty too.
    const left = Math.max(0, Math.floor(head) - 1)
    const empty = (band?: Band) => band && band.head <= head
    const from = empty(bands[i - 1]) ? top - cell : top
    const to = top + height + (empty(bands[i + 1]) ? cell : 0)
    return (
      <div key={i} style={{ position: 'absolute', left, top: from, width: size.w - left, height: to - from, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: -left, top: -from, width: size.w, height: size.h, background: WHITE }}>{children}</div>
      </div>
    )
  })
}

/** The blocks that sweep across the frame. They go over its edges, so they belong outside of anything that cuts them off. */
export function SwipeBlocks({ progress, k, size, color }: { progress: number; k: number; size: Size; color: string }) {
  const bands = bandsAt(progress, k, size)
  const width = size.w + Math.ceil(LONGEST * Math.max(...bands.map(({ cell }) => cell)))
  return (
    <svg width={width} height={size.h} viewBox={`0 0 ${width} ${size.h}`} shapeRendering="crispEdges" style={{ position: 'absolute', left: 0, top: 0 }}>
      {bands.map((band, i) => <Blocks key={i} band={band} edge={size.w} color={color} />)}
    </svg>
  )
}

function Blocks({ band: { top, height, cell, tail, middle, head, end, paint }, edge, color }: { band: Band; edge: number; color: string }) {
  const [back, front] = paint.map((fill) => fill ?? color)
  if (head <= 0 || tail >= end) return null
  /** A piece of a band between two places, cut off at the left of the frame and at the front. */
  const piece = (key: string, from: number, to: number, fill: string, y = top, h = height) => {
    const left = Math.max(0, from)
    const right = Math.min(head, to)
    return right > left && <rect key={key} x={left} y={y} width={right - left} height={h} fill={fill} />
  }
  /** Two columns of squares just behind `x`, like a chessboard. What is below shows between them. */
  const squares = (name: string, x: number, fill: string) =>
    [1, 2].flatMap((column) => Array.from({ length: ROWS }, (_, row) => (row + column) % 2 === 0 && piece(`${name} ${column} ${row}`, x - column * cell, x - (column - 1) * cell, fill, top + row * cell, cell)))

  // Once the back has reached the edge of the frame, only stripes are left of what is past it.
  if (tail >= edge) {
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

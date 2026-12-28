import { Easing } from 'remotion'
import { H, TLDRAW, W, ramp } from './layout'
import { SEMICOLON, TILE } from './logoPaths'
import { DURATION, T } from './timeline'

const SCALE = TLDRAW.w / 933.33
const TILE_CENTER = { x: 114.386, y: 120.56 }
/** Has to match the first "Logo scale" keyframe in Opening.tsx, or the loop will jump. */
const OPENING_SCALE = 60
/** Height of the black gap between the dot and the comma. Has to match the transform origin of "Logo scale". */
const GAP_Y = 530.7

/** The semicolon tile alone in the centre. It grows until the clip ends, where Opening scales it back down. */
export function TldrawEnding({ t }: { t: number }) {
  // Still growing at the last frame, so the loop never comes to a stop.
  // Multiplies by a steady amount, because adding one makes a large zoom look like it slows down.
  const zoom = OPENING_SCALE ** ramp(t, T.growStart, DURATION, Easing.in(Easing.ease))
  return (
    <svg width={W} height={H} style={{ position: 'absolute', zIndex: 30 }}>
      <g transform={`translate(${W / 2} ${GAP_Y}) scale(${zoom}) translate(0 ${TLDRAW.y + TILE_CENTER.y * SCALE - GAP_Y})`}>
        <g transform={`scale(${SCALE}) translate(${-TILE_CENTER.x} ${-TILE_CENTER.y})`}>
          <path d={TILE} />
          <path d={SEMICOLON} fill="#fff" />
        </g>
      </g>
    </svg>
  )
}

import { useId } from 'react'
import { Easing, interpolate } from 'remotion'
import { TLDRAW, mix } from './layout'
import { SEMICOLON, TILE, WORDMARK } from './logoPaths'
import { T } from './timeline'

const SCALE = TLDRAW.w / 933.33
const TILE_CENTER = { x: 114.386, y: 120.56 }
const WORD_RIGHT = 932
/** Has to match the first "Logo scale" keyframe in Opening.tsx, or the loop will jump. */
const OPENING_SCALE = 1.6

const ramp = (t: number, from: number, length: number, easing: (n: number) => number) =>
  interpolate(t, [from, from + length], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing })

/** The logo holds, then the wordmark tucks behind the tile, which returns to the centre where Opening starts. */
export function TldrawEnding({ t }: { t: number }) {
  // Motion blur draws this several times at once, and each copy needs its own clip path.
  const clip = useId()
  const tucked = ramp(t, T.tuckStart, T.tuckLength, Easing.inOut(Easing.cubic))
  const wordTucked = ramp(t, T.tuckStart, T.tuckLength * 0.7, Easing.in(Easing.cubic))
  const x = mix(TLDRAW.x + TILE_CENTER.x * SCALE, 960, tucked)
  const y = TLDRAW.y + TILE_CENTER.y * SCALE
  const wordX = mix(TLDRAW.x, x - WORD_RIGHT * SCALE, wordTucked)
  // Grows the whole time it is on screen, up to the size Opening starts at.
  const zoom = mix(0.9, OPENING_SCALE, ramp(t, T.closeStart, T.tuckStart + T.tuckLength - T.closeStart, Easing.bezier(0.87, 0, 0.13, 1)))
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', zIndex: 10 }}>
      <defs>
        <clipPath id={clip}>
          <rect x={x} y={0} width={1920} height={1080} />
        </clipPath>
      </defs>
      <g transform={`translate(960 540) scale(${zoom}) translate(-960 -540)`}>
        <g clipPath={`url(#${clip})`}>
          <path d={WORDMARK} transform={`translate(${wordX} ${TLDRAW.y}) scale(${SCALE})`} />
        </g>
        <g transform={`translate(${x} ${y}) scale(${SCALE}) translate(${-TILE_CENTER.x} ${-TILE_CENTER.y})`}>
          <path d={TILE} />
          <path d={SEMICOLON} fill="#fff" />
        </g>
      </g>
    </svg>
  )
}

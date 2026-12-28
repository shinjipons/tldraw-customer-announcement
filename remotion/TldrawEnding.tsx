import { H, TLDRAW, W } from './layout'
import { SEMICOLON, TILE } from './logoPaths'

const SCALE = TLDRAW.w / 933.33
const TILE_CENTER = { x: 114.386, y: 120.56 }

/** The semicolon tile alone in the centre, exactly where Opening starts, so the clip loops. */
export function TldrawEnding() {
  return (
    <svg width={W} height={H} style={{ position: 'absolute', zIndex: 10 }}>
      <g transform={`translate(${W / 2} ${TLDRAW.y + TILE_CENTER.y * SCALE}) scale(${SCALE}) translate(${-TILE_CENTER.x} ${-TILE_CENTER.y})`}>
        <path d={TILE} />
        <path d={SEMICOLON} fill="#fff" />
      </g>
    </svg>
  )
}

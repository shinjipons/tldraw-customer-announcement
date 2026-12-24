import { Img, staticFile } from 'remotion'
import { H, LOCKUP, W, type Rect } from './layout'
import { SEMICOLON, TILE, WORDMARK } from './logoPaths'

const box = (r: Rect) => ({ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h }) as const

/** Both logos stacked: tldraw on top, a clean X, and the customer below. */
export function Lockup() {
  const { tldraw, cross, customer } = LOCKUP
  return (
    <>
      <svg width={W} height={H} style={{ position: 'absolute', zIndex: 10 }}>
        <g transform={`translate(${tldraw.x} ${tldraw.y}) scale(${tldraw.w / 933.33})`}>
          <path d={WORDMARK} />
          <path d={TILE} />
          <path d={SEMICOLON} fill="#fff" />
        </g>
        <path
          d={`M${cross.x} ${cross.y}l${cross.w} ${cross.h}M${cross.x + cross.w} ${cross.y}l${-cross.w} ${cross.h}`}
          stroke="#000"
          strokeWidth={3}
        />
      </svg>
      <Img src={staticFile('the-onion.png')} style={{ ...box(customer), zIndex: 10 }} />
    </>
  )
}

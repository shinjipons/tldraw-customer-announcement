import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion'
import { z } from 'zod'
import { CUSTOMER, H, W, cursorAt, drawn, layoutFrames, type Rect } from './layout'
import { InkPath } from './InkPath'
import { Opening } from './Opening'
import { PLACEHOLDER_COUNT, Placeholder } from './Placeholder'
import { TldrawEnding } from './TldrawEnding'
import { T } from './timeline'

export const revealSchema = z.object({
  customerName: z.string(),
  imageMs: z.number().min(100).max(600).step(10),
  orbit: z.object({
    centerX: z.number().min(0).max(1).step(0.005),
    centerY: z.number().min(0).max(1).step(0.005),
    radiusX: z.number().min(0.1).max(0.6).step(0.005),
    radiusY: z.number().min(0.1).max(0.6).step(0.005),
    degreesPerSecond: z.number().min(60).max(300).step(5),
  }),
  showOrbitPath: z.boolean(),
})

const INK = '#1d1d1d'
const BLUE = '#3182ed'
const FONT = 'Inter, "Segoe UI", system-ui, sans-serif'

const box = (r: Rect) => ({ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h }) as const

/** Images stop changing while the customer logo holds, so nothing competes with it. */
function imageClock(t: number) {
  const holdStart = T.dropStart + 8 * T.dropStagger + T.dropLength
  if (t < holdStart) return t
  return holdStart + Math.max(0, t - T.riseStart)
}

export function Reveal({ customerName, imageMs, orbit, showOrbitPath }: z.infer<typeof revealSchema>) {
  const { fps } = useVideoConfig()
  // Half a millisecond absorbs rounding, so beats land on the same frame at any frame rate.
  const t = useCurrentFrame() / fps + 0.0005

  const showCustomer = t >= T.showCustomer && t < T.swapBack
  const cursors = [
    { name: 'tldraw', color: BLUE },
    { name: customerName, color: '#1b6b47' },
    { name: customerName, color: '#9747ff' },
  ]

  return (
    <AbsoluteFill style={{ backgroundColor: '#fff', overflow: 'hidden', fontFamily: FONT }}>
      {showOrbitPath && (
        <svg width={W} height={H} style={{ position: 'absolute' }}>
          <ellipse
            cx={W * orbit.centerX} cy={H * orbit.centerY} rx={W * orbit.radiusX} ry={H * orbit.radiusY}
            fill="none" stroke="#ff7556" strokeWidth={3} strokeDasharray="14 12"
          />
        </svg>
      )}

      <InkPath t={t} orbit={orbit} />
      <Opening />
      {t >= T.swapBack && <TldrawEnding t={t} />}
      {showCustomer && <Img src={staticFile('the-onion.png')} style={{ ...box(CUSTOMER), zIndex: 10 }} />}

      {layoutFrames(t, orbit).map(({ k, rect, z }) => {
        const progress = drawn(k, t)
        if (progress <= 0 || rect.h < 0.5) return null
        const filled = t >= T.fillStart + k * T.fillStagger
        const image = (k * 4 + Math.floor((imageClock(t) * 1000 + (k * imageMs) / 9) / imageMs)) % PLACEHOLDER_COUNT
        const size = { ...rect, w: rect.w * progress, h: rect.h * progress }
        return (
          <div key={k} style={{ ...box(size), zIndex: Math.round(z * 10) }}>
            {!filled && progress === 1 && (
              <div style={{ position: 'absolute', top: -28, left: 0, fontSize: 19, color: INK }}>Frame</div>
            )}
            <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#fff' }}>
              {filled && <Placeholder index={image} />}
            </div>
            <div style={{ position: 'absolute', inset: 0, boxShadow: `inset 0 0 0 ${progress < 1 ? 3 : 2}px ${progress < 1 ? BLUE : INK}` }} />
          </div>
        )
      })}

      {cursors.map((c, i) => {
        const p = cursorAt(i, t, orbit)
        return (
          <div key={i} style={{ position: 'absolute', left: p.x, top: p.y, zIndex: 1000 }}>
            {p.drawing ? (
              <svg width="42" height="42" style={{ position: 'absolute', left: -21, top: -21 }}>
                <path d="M21 0V42M0 21H42" stroke={c.color} strokeWidth="4" />
              </svg>
            ) : (
              <svg width="42" height="52" viewBox="0 0 28 35" style={{ position: 'absolute', left: -2, top: -2 }}>
                <path d="M2 2V29L9.5 22L15 34L20 31.5L14.5 20.5L25 20Z" fill={c.color} stroke="#fff" strokeWidth="2" />
              </svg>
            )}
            <div
              style={{
                position: 'absolute', left: 30, top: 36, padding: '7px 14px', borderRadius: 11,
                background: c.color, color: '#fff', fontSize: 28, fontWeight: 700, whiteSpace: 'nowrap',
              }}
            >
              {c.name}
            </div>
          </div>
        )
      })}
    </AbsoluteFill>
  )
}

import { getStroke } from 'perfect-freehand'
import { Easing } from 'remotion'
import { H, W, inkPoints, mix, ramp, type Orbit } from './layout'
import { T } from './timeline'

export interface Ink {
  /** Line width in pixels at the top of the ring, where it is farthest away. */
  minWidth: number
  /** Line width in pixels at the bottom of the ring, where it is nearest. */
  maxWidth: number
  /** How the width grows from top to bottom, as in CSS cubic-bezier(x1, y1, x2, y2). */
  curve: { x1: number; y1: number; x2: number; y2: number }
}

export interface Echo {
  enabled: boolean
  /** How many copies follow the ellipse. */
  count: number
  /** Seconds each copy runs behind the one before it. */
  delay: number
  /** Size of each copy relative to the one before it, when the ellipse starts being drawn and when it is gone. */
  scaleStart: number
  scaleEnd: number
  /** Opacity of each copy, relative to the one before it. */
  fade: number
  /** The point the copies shrink towards, from 0 to 1 across the frame. */
  originX: number
  originY: number
}

/** Joins the outline points with smooth curves. */
function outlineToPath(points: number[][]) {
  if (points.length < 3) return ''
  const middle = (a: number[], b: number[]) => `${((a[0] + b[0]) / 2).toFixed(2)} ${((a[1] + b[1]) / 2).toFixed(2)}`
  const curves = points.map((p, i) => `${p[0].toFixed(2)} ${p[1].toFixed(2)} ${middle(p, points[(i + 1) % points.length])}`)
  return `M${middle(points[points.length - 1], points[0])} Q${curves.join(' ')}Z`
}

function inkOutline(t: number, orbit: Orbit, ink: Ink) {
  const points = inkPoints(t, orbit)
  if (points.length === 0) return ''
  const ease = Easing.bezier(ink.curve.x1, ink.curve.y1, ink.curve.x2, ink.curve.y2)
  const widest = Math.max(ink.minWidth, ink.maxWidth)
  // With thinning at 1, the line's radius is exactly size × pressure.
  const pressed = points.map(({ x, y, near }) => ({ x, y, pressure: mix(ink.minWidth, ink.maxWidth, ease(near)) / widest }))
  const outline = getStroke(pressed, {
    size: widest / 2,
    thinning: 1,
    smoothing: 0.62,
    streamline: 0.3,
    simulatePressure: false,
    last: true,
  })
  return outlineToPath(outline)
}

/** The ellipse the frames travel along, inked with the same freehand library tldraw's author wrote for its pen. */
export function InkPath({ t, orbit, ink }: { t: number; orbit: Orbit; ink: Ink }) {
  const d = inkOutline(t, orbit, ink)
  if (!d) return null
  return (
    <svg width={W} height={H} style={{ position: 'absolute', zIndex: 5 }}>
      <path d={d} fill="#1d1d1d" />
    </svg>
  )
}

/**
 * Fainter copies of the ellipse that are drawn and erased a little later than the original.
 * Their size changes around the origin for as long as they are visible, each one further than the last.
 */
export function InkEchoes({ t, orbit, ink, echo }: { t: number; orbit: Orbit; ink: Ink; echo: Echo }) {
  const x = echo.originX * W
  const y = echo.originY * H
  return (
    <svg width={W} height={H} style={{ position: 'absolute' }}>
      {/* The faintest copy is at the back. */}
      {Array.from({ length: echo.count }, (_, i) => echo.count - i).map((n) => {
        const then = t - n * echo.delay
        const d = inkOutline(then, orbit, ink)
        if (!d) return null
        const progress = ramp(then, T.pathStart, T.eraseStart + T.eraseLength, Easing.inOut(Easing.sin))
        const scale = mix(echo.scaleStart, echo.scaleEnd, progress) ** n
        return (
          <path
            key={n} d={d} fill="#1d1d1d" opacity={echo.fade ** n}
            transform={`translate(${x} ${y}) scale(${scale}) translate(${-x} ${-y})`}
          />
        )
      })}
    </svg>
  )
}

import { getStroke } from 'perfect-freehand'
import { Easing } from 'remotion'
import { inkPoints, mix, type Orbit } from './layout'

export interface Ink {
  /** Line width in pixels at the top of the ring, where it is farthest away. */
  minWidth: number
  /** Line width in pixels at the bottom of the ring, where it is nearest. */
  maxWidth: number
  /** How the width grows from top to bottom, as in CSS cubic-bezier(x1, y1, x2, y2). */
  curve: { x1: number; y1: number; x2: number; y2: number }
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
    <svg width={orbit.shot.w} height={orbit.shot.h} style={{ position: 'absolute', zIndex: 5 }}>
      <path d={d} fill="#1d1d1d" />
    </svg>
  )
}

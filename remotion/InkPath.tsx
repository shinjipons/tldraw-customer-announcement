import { getStroke } from 'perfect-freehand'
import { H, W, inkPoints, type Orbit, type Stage } from './layout'

/** Joins the outline points with smooth curves. */
function outlineToPath(points: number[][]) {
  if (points.length < 3) return ''
  const middle = (a: number[], b: number[]) => `${((a[0] + b[0]) / 2).toFixed(2)} ${((a[1] + b[1]) / 2).toFixed(2)}`
  const curves = points.map((p, i) => `${p[0].toFixed(2)} ${p[1].toFixed(2)} ${middle(p, points[(i + 1) % points.length])}`)
  return `M${middle(points[points.length - 1], points[0])} Q${curves.join(' ')}Z`
}

/** The ellipse the frames travel along, inked with the same freehand library tldraw's author wrote for its pen. */
export function InkPath({ t, orbit, stage }: { t: number; orbit: Orbit; stage: Stage }) {
  const points = inkPoints(t, orbit, stage)
  if (points.length === 0) return null
  const outline = getStroke(points, {
    size: 11,
    thinning: 0.55,
    smoothing: 0.62,
    streamline: 0.3,
    simulatePressure: false,
    last: true,
  })
  return (
    <svg width={W} height={H} style={{ position: 'absolute', zIndex: 5 }}>
      <path d={outlineToPath(outline)} fill="#1d1d1d" />
    </svg>
  )
}

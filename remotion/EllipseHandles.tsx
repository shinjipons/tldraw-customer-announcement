import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useCurrentFrame, useVideoConfig } from 'remotion'
import { H, W, onRing, ringStrength, type Orbit } from './layout'

/** The settings of the ellipse that can be dragged. */
export type EllipseValues = Pick<Orbit, 'centerX' | 'centerY' | 'radiusX' | 'radiusY' | 'degreesPerSecond' | 'depth'>

/** The same limits as the schema in Reveal.tsx: lowest, highest and step. */
const LIMITS: Record<keyof EllipseValues, [number, number, number]> = {
  centerX: [0, 1, 0.005],
  centerY: [0, 1, 0.005],
  radiusX: [0.1, 0.6, 0.005],
  radiusY: [0.1, 0.6, 0.005],
  degreesPerSecond: [60, 300, 5],
  depth: [0, 1, 0.05],
}

function tidy(key: keyof EllipseValues, value: number) {
  const [min, max, step] = LIMITS[key]
  return Number((Math.round(Math.min(max, Math.max(min, value)) / step) * step).toFixed(3))
}

interface Point {
  x: number
  y: number
}

interface Handle {
  name: string
  at: Point
  cursor: string
  /** Which settings follow from dragging the handle to a point. */
  valuesAt: (p: Point) => Partial<EllipseValues>
  shape: ReactNode
}

const COLOR = '#ff7556'
const TRACK = 220
/** The speed handle sits as far along the ring as an image travels in this many seconds. */
const SPEED_SECONDS = 0.5

/**
 * Handles for the ellipse, drawn over the preview. `onDrag` gets the new values while a handle moves,
 * and `onDrop` gets the last ones once it is let go.
 */
export function EllipseHandles({ orbit, onDrag, onDrop }: { orbit: Orbit; onDrag: (values: Partial<EllipseValues>) => void; onDrop: (values: Partial<EllipseValues>) => void }) {
  const t = useCurrentFrame() / useVideoConfig().fps
  const [active, setActive] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const group = useRef<SVGGElement>(null)

  // The ring is drawn in perspective, which makes its outline larger than its radii.
  const strength = ringStrength(t, orbit)
  const grownX = W / Math.sqrt(1 - strength ** 2)
  const grownY = H / (1 - strength ** 2)
  const centre = { x: W * orbit.centerX, y: H * orbit.centerY }
  const half = { x: orbit.radiusX * grownX, y: orbit.radiusY * grownY }

  // Kept on screen, next to the ring.
  const track = { x: Math.min(W - 70, centre.x + half.x + 70), y: Math.min(H - TRACK / 2 - 60, Math.max(TRACK / 2 + 60, centre.y)) }
  const inner: Orbit = { ...orbit, radiusX: orbit.radiusX * 0.82, radiusY: orbit.radiusY * 0.82 }
  const arc = Array.from({ length: 41 }, (_, i) => onRing((orbit.degreesPerSecond * SPEED_SECONDS * i) / 40, t, inner))

  const square = <rect x={-10} y={-10} width={20} height={20} fill="#fff" />
  const round = <circle r={11} fill="#fff" />
  const across = (p: Point) => ({ radiusX: Math.abs(p.x - centre.x) / grownX })
  const down = (p: Point) => ({ radiusY: Math.abs(p.y - centre.y) / grownY })

  const handles: Handle[] = [
    ...[-1, 1].map((side) => ({ name: `width ${side}`, at: { x: centre.x + side * half.x, y: centre.y }, cursor: 'ew-resize', valuesAt: across, shape: square })),
    ...[-1, 1].map((side) => ({ name: `height ${side}`, at: { x: centre.x, y: centre.y + side * half.y }, cursor: 'ns-resize', valuesAt: down, shape: square })),
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => ({
      name: `corner ${sx} ${sy}`,
      at: { x: centre.x + sx * half.x, y: centre.y + sy * half.y },
      cursor: sx === sy ? 'nwse-resize' : 'nesw-resize',
      valuesAt: (p: Point) => ({ ...across(p), ...down(p) }),
      shape: square,
    })),
    {
      name: 'centre',
      at: centre,
      cursor: 'move',
      valuesAt: (p) => ({ centerX: p.x / W, centerY: p.y / H }),
      shape: (
        <>
          <circle r={15} fill="#fff" />
          <path d="M-8 0H8M0 -8V8" />
        </>
      ),
    },
    {
      name: 'speed',
      at: arc[40],
      cursor: 'grab',
      valuesAt: (p) => {
        // Reads the angle off the ring itself, because perspective spreads its degrees unevenly.
        const away = (degrees: number) => {
          const q = onRing(degrees, t, inner)
          return Math.hypot(q.x - p.x, q.y - p.y)
        }
        const nearest = Array.from({ length: 121 }, (_, i) => 30 + i).reduce((best, degrees) => (away(degrees) < away(best) ? degrees : best), 30)
        return { degreesPerSecond: nearest / SPEED_SECONDS }
      },
      shape: round,
    },
    {
      name: 'depth',
      at: { x: track.x, y: track.y + TRACK * (0.5 - orbit.depth) },
      cursor: 'ns-resize',
      valuesAt: (p) => ({ depth: 0.5 - (p.y - track.y) / TRACK }),
      shape: round,
    },
  ]

  const latest = useRef({ handles, onDrag, onDrop })
  useEffect(() => {
    latest.current = { handles, onDrag, onDrop }
  })

  // Studio lays its own selection boxes over the preview, and they would take the pointer and move a layer instead.
  // Listening on the window, before anything else, lets the handles go first.
  useEffect(() => {
    let drag: { name: string; offset: Point; values: Partial<EllipseValues> } | null = null
    let swallowClick = false

    const toShot = (e: PointerEvent): Point => {
      const matrix = group.current?.getScreenCTM()
      return matrix ? new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()) : { x: 0, y: 0 }
    }
    /** The handle below the pointer, unless a panel or a menu covers it. Studio's selection boxes are SVG, so they don't count. */
    const handleBelow = (e: PointerEvent) => {
      for (const element of document.elementsFromPoint(e.clientX, e.clientY)) {
        const name = element.closest<SVGGElement>('[data-handle]')?.dataset.handle
        if (name) return latest.current.handles.find((handle) => handle.name === name)
        if (!(element instanceof SVGElement)) return undefined
      }
      return undefined
    }
    const stop = (e: Event) => {
      e.stopImmediatePropagation()
      e.preventDefault()
    }

    const down = (e: PointerEvent) => {
      swallowClick = false
      const handle = e.button === 0 ? handleBelow(e) : undefined
      if (!handle) return
      stop(e)
      const p = toShot(e)
      drag = { name: handle.name, offset: { x: handle.at.x - p.x, y: handle.at.y - p.y }, values: {} }
      setActive(handle.name)
    }
    const move = (e: PointerEvent) => {
      if (!drag) return setHovered(handleBelow(e)?.name ?? null)
      stop(e)
      const { name, offset } = drag
      const handle = latest.current.handles.find((h) => h.name === name)
      if (!handle) return
      const p = toShot(e)
      const values = handle.valuesAt({ x: p.x + offset.x, y: p.y + offset.y })
      drag.values = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, tidy(key as keyof EllipseValues, value)]))
      latest.current.onDrag(drag.values)
    }
    const up = (e: PointerEvent) => {
      if (!drag) return
      stop(e)
      swallowClick = true
      latest.current.onDrop(drag.values)
      drag = null
      setActive(null)
    }
    const press = (e: MouseEvent) => {
      if (drag) stop(e)
    }
    const click = (e: MouseEvent) => {
      if (swallowClick) stop(e)
      swallowClick = false
    }

    const capture = { capture: true }
    window.addEventListener('pointerdown', down, capture)
    window.addEventListener('pointermove', move, capture)
    window.addEventListener('pointerup', up, capture)
    window.addEventListener('pointercancel', up, capture)
    window.addEventListener('mousedown', press, capture)
    window.addEventListener('click', click, capture)
    return () => {
      window.removeEventListener('pointerdown', down, capture)
      window.removeEventListener('pointermove', move, capture)
      window.removeEventListener('pointerup', up, capture)
      window.removeEventListener('pointercancel', up, capture)
      window.removeEventListener('mousedown', press, capture)
      window.removeEventListener('click', click, capture)
    }
  }, [])

  const cursor = handles.find(({ name }) => name === (active ?? hovered))?.cursor

  return (
    <g ref={group} stroke={COLOR} strokeWidth={3} fontFamily="Inter, 'Segoe UI', system-ui, sans-serif">
      {/* Studio's selection boxes set a cursor of their own. */}
      {cursor && <style>{`* { cursor: ${cursor} !important; }`}</style>}
      <polygon points={Array.from({ length: 120 }, (_, i) => onRing(i * 3, t, orbit)).map((p) => `${p.x},${p.y}`).join(' ')} />
      <rect x={centre.x - half.x} y={centre.y - half.y} width={half.x * 2} height={half.y * 2} strokeWidth={1.5} strokeDasharray="6 6" />
      <path d={`M${arc.map((p) => `${p.x} ${p.y}`).join('L')}`} strokeWidth={6} opacity={0.55} />
      <path d={`M${track.x} ${track.y - TRACK / 2}v${TRACK}`} strokeWidth={6} opacity={0.55} strokeLinecap="round" />

      {handles.map(({ name, at, shape }) => (
        <g key={name} data-handle={name} transform={`translate(${at.x} ${at.y})`} style={{ pointerEvents: 'all' }}>
          {/* A larger area to grab than what is drawn. */}
          <circle r={26} fill="transparent" stroke="none" />
          {shape}
        </g>
      ))}

      <g fill={COLOR} stroke="#fff" strokeWidth={6} paintOrder="stroke" fontSize={24} fontWeight={600} textAnchor="middle" style={{ pointerEvents: 'none' }}>
        <text x={arc[40].x} y={arc[40].y + 46}>{orbit.degreesPerSecond}°/s</text>
        <text x={track.x} y={track.y + TRACK / 2 + 42}>depth {orbit.depth}</text>
        {active === 'centre' && <text x={centre.x} y={centre.y + 52}>{orbit.centerX}, {orbit.centerY}</text>}
        {active && /width|height|corner/.test(active) && (
          <text x={centre.x} y={centre.y - half.y - 26}>{orbit.radiusX} × {orbit.radiusY}</text>
        )}
      </g>
    </g>
  )
}

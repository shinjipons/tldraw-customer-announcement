import type { ReactNode } from 'react'
import { AbsoluteFill, getRemotionEnvironment, useCurrentFrame, useCurrentScale, useVideoConfig } from 'remotion'
import { EllipseHandles, type EllipseValues } from './EllipseHandles'
import { onRing, type Orbit } from './layout'
import type { Shot } from './shots'

export interface GuideSettings {
  enabled: boolean
  centre: boolean
  thirds: boolean
  margins: boolean
  crops: boolean
  ring: boolean
}

const PINK = '#ff2d87'
const BLUE = '#0a84ff'
const VIOLET = '#8b5cf6'
const ORANGE = '#ff7556'

/** Lines to compose the shot with. They only ever show in the preview, in Studio or in the app, and never in a render, whatever the settings. */
export function Guides({ settings, ellipseHandles, orbit, onDrag, onDrop }: {
  settings: GuideSettings
  /** Handles to drag the ellipse with. They show with or without the lines. */
  ellipseHandles: boolean
  orbit: Orbit
  onDrag: (values: Partial<EllipseValues>) => void
  onDrop: (values: Partial<EllipseValues>) => void
}) {
  const { w: W, h: H } = orbit.shot
  const { isStudio, isPlayer, isRendering } = getRemotionEnvironment()
  if ((!isStudio && !isPlayer) || isRendering || (!settings.enabled && !ellipseHandles)) return null

  return (
    <AbsoluteFill style={{ zIndex: 2000, pointerEvents: 'none' }}>
      <svg width={W} height={H} fill="none" style={{ position: 'absolute' }}>
        {settings.enabled && <Lines settings={settings} orbit={orbit} />}
        {ellipseHandles && <EllipseHandles orbit={orbit} onDrag={onDrag} onDrop={onDrop} />}
      </svg>
    </AbsoluteFill>
  )
}

/** Every line is two pixels wide on screen, however large or small the preview is. */
function Lines({ settings, orbit }: { settings: GuideSettings; orbit: Orbit }) {
  const t = useCurrentFrame() / useVideoConfig().fps
  const { shot } = orbit
  const { w: W, h: H } = shot
  /** One pixel on screen, in pixels of the video. */
  const pixel = 1 / useCurrentScale()
  return (
    // Straight lines land on whole pixels, instead of being smeared over the ones next to them.
    <g strokeWidth={2 * pixel} shapeRendering="crispEdges">
      {settings.thirds && (
        <path d={`M${W / 3} 0V${H}M${(2 * W) / 3} 0V${H}M0 ${H / 3}H${W}M0 ${(2 * H) / 3}H${W}`} stroke={BLUE} opacity={0.5} />
      )}
      {/* The usual broadcast margins: keep movement within 5% of the edges, and text within 10%. */}
      {settings.margins && (
        <g stroke={BLUE}>
          <Frame shot={shot} pixel={pixel} w={W * 0.9} h={H * 0.9} label="Action safe" color={BLUE} />
          <Frame shot={shot} pixel={pixel} w={W * 0.8} h={H * 0.8} label="Title safe" color={BLUE} dashed />
        </g>
      )}
      {settings.crops && (
        <g stroke={VIOLET}>
          <Frame shot={shot} pixel={pixel} w={(H * 4) / 3} h={H} label="4:3" color={VIOLET} dashed />
          <Frame shot={shot} pixel={pixel} w={H} h={H} label="1:1" color={VIOLET} dashed />
        </g>
      )}
      {settings.ring && (
        <g stroke={ORANGE}>
          <polygon points={Array.from({ length: 120 }, (_, i) => onRing(i * 3, t, orbit)).map((p) => `${p.x},${p.y}`).join(' ')} strokeDasharray={`${5 * pixel} ${4 * pixel}`} shapeRendering="auto" />
        </g>
      )}
      {settings.centre && <path d={`M${W / 2} 0V${H}M0 ${H / 2}H${W}`} stroke={PINK} />}
    </g>
  )
}

/** A rectangle centred in the shot, named in its top left corner. */
function Frame({ shot, pixel, w, h, label, color, dashed }: { shot: Shot; pixel: number; w: number; h: number; label: ReactNode; color: string; dashed?: boolean }) {
  const [x, y] = [(shot.w - w) / 2, (shot.h - h) / 2]
  return (
    <>
      <rect x={x} y={y} width={w} height={h} strokeDasharray={dashed ? `${5 * pixel} ${4 * pixel}` : undefined} />
      <text x={x + 10} y={y + 26} fill={color} stroke="none" fontSize={20} fontFamily="Inter, 'Segoe UI', system-ui, sans-serif">
        {label}
      </text>
    </>
  )
}

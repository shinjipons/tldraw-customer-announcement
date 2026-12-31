import type { ReactNode } from 'react'
import { AbsoluteFill, useCurrentFrame, useCurrentScale, useRemotionEnvironment, useVideoConfig } from 'remotion'
import { EllipseHandles, type EllipseValues } from './EllipseHandles'
import { InstagramZones } from './InstagramZones'
import { onRing, type Orbit } from './layout'
import type { Shot } from './shots'

export interface GuideSettings {
  enabled: boolean
  centre: boolean
  thirds: boolean
  margins: boolean
  crops: boolean
  ring: boolean
  instagram: boolean
}

const PINK = '#ff2d87'
const BLUE = '#0a84ff'
const VIOLET = '#8b5cf6'
const ORANGE = '#ff7556'

/** Lines to compose the shot with. They only ever show in the preview, in Studio or in the app, and never in a render, whatever the settings. */
export function Guides({ preview, settings, ellipseHandles, orbit, onDrag, onDrop }: {
  /** Whether this is a preview in the app. Remotion can tell too, but it forgets after the first export. */
  preview?: boolean
  settings: GuideSettings
  /** Handles to drag the ellipse with. They show with or without the lines. */
  ellipseHandles: boolean
  orbit: Orbit
  onDrag: (values: Partial<EllipseValues>) => void
  onDrop: (values: Partial<EllipseValues>) => void
}) {
  const { w: W, h: H } = orbit.shot
  const { isStudio, isRendering } = useRemotionEnvironment()
  if ((!isStudio && !preview) || isRendering || (!settings.enabled && !ellipseHandles)) return null

  return (
    <AbsoluteFill style={{ zIndex: 2000, pointerEvents: 'none' }}>
      {settings.enabled && settings.instagram && W * 16 === H * 9 && <InstagramZones />}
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
          {/* In opposite corners, and the outer one last, so that both names stay clear in a small preview. */}
          <Frame shot={shot} pixel={pixel} w={W * 0.8} h={H * 0.8} label="Title safe" color={BLUE} dashed right />
          <Frame shot={shot} pixel={pixel} w={W * 0.9} h={H * 0.9} label="Action safe" color={BLUE} />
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

/** A rectangle centred in the shot, named in one of its top corners. The name is equally large on screen in every preview. */
function Frame({ shot, pixel, w, h, label, color, dashed, right }: { shot: Shot; pixel: number; w: number; h: number; label: ReactNode; color: string; dashed?: boolean; right?: boolean }) {
  const [x, y] = [(shot.w - w) / 2, (shot.h - h) / 2]
  return (
    <>
      <rect x={x} y={y} width={w} height={h} strokeDasharray={dashed ? `${5 * pixel} ${4 * pixel}` : undefined} />
      <text x={right ? x + w - 6 * pixel : x + 6 * pixel} y={y + 15 * pixel} textAnchor={right ? 'end' : 'start'} fill={color} stroke="#fff" strokeWidth={3 * pixel} paintOrder="stroke" fontSize={11 * pixel} fontWeight={500} fontFamily="Inter, 'Segoe UI', system-ui, sans-serif">
        {label}
      </text>
    </>
  )
}

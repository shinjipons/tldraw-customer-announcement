import type { ReactNode } from 'react'
import { AbsoluteFill, getRemotionEnvironment, useCurrentFrame, useVideoConfig } from 'remotion'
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
  const t = useCurrentFrame() / useVideoConfig().fps
  const { shot } = orbit
  const { w: W, h: H } = shot
  const { isStudio, isPlayer, isRendering } = getRemotionEnvironment()
  if ((!isStudio && !isPlayer) || isRendering || (!settings.enabled && !ellipseHandles)) return null

  return (
    <AbsoluteFill style={{ zIndex: 2000, pointerEvents: 'none' }}>
      <svg width={W} height={H} fill="none" strokeWidth={2} style={{ position: 'absolute' }}>
        {settings.enabled && (
          <>
            {settings.thirds && (
              <path d={`M${W / 3} 0V${H}M${(2 * W) / 3} 0V${H}M0 ${H / 3}H${W}M0 ${(2 * H) / 3}H${W}`} stroke={BLUE} opacity={0.5} />
            )}
            {/* The usual broadcast margins: keep movement within 5% of the edges, and text within 10%. */}
            {settings.margins && (
              <g stroke={BLUE}>
                <Frame shot={shot} w={W * 0.9} h={H * 0.9} label="Action safe" color={BLUE} />
                <Frame shot={shot} w={W * 0.8} h={H * 0.8} label="Title safe" color={BLUE} dashed />
              </g>
            )}
            {settings.crops && (
              <g stroke={VIOLET}>
                <Frame shot={shot} w={(H * 4) / 3} h={H} label="4:3" color={VIOLET} dashed />
                <Frame shot={shot} w={H} h={H} label="1:1" color={VIOLET} dashed />
              </g>
            )}
            {settings.ring && (
              <g stroke={ORANGE} strokeWidth={3}>
                <polygon points={Array.from({ length: 120 }, (_, i) => onRing(i * 3, t, orbit)).map((p) => `${p.x},${p.y}`).join(' ')} strokeDasharray="14 12" />
              </g>
            )}
            {settings.centre && <path d={`M${W / 2} 0V${H}M0 ${H / 2}H${W}`} stroke={PINK} />}
          </>
        )}
        {ellipseHandles && <EllipseHandles orbit={orbit} onDrag={onDrag} onDrop={onDrop} />}
      </svg>
    </AbsoluteFill>
  )
}

/** A rectangle centred in the shot, named in its top left corner. */
function Frame({ shot, w, h, label, color, dashed }: { shot: Shot; w: number; h: number; label: ReactNode; color: string; dashed?: boolean }) {
  const [x, y] = [(shot.w - w) / 2, (shot.h - h) / 2]
  return (
    <>
      <rect x={x} y={y} width={w} height={h} strokeDasharray={dashed ? '10 8' : undefined} />
      <text x={x + 10} y={y + 26} fill={color} stroke="none" fontSize={20} fontFamily="Inter, 'Segoe UI', system-ui, sans-serif">
        {label}
      </text>
    </>
  )
}

import type { ReactNode } from 'react'
import { AbsoluteFill, useVideoConfig } from 'remotion'
import { type Rect } from './layout'

export interface Box {
  k: number
  rect: Rect
  /** Quarter turns: 0 shows the image, and each turn after that the next logo. */
  turn: number
  image: ReactNode
  /** The image again, moved a little to each side. Lies just behind the front, so no white shows between two images. */
  edges: ReactNode
}

/** How far an image or a slice of a logo in the row reaches into its neighbours, in pixels. Without it, white lines show between them. */
export const OVERLAP = 2

/** Same white as the background. No face gets darker or brighter as it turns. */
const SIDE = '#fff'

const fill = { position: 'absolute', inset: 0 } as const

/**
 * The row of images as square 3D boxes. They roll towards the viewer around their horizontal axis, a quarter turn
 * at a time: from the image on the front to a slice of each of the `logos`. A logo covers the whole shot, background
 * included, so the slices join up with each other and with everything around them once every box has turned.
 */
export function LogoBoxes({ boxes, logos, cameraDistance, lift = 0 }: { boxes: Box[]; logos: ((box: number) => ReactNode)[]; cameraDistance: number; lift?: number }) {
  const { width, height } = useVideoConfig()
  return (
    // One perspective for the whole row, so all the boxes share a vanishing point and hide each other correctly. The camera is level with the row.
    <AbsoluteFill style={{ perspective: cameraDistance, perspectiveOrigin: `50% ${height / 2 - lift}px`, zIndex: 25 }}>
      <AbsoluteFill style={{ transformStyle: 'preserve-3d' }}>
        {boxes.map(({ k, rect, turn, image, edges }, i) => {
          const depth = rect.h / 2
          const face = { ...fill, overflow: 'hidden', backfaceVisibility: 'hidden' } as const
          const side = { ...face, right: undefined, width: rect.h, background: SIDE }
          const next = (edge: number) => boxes.find((other) => other.k !== k && (Math.abs(other.rect.x - edge) < 1 || Math.abs(other.rect.x + other.rect.w - edge) < 1))
          // Sides only show between boxes at different angles. Drawn anywhere else, they leave a faint line at the seam.
          const showsSide = (edge: number) => {
            const other = next(edge)
            return !!other && Math.abs(other.turn - turn) > 0.01
          }
          // Slices overlap wherever they meet. At different angles, that covers the side when it is only a sliver.
          const overlap = (edge: number) => (next(edge) ? OVERLAP : 0)
          const reach = { left: overlap(rect.x), right: overlap(rect.x + rect.w) }
          return (
            <div
              key={k}
              style={{
                position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h,
                transformStyle: 'preserve-3d',
                // Sinks by half its depth, so that a face at rest lies exactly in the plane of the shot.
                transform: `translateZ(${-depth}px) rotateX(${-90 * turn}deg)`,
              }}
            >
              {turn < 1 && (
                <div style={{ ...face, left: -OVERLAP, right: -OVERLAP, transform: `translateZ(${depth - 1}px)` }}>
                  <div style={{ ...fill, left: OVERLAP, right: OVERLAP }}>{edges}</div>
                </div>
              )}
              {[
                image,
                ...logos.map((logo) => (
                  <div style={{ position: 'absolute', left: reach.left - rect.x, top: -rect.y, width, height, isolation: 'isolate' }}>{logo(i)}</div>
                )),
              ].map((content, n) =>
                // Faces a quarter turn away or more cannot be seen.
                Math.abs(turn - n) < 1 ? (
                  <div key={n} style={{ ...face, ...(n > 0 && { left: -reach.left, right: -reach.right }), transform: `rotateX(${90 * n}deg) translateZ(${depth}px)` }}>
                    {content}
                  </div>
                ) : null,
              )}
              {showsSide(rect.x + rect.w) && <div style={{ ...side, left: rect.w / 2 - depth, transform: `rotateY(90deg) translateZ(${rect.w / 2}px)` }} />}
              {showsSide(rect.x) && <div style={{ ...side, left: rect.w / 2 - depth, transform: `rotateY(-90deg) translateZ(${rect.w / 2}px)` }} />}
            </div>
          )
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

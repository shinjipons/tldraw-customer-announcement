import type { ReactNode } from 'react'
import { AbsoluteFill } from 'remotion'
import { H, W, type Rect } from './layout'

export interface Box {
  k: number
  rect: Rect
  /** Quarter turns: 0 shows the image, and each turn after that the next logo. */
  turn: number
  image: ReactNode
}

/** How dark a face gets when it has turned fully away from the viewer. */
const SHADE = 0.45
const SIDE = '#c9ced3'

const fill = { position: 'absolute', inset: 0 } as const

/**
 * The row of images as square 3D boxes. They roll towards the viewer around their horizontal axis, a quarter turn
 * at a time: from the image on the front to a slice of each of the `logos`. A logo covers the whole shot, background
 * included, so the slices join up with each other and with everything around them once every box has turned.
 */
export function LogoBoxes({ boxes, logos, cameraDistance }: { boxes: Box[]; logos: ((box: number) => ReactNode)[]; cameraDistance: number }) {
  return (
    // One perspective for the whole row, so all the boxes share a vanishing point and hide each other correctly.
    <AbsoluteFill style={{ perspective: cameraDistance, zIndex: 25 }}>
      <AbsoluteFill style={{ transformStyle: 'preserve-3d' }}>
        {boxes.map(({ k, rect, turn, image }, i) => {
          const depth = rect.h / 2
          const face = { ...fill, overflow: 'hidden', backfaceVisibility: 'hidden' } as const
          const side = { ...face, right: undefined, width: rect.h, background: SIDE }
          // Sides only show between boxes at different angles. Drawn anywhere else, they leave a faint line at the seam.
          const showsSide = (edge: number) =>
            boxes.some((other) => other.k !== k && Math.abs(other.turn - turn) > 0.01 && (Math.abs(other.rect.x - edge) < 1 || Math.abs(other.rect.x + other.rect.w - edge) < 1))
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
              {[
                image,
                ...logos.map((logo) => (
                  <div style={{ position: 'absolute', left: -rect.x, top: -rect.y, width: W, height: H, isolation: 'isolate' }}>{logo(i)}</div>
                )),
              ].map((content, n) =>
                // Faces a quarter turn away or more cannot be seen.
                Math.abs(turn - n) < 1 ? (
                  <div key={n} style={{ ...face, transform: `rotateX(${90 * n}deg) translateZ(${depth}px)` }}>
                    {content}
                    <div style={{ ...fill, background: '#000', opacity: SHADE * (1 - Math.cos(((turn - n) * Math.PI) / 2)) }} />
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

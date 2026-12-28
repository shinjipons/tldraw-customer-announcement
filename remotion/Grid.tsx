import { useId } from 'react'
import { AbsoluteFill } from 'remotion'
import { H, W } from './layout'

/** The tldraw canvas in light mode. */
export const CANVAS = '#f9fbfc'
const DOT = '#6e6e6e'

/** Pixels between the finest dots at 100% zoom. */
const SIZE = 10

/**
 * Dots at four spacings, each four times finer than the last. A level is invisible below its `from` zoom and
 * solid above its `to` zoom, so finer dots fade in as you zoom in and the grid never gets too dense or too empty.
 */
const LEVELS = [
  { step: 64, from: -1, to: 0.15 },
  { step: 16, from: 0.05, to: 0.375 },
  { step: 4, from: 0.15, to: 1 },
  { step: 1, from: 0.7, to: 2.5 },
]

/** The dotted grid of the tldraw canvas, spreading out from the centre of the shot. */
export function Grid({ zoom }: { zoom: number }) {
  const id = useId()
  return (
    <AbsoluteFill style={{ backgroundColor: CANVAS }}>
      <svg width={W} height={H}>
        <defs>
          {LEVELS.map(({ step, from, to }) => {
            const gap = step * SIZE * zoom
            const opacity = Math.min(1, Math.max(0, (zoom - from) / (to - from)))
            return (
              <pattern key={step} id={`${id}-${step}`} x={W / 2 - gap / 2} y={H / 2 - gap / 2} width={gap} height={gap} patternUnits="userSpaceOnUse">
                <circle cx={gap / 2} cy={gap / 2} r={1} fill={DOT} opacity={opacity} />
              </pattern>
            )
          })}
        </defs>
        {LEVELS.map(({ step }) => (
          <rect key={step} width={W} height={H} fill={`url(#${id}-${step})`} />
        ))}
      </svg>
    </AbsoluteFill>
  )
}

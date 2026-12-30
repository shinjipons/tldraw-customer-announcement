import { useId, useMemo } from 'react'
import { AbsoluteFill, Easing, useVideoConfig } from 'remotion'
import { ramp, type Size } from './layout'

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

/** One wave that runs from the centre of the shot to this far beyond its corners. Sizes in pixels, and length in seconds. `grow` is how much wider a dot gets on the crest. */
const RIPPLE = { length: 1.3, push: 11, grow: 1.5, width: 130, beyond: 260 }

/**
 * The red, green and blue of every dot, each pushed a little further by the wave than the last. Each colour only
 * darkens its own channel, so where the three lie on top of each other they are exactly the normal grey dot.
 */
const CHANNELS = [
  { color: '#6effff', push: 0.75 },
  { color: '#ff6eff', push: 1 },
  { color: '#ffff6e', push: 1.25 },
]

/** How strongly the wave pushes a dot away from the centre, at this distance from it: 1 at most, and below 0 it pulls. */
function pushAt(distance: number, since: number, { w, h }: Size) {
  const reach = Math.hypot(w, h) / 2 + RIPPLE.beyond
  const front = reach * ramp(since, 0, RIPPLE.length, Easing.out(Easing.quad)) - RIPPLE.width
  const fade = ramp(since, 0, 0.15, Easing.linear) * (1 - ramp(since, 0.4, RIPPLE.length, Easing.linear))
  const from = (distance - front) / RIPPLE.width
  return fade * Math.exp(-from * from * 2) * Math.cos(from * 2.5)
}

/** Every dot of one spacing as one path, which is much faster than an element for each. Leave out `since` for a grid at rest. */
function dots(shot: Size, gap: number, since?: number, push = 0) {
  const { w: W, h: H } = shot
  let path = ''
  const [columns, rows] = [Math.ceil(W / 2 / gap), Math.ceil(H / 2 / gap)]
  for (let row = -rows; row <= rows; row++) {
    for (let column = -columns; column <= columns; column++) {
      const [x, y] = [column * gap, row * gap]
      const distance = Math.hypot(x, y)
      const wave = since === undefined ? 0 : pushAt(distance, since, shot)
      const stretch = distance === 0 ? 1 : 1 + (RIPPLE.push * push * wave) / distance
      const radius = 1 + RIPPLE.grow * Math.abs(wave)
      const r = radius.toFixed(2)
      path += `M${(W / 2 + x * stretch - radius).toFixed(2)} ${(H / 2 + y * stretch).toFixed(2)}a${r} ${r} 0 1 1 ${(2 * radius).toFixed(2)} 0a${r} ${r} 0 1 1 ${(-2 * radius).toFixed(2)} 0`
    }
  }
  return path
}

const opacityOf = ({ from, to }: (typeof LEVELS)[number], zoom: number) => Math.min(1, Math.max(0, (zoom - from) / (to - from)))

/** The dotted grid of the tldraw canvas, spreading out from the centre of the shot. `ripple` is the time since the wave began, in seconds, and negative before it. Leave it out for no wave. */
export function Grid({ zoom, ripple }: { zoom: number; ripple?: number }) {
  const id = useId()
  const { width: W, height: H } = useVideoConfig()
  const shot = { w: W, h: H }
  const visible = LEVELS.filter((level) => opacityOf(level, zoom) > 0)
  const rippling = ripple !== undefined && ripple > 0 && ripple < RIPPLE.length
  // Drawn the same way before and after the wave, so the dots don't change at all as it starts and ends.
  const resting = useMemo(() => (ripple === undefined ? [] : visible.map(({ step }) => dots(shot, step * SIZE * zoom))), [ripple === undefined, zoom, W, H])
  if (ripple !== undefined) {
    return (
      <AbsoluteFill style={{ backgroundColor: CANVAS, isolation: 'isolate' }}>
        <svg width={W} height={H}>
          {visible.map((level, i) =>
            rippling ? (
              CHANNELS.map(({ color, push }) => (
                <path
                  key={`${level.step} ${color}`}
                  d={dots(shot, level.step * SIZE * zoom, ripple, push)}
                  fill={color}
                  style={{ mixBlendMode: 'darken', opacity: opacityOf(level, zoom) }}
                />
              ))
            ) : (
              <path key={level.step} d={resting[i]} fill={DOT} opacity={opacityOf(level, zoom)} />
            ),
          )}
        </svg>
      </AbsoluteFill>
    )
  }
  return (
    <AbsoluteFill style={{ backgroundColor: CANVAS }}>
      <svg width={W} height={H}>
        <defs>
          {LEVELS.map((level) => {
            const { step } = level
            const gap = step * SIZE * zoom
            return (
              <pattern key={step} id={`${id}-${step}`} x={W / 2 - gap / 2} y={H / 2 - gap / 2} width={gap} height={gap} patternUnits="userSpaceOnUse">
                <circle cx={gap / 2} cy={gap / 2} r={1} fill={DOT} opacity={opacityOf(level, zoom)} />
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

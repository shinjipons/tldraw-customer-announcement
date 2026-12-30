import { useId, useLayoutEffect, useMemo, useRef } from 'react'
import { AbsoluteFill, Easing, useCurrentScale, useVideoConfig } from 'remotion'
import { ramp, type Size } from './layout'

/** The tldraw canvas in light mode. */
export const CANVAS = '#f9fbfc'
const DOT = '#6e6e6e'
/** Each of the red, green and blue of a dot. */
const DARK = 0x6e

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

/** Gives how strongly the wave pushes a dot away from the centre, at a distance from it: 1 at most, and below 0 it pulls. */
function waveAt(since: number, { w, h }: Size) {
  const reach = Math.hypot(w, h) / 2 + RIPPLE.beyond
  const front = reach * ramp(since, 0, RIPPLE.length, Easing.out(Easing.quad)) - RIPPLE.width
  const fade = ramp(since, 0, 0.15, Easing.linear) * (1 - ramp(since, 0.4, RIPPLE.length, Easing.linear))
  return (distance: number) => {
    const from = (distance - front) / RIPPLE.width
    return fade * Math.exp(-from * from * 2) * Math.cos(from * 2.5)
  }
}

/** Calls `draw` with the centre and radius of every dot of one spacing. Leave out `since` for a grid at rest. */
function eachDot(shot: Size, gap: number, since: number | undefined, push: number, draw: (x: number, y: number, radius: number) => void) {
  const { w: W, h: H } = shot
  const pushAt = since === undefined ? () => 0 : waveAt(since, shot)
  const [columns, rows] = [Math.ceil(W / 2 / gap), Math.ceil(H / 2 / gap)]
  for (let row = -rows; row <= rows; row++) {
    for (let column = -columns; column <= columns; column++) {
      const [x, y] = [column * gap, row * gap]
      const distance = Math.hypot(x, y)
      const wave = pushAt(distance)
      const stretch = distance === 0 ? 1 : 1 + (RIPPLE.push * push * wave) / distance
      draw(W / 2 + x * stretch, H / 2 + y * stretch, 1 + RIPPLE.grow * Math.abs(wave))
    }
  }
}

/** Every dot of one spacing as one path, which is much faster than an element for each. */
function dots(shot: Size, gap: number, since?: number, push = 0) {
  let path = ''
  eachDot(shot, gap, since, push, (x, y, radius) => {
    const r = radius.toFixed(2)
    path += `M${(x - radius).toFixed(2)} ${y.toFixed(2)}a${r} ${r} 0 1 1 ${(2 * radius).toFixed(2)} 0a${r} ${r} 0 1 1 ${(-2 * radius).toFixed(2)} 0`
  })
  return path
}

/** The same wave for the app's small previews. It has only the pixels that show, so that it plays smoothly. */
function PreviewRipple({ shot, zoom, since }: { shot: Size; zoom: number; since: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scale = useCurrentScale() * window.devicePixelRatio
  const [w, h] = [Math.ceil(shot.w * scale), Math.ceil(shot.h * scale)]
  useLayoutEffect(() => {
    const context = canvas.current!.getContext('2d', { willReadFrequently: true })!
    context.fillStyle = CANVAS
    context.fillRect(0, 0, w, h)
    const image = context.getImageData(0, 0, w, h)
    const { data } = image
    const blank = data.slice(0, 3)
    for (const level of LEVELS.filter((other) => opacityOf(other, zoom) > 0)) {
      const opacity = opacityOf(level, zoom)
      CHANNELS.forEach(({ push }, channel) => {
        const darkest = (blank[channel] - DARK) * opacity
        eachDot(shot, level.step * SIZE * zoom, since, push, (x, y, radius) => {
          // A square with the area of the dot, which looks the same when it is about a pixel wide.
          const half = (radius * scale * Math.sqrt(Math.PI)) / 2
          const [left, right, top, bottom] = [x * scale - half, x * scale + half, y * scale - half, y * scale + half]
          for (let row = Math.max(0, Math.floor(top)); row < Math.min(h, bottom); row++) {
            const tall = Math.min(bottom, row + 1) - Math.max(top, row)
            for (let column = Math.max(0, Math.floor(left)); column < Math.min(w, right); column++) {
              const covered = tall * (Math.min(right, column + 1) - Math.max(left, column))
              const at = (row * w + column) * 4 + channel
              data[at] = Math.min(data[at], blank[channel] - darkest * covered)
            }
          }
        })
      })
    }
    context.putImageData(image, 0, 0)
  })
  return <canvas ref={canvas} width={w} height={h} style={{ width: shot.w, height: shot.h }} />
}

const opacityOf = ({ from, to }: (typeof LEVELS)[number], zoom: number) => Math.min(1, Math.max(0, (zoom - from) / (to - from)))

/** The dotted grid of the tldraw canvas, spreading out from the centre of the shot. `ripple` is the time since the wave began, in seconds, and negative before it. Leave it out for no wave. */
export function Grid({ zoom, ripple, preview }: { zoom: number; ripple?: number; preview?: boolean }) {
  const id = useId()
  const { width: W, height: H } = useVideoConfig()
  const shot = { w: W, h: H }
  const visible = LEVELS.filter((level) => opacityOf(level, zoom) > 0)
  const rippling = ripple !== undefined && ripple > 0 && ripple < RIPPLE.length
  // Drawn the same way before and after the wave, so the dots don't change at all as it starts and ends.
  const resting = useMemo(() => (ripple === undefined ? [] : visible.map(({ step }) => dots(shot, step * SIZE * zoom))), [ripple === undefined, zoom, W, H])
  if (preview && rippling) return <PreviewRipple shot={shot} zoom={zoom} since={ripple} />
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

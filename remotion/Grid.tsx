import { memo, useId, useLayoutEffect, useRef } from 'react'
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

/** One wave that runs from the customer logo, in the centre of the shot or above it by `lift`, to this far beyond its corners. Sizes in pixels, and length in seconds. `grow` is how much wider a dot gets on the crest. */
export const RIPPLE = { length: 1.3, push: 11, grow: 1.5, width: 130, beyond: 260 }

/**
 * The red, green and blue of every dot, each pushed a little further by the wave than the last. Each colour only
 * darkens its own channel, so where the three lie on top of each other they are exactly the normal grey dot.
 */
const CHANNELS = [
  { color: '#6effff', push: 0.75 },
  { color: '#ff6eff', push: 1 },
  { color: '#ffff6e', push: 1.25 },
]

/** The shot, and how far above its centre the wave starts. */
type Area = Size & { lift: number }

/** Gives how strongly the wave pushes a dot away from where it started, at a distance from there: 1 at most, and below 0 it pulls. */
function waveAt(since: number, { w, h, lift }: Area) {
  const reach = Math.hypot(w / 2, h / 2 + lift) + RIPPLE.beyond
  const front = reach * ramp(since, 0, RIPPLE.length, Easing.out(Easing.quad)) - RIPPLE.width
  const fade = ramp(since, 0, 0.15, Easing.linear) * (1 - ramp(since, 0.4, RIPPLE.length, Easing.linear))
  return (distance: number) => {
    const from = (distance - front) / RIPPLE.width
    return fade * Math.exp(-from * from * 2) * Math.cos(from * 2.5)
  }
}

/** Calls `draw` with the centre and radius of every dot of one spacing. Leave out `since` for a grid at rest. */
function eachDot(shot: Area, gap: number, since: number | undefined, push: number, draw: (x: number, y: number, radius: number) => void) {
  const { w: W, h: H } = shot
  const pushAt = since === undefined ? () => 0 : waveAt(since, shot)
  const [columns, rows] = [Math.ceil(W / 2 / gap), Math.ceil(H / 2 / gap)]
  for (let row = -rows; row <= rows; row++) {
    for (let column = -columns; column <= columns; column++) {
      const [x, y] = [column * gap, row * gap]
      const distance = Math.hypot(x, y + shot.lift)
      const wave = pushAt(distance)
      const stretch = distance === 0 ? 0 : (RIPPLE.push * push * wave) / distance
      draw(W / 2 + x + x * stretch, H / 2 + y + (y + shot.lift) * stretch, 1 + RIPPLE.grow * Math.abs(wave))
    }
  }
}

/** Every dot of one spacing as one path, which is much faster than an element for each. */
function dots(shot: Area, gap: number, since?: number, push = 0) {
  let path = ''
  eachDot(shot, gap, since, push, (x, y, radius) => {
    const r = radius.toFixed(2)
    path += `M${(x - radius).toFixed(2)} ${y.toFixed(2)}a${r} ${r} 0 1 1 ${(2 * radius).toFixed(2)} 0a${r} ${r} 0 1 1 ${(-2 * radius).toFixed(2)} 0`
  })
  return path
}

/** The dots at rest, which every copy of the grid shares. */
const atRest = new Map<string, string>()
function restingDots(shot: Area, gap: number) {
  const key = `${shot.w} ${shot.h} ${gap}`
  // Dragging the zoom slider would fill it up.
  if (!atRest.has(key) && atRest.size > 50) atRest.clear()
  if (!atRest.has(key)) atRest.set(key, dots(shot, gap))
  return atRest.get(key)!
}

/** The last wave of each shape. While the images turn, each of them shows a slice of the same one. */
const waves = new Map<string, { moment: string; canvas: HTMLCanvasElement }>()

/** Draws the wave at one moment, at the size it shows on screen. */
function waveOn(shot: Area, zoom: number, since: number, scale: number) {
  const [w, h] = [Math.ceil(shot.w * scale), Math.ceil(shot.h * scale)]
  const size = `${w} ${h}`
  const moment = `${zoom} ${since} ${shot.lift}`
  const last = waves.get(size)
  if (last?.moment === moment) return last.canvas
  // Resizing the window would fill it up.
  if (!last && waves.size > 10) waves.clear()
  const canvas = last?.canvas ?? Object.assign(document.createElement('canvas'), { width: w, height: h })
  const image = new ImageData(w, h)
  const { data } = image
  const blank = [1, 3, 5].map((at) => parseInt(CANVAS.slice(at, at + 2), 16))
  // Fills one pixel, and copies it over all the others.
  data.set([...blank, 255])
  for (let done = 4; done < data.length; done *= 2) data.copyWithin(done, 0, done)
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
  canvas.getContext('2d')!.putImageData(image, 0, 0)
  waves.set(size, { moment, canvas })
  return canvas
}

/** The same wave for the app's small previews. It has only the pixels that show, so that it plays smoothly. */
function PreviewRipple({ shot, zoom, since }: { shot: Area; zoom: number; since: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scale = useCurrentScale() * window.devicePixelRatio
  useLayoutEffect(() => {
    canvas.current!.getContext('2d')!.drawImage(waveOn(shot, zoom, since, scale), 0, 0)
  })
  return <canvas ref={canvas} width={Math.ceil(shot.w * scale)} height={Math.ceil(shot.h * scale)} style={{ width: shot.w, height: shot.h }} />
}

const opacityOf = ({ from, to }: (typeof LEVELS)[number], zoom: number) => Math.min(1, Math.max(0, (zoom - from) / (to - from)))

/** The dotted grid of the tldraw canvas, spreading out from the centre of the shot. `ripple` is the time since the wave began, in seconds, and negative before it. Leave it out for no wave. It starts above the centre by `lift`. */
export function Grid({ zoom, ripple, lift = 0, preview }: { zoom: number; ripple?: number; lift?: number; preview?: boolean }) {
  // Nothing changes before and after the wave, so then it is only drawn once.
  return <Dots zoom={zoom} ripple={ripple === undefined ? undefined : Math.min(RIPPLE.length, Math.max(0, ripple))} lift={lift} preview={preview} />
}

const Dots = memo(({ zoom, ripple, lift, preview }: { zoom: number; ripple?: number; lift: number; preview?: boolean }) => {
  const id = useId()
  const { width: W, height: H } = useVideoConfig()
  const shot = { w: W, h: H, lift }
  const visible = LEVELS.filter((level) => opacityOf(level, zoom) > 0)
  const rippling = ripple !== undefined && ripple > 0 && ripple < RIPPLE.length
  // Drawn the same way before and after the wave, so the dots don't change at all as it starts and ends.
  const resting = ripple === undefined ? [] : visible.map(({ step }) => restingDots(shot, step * SIZE * zoom))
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
})

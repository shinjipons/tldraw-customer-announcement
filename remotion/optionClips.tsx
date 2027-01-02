import { AbsoluteFill, Composition, Easing, Freeze, Sequence, interpolate, registerRoot, useCurrentFrame } from 'remotion'
import type { ComponentProps } from 'react'
import { CANVAS } from './Grid'
import { Reveal } from './Reveal'
import { Root } from './Root'
import { SHOTS } from './shots'
import { DURATION } from './timeline'

/**
 * The small clips in the app that show what each checkbox under Effects does. `npm run option-clips` renders them
 * into remotion/public/options. Run it again after changing how the clip looks.
 */

type Settings = ComponentProps<typeof Reveal>

const DEFAULTS = Root().props.defaultProps as Settings
const { w: W, h: H } = SHOTS['16:9']
/** Three times the size of a cell in the app, for sharp screens. */
const SIZE = { width: 372, height: 280 }
const FPS = 60
/** Every clip is this many frames long. renderOptionClips.mjs renders no more than these. */
const LENGTH = 150

interface OptionClip {
  /** Which frames of the announcement to play, and how fast. The clip holds the last one until it loops. */
  from: number
  to: number
  speed: number
  /** The part of the picture to show: its centre and width, in pixels. */
  x: number
  y: number
  width: number
  /** Moves the centre to follow a photo: where x and y are, at some frames of the announcement. */
  follow?: Record<number, [x: number, y: number]>
  settings: Partial<Settings>
  /** Thickens and darkens the dots, which are hard to see this small. */
  strongDots?: boolean
  /** Fades the dots in and out, for the one option without a moment of its own. */
  fadeGrid?: boolean
}

/** Named after the options. */
const CLIPS: Record<string, OptionClip> = {
  showFrameCursors: { from: 68, to: 110, speed: 0.45, x: 570, y: 790, width: 880, settings: { showFrameCursors: true } },
  // Travels along with the third frame, which stays clear of the logo.
  swipePhotos: {
    from: 108, to: 147, speed: 0.32, x: 480, y: 820, width: 560, settings: { swipePhotos: true, showFrameCursors: false, blurBehindLargeImage: 0 },
    follow: {
      108: [480, 820], 114: [534, 820], 118: [585, 825], 122: [645, 830], 126: [720, 835], 130: [840, 835],
      134: [1002, 835], 138: [1170, 830], 142: [1347, 810], 145: [1510, 765], 147: [1622, 715],
    },
  },
  turnTogether: { from: 252, to: 300, speed: 0.45, x: 960, y: 540, width: 1360, settings: { turnTogether: true, gridRipple: false } },
  gridRipple: { from: 288, to: 322, speed: 0.25, x: 960, y: 200, width: 440, settings: { gridRipple: true }, strongDots: true },
  showInkAndPen: { from: 40, to: 82, speed: 0.45, x: 985, y: 540, width: 1740, settings: { showInkAndPen: true, showFrameCursors: false } },
  buildLogo: { from: 0, to: 48, speed: 0.5, x: 960, y: 560, width: 840, settings: { buildLogo: true } },
  grid: { from: 60, to: 60, speed: 1, x: 700, y: 440, width: 330, settings: { showFrameCursors: false }, strongDots: true, fadeGrid: true },
  // The blur is not what this one is about, and hides it.
  hands: { from: 112, to: 176, speed: 0.55, x: 960, y: 540, width: 1600, settings: { showFrameCursors: false, blurBehindLargeImage: 0 } },
}

/** Frames at the end in which the clip fades back to its first picture, so that it loops without a jump. */
const FADE = 10
/** Pixels drawn around the picture, because the dots' filter leaves a dark line along its edges. */
const EDGE = 8

function Picture({ clip, frame, settings }: { clip: OptionClip; frame: number; settings?: Partial<Settings> }) {
  return (
    <Freeze frame={frame}>
      <Reveal {...DEFAULTS} {...clip.settings} {...settings} />
    </Freeze>
  )
}

function Clip({ name }: { name: string }) {
  const clip = CLIPS[name]
  const frame = useCurrentFrame()
  const scale = SIZE.width / clip.width
  const playing = Math.min(clip.to, Math.floor(clip.from + frame * clip.speed))
  const path = Object.entries(clip.follow ?? {})
  const [x, y] = path.length ? [0, 1].map((axis) => interpolate(playing, path.map(([at]) => Number(at)), path.map(([, point]) => point[axis]))) : [clip.x, clip.y]
  const back = interpolate(frame, [LENGTH - FADE, LENGTH], [0, 1], { extrapolateLeft: 'clamp' })
  const dots = interpolate(frame, [15, 40, LENGTH - 40, LENGTH - 15], [0, 1, 1, 0], { easing: Easing.inOut(Easing.quad), extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
  return (
    <AbsoluteFill>
      <svg width={0} height={0}>
        <filter id="thicken" colorInterpolationFilters="sRGB">
          {/* Evens out the dots, which cover different parts of the pixels. */}
          <feGaussianBlur stdDeviation={0.8} />
          <feMorphology operator="erode" radius={1.5} />
          {/* Leaves the background as it is, and makes everything else darker. */}
          <feComponentTransfer>
            <feFuncR type="linear" slope={3} intercept={-1.95} />
            <feFuncG type="linear" slope={3} intercept={-1.96} />
            <feFuncB type="linear" slope={3} intercept={-1.97} />
          </feComponentTransfer>
        </filter>
      </svg>
      <AbsoluteFill style={{ left: -EDGE, top: -EDGE, width: SIZE.width + 2 * EDGE, height: SIZE.height + 2 * EDGE, backgroundColor: CANVAS, overflow: 'hidden', filter: clip.strongDots ? 'url(#thicken)' : undefined }}>
        <div style={{ position: 'absolute', width: W, height: H, transformOrigin: '0 0', transform: `translate(${EDGE + SIZE.width / 2 - x * scale}px, ${EDGE + SIZE.height / 2 - y * scale}px) scale(${scale})` }}>
          {/* The announcement measures itself by the size of its video. */}
          <Sequence width={W} height={H}>
            <Picture clip={clip} frame={playing} />
            {back > 0 && !clip.fadeGrid && <AbsoluteFill style={{ opacity: back, left: x - clip.x, top: y - clip.y }}><Picture clip={clip} frame={clip.from} /></AbsoluteFill>}
            {clip.fadeGrid && <AbsoluteFill style={{ opacity: 1 - dots }}><Picture clip={clip} frame={clip.from} settings={{ grid: { ...DEFAULTS.grid, enabled: false } }} /></AbsoluteFill>}
          </Sequence>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

// As long as the announcement, because a frame past the end of a composition cannot be shown.
registerRoot(() => (
  <>
    {Object.keys(CLIPS).map((name) => (
      <Composition key={name} id={name} component={Clip} defaultProps={{ name }} {...SIZE} fps={FPS} durationInFrames={DURATION * FPS} />
    ))}
  </>
))

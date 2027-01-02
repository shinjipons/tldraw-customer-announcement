import { AbsoluteFill, Composition, Easing, Freeze, Sequence, interpolate, registerRoot, useCurrentFrame } from 'remotion'
import type { ComponentProps } from 'react'
import { CustomerImage } from './CustomerImage'
import { CUSTOMERS } from './customers'
import { CANVAS, Grid } from './Grid'
import { SwipeBlocks, SwipeCover } from './PhotoSwipe'
import { CURSOR_COLORS, Reveal } from './Reveal'
import { Root } from './Root'
import { SHOTS } from './shots'
import { DURATION, T } from './timeline'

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
  /** Shows a photo that stays in place instead of the announcement, where photos move and grow while they are swiped. Frames count from the start of the swipe. */
  still?: boolean
  settings: Partial<Settings>
  /** Thickens and darkens the dots, which are hard to see this small. */
  strongDots?: boolean
  /** Fades the dots in and out, for the one option without a moment of its own. */
  fadeGrid?: boolean
}

/** Named after the options. */
const CLIPS: Record<string, OptionClip> = {
  showFrameCursors: { from: 68, to: 110, speed: 0.45, x: 570, y: 790, width: 880, settings: { showFrameCursors: true } },
  swipePhotos: { from: -3, to: T.swipeLength * FPS, speed: 0.32, x: W / 2, y: H / 2, width: 560, settings: {}, still: true },
  turnTogether: { from: 252, to: 300, speed: 0.45, x: 960, y: 540, width: 1360, settings: { turnTogether: true, gridRipple: false } },
  gridRipple: { from: 288, to: 322, speed: 0.25, x: 960, y: 200, width: 440, settings: { gridRipple: true }, strongDots: true },
  showInkAndPen: { from: 40, to: 82, speed: 0.45, x: 985, y: 540, width: 1740, settings: { showInkAndPen: true, showFrameCursors: false } },
  buildLogo: { from: 0, to: 48, speed: 0.5, x: 1060, y: 540, width: 1040, settings: { buildLogo: true, showFrameCursors: false } },
  grid: { from: 60, to: 60, speed: 1, x: 700, y: 440, width: 330, settings: { showFrameCursors: false }, strongDots: true, fadeGrid: true },
  // The blur is not what this one is about, and hides it.
  hands: { from: 112, to: 176, speed: 0.55, x: 960, y: 540, width: 1600, settings: { showFrameCursors: false, blurBehindLargeImage: 0 } },
}

/** Frames at the end in which the clip fades back to its first picture, so that it loops without a jump. */
const FADE = 10
/** Pixels drawn around the picture, because the dots' filter leaves a dark line along its edges. */
const EDGE = 8

/** The photo that stays in place, in pixels of the announcement. */
const STILL = { w: 380, h: 240 }

/** One frame in the centre, and the third photo swiping into it. */
function StillSwipe({ frame }: { frame: number }) {
  const swipe = { progress: Math.min(1, Math.max(0, frame / (T.swipeLength * FPS))), k: 2, size: STILL }
  return (
    <AbsoluteFill>
      <Grid zoom={DEFAULTS.grid.zoom} />
      <div style={{ position: 'absolute', left: (W - STILL.w) / 2, top: (H - STILL.h) / 2, width: STILL.w, height: STILL.h }}>
        <CustomerImage images={CUSTOMERS[DEFAULTS.customerLogo].images} index={swipe.k} />
        <SwipeCover {...swipe}><div style={{ position: 'absolute', inset: 0, boxShadow: 'inset 0 0 0 2px #1d1d1d' }} /></SwipeCover>
        <SwipeBlocks {...swipe} colors={[CURSOR_COLORS[swipe.k]]} />
      </div>
    </AbsoluteFill>
  )
}

function Picture({ clip, frame, settings }: { clip: OptionClip; frame: number; settings?: Partial<Settings> }) {
  if (clip.still) return <StillSwipe frame={frame} />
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
  const at = Math.min(clip.to, clip.from + frame * clip.speed)
  // The announcement only has whole frames.
  const playing = clip.still ? at : Math.floor(at)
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
        <div style={{ position: 'absolute', width: W, height: H, transformOrigin: '0 0', transform: `translate(${EDGE + SIZE.width / 2 - clip.x * scale}px, ${EDGE + SIZE.height / 2 - clip.y * scale}px) scale(${scale})` }}>
          {/* The announcement measures itself by the size of its video. */}
          <Sequence width={W} height={H}>
            <Picture clip={clip} frame={playing} />
            {back > 0 && !clip.fadeGrid && <AbsoluteFill style={{ opacity: back }}><Picture clip={clip} frame={clip.from} /></AbsoluteFill>}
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

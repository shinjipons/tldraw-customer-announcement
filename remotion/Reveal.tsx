import { Audio } from '@remotion/media'
import {
  AbsoluteFill,
  Freeze,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion'
import { useMemo } from 'react'
import { z } from 'zod'
import { DRAWN, HAND, OPENING, cursorAt, drawn, handAt, layoutFrames, penAt, rowWidthFor, throwingHandAt, turnTimes, type Orbit, type Rect } from './layout'
import { LABEL } from './fonts'
import { InkPath } from './InkPath'
import { CustomerImage, PreloadImages, pictureCount } from './CustomerImage'
import { CustomerLogo } from './CustomerLogo'
import { CUSTOMERS, CUSTOMER_IDS, type Customer } from './customers'
import type { EllipseValues } from './EllipseHandles'
import { Finale } from './Finale'
import { Grid } from './Grid'
import { Guides } from './Guides'
import { LogoBoxes, OVERLAP } from './LogoBoxes'
import { Opening } from './Opening'
import { SwipeBlocks, SwipeCover, swipeProgress, swipeStart } from './PhotoSwipe'
import { SHAPES, SHOTS } from './shots'
import { ToolIcon } from './ToolIcon'
import { Welcome } from './Welcome'
import { useEllipseEditor } from './useEllipseEditor'
import { T } from './timeline'

/** The same recording through each filter, all cut at the same points. */
export const MARKER_SOUNDS = {
  off: 'sounds/marker-strokes.mp3',
  '7 kHz': 'sounds/marker-strokes-7khz.mp3',
  '4 kHz': 'sounds/marker-strokes-4khz.mp3',
  '2.5 kHz': 'sounds/marker-strokes-2.5khz.mp3',
}

/** Four clicks each, one per image: sounds/stack-dial-1.wav to stack-dial-4.wav, and so on. */
export const STACK_CLICKS = { 'vault dial': 'dial', 'soft keys': 'key' }

/** How each pad starts: the frame of the recording that plays on the first frame of the clip. All but the first are synthesized by makePads.mjs, as long as the clip. */
export const PADS = {
  'light waves': { file: 'sounds/pad-lightwaves.mp3', from: 2640 },
  warm: { file: 'sounds/pad-warm.mp3', from: 0 },
  glassy: { file: 'sounds/pad-glassy.mp3', from: 0 },
  drift: { file: 'sounds/pad-drift.mp3', from: 0 },
}

export const revealSchema = z.object({
  /** Shows the multiplayer cursors that draw the image frames. The hand always shows, and showInkAndPen controls the pen. */
  showFrameCursors: z.boolean(),
  /** Blocks of colour sweep the first three images into their frames, in the colour of the cursor that drew each one, and later fall over the row and sweep every image away to reveal the customer logo. Off, the images appear at once, and flip over to the logo. */
  swipePhotos: z.boolean(),
  /** The images in the row all make way for the customer logo at once, just after the last one lands. Off, they do so one after another, from left to right. swipePhotos sets how. */
  turnTogether: z.boolean(),
  /** A soft ripple runs through the dots of the grid as the customer logo is revealed, splitting their colours. Only shows when the grid is on. */
  gridRipple: z.boolean(),
  /** Shows the drawn ellipse, and the pen that draws it with its name tag. The tldraw frame cursor still appears when its frame is drawn. */
  showInkAndPen: z.boolean(),
  /** The clip opens on the semicolon tile and the letters snap into place next to it. Off, the whole tldraw logo is there from the start. The ending always matches. */
  buildLogo: z.boolean(),
  /** The shape of the video. The other shapes rearrange the clip to fit: see shots.ts. */
  shape: z.enum(SHAPES),
  /** Whose logo and images to show. Customers are set up in customers.ts. */
  customerLogo: z.enum(CUSTOMER_IDS),
  /** The name on the green cursor, and in the message. Leave it empty to use the company's name. */
  username1: z.string(),
  /** The name on the purple cursor. Leave it empty to use the company's name. */
  username2: z.string(),
  /** The message inside the large frame. {customer} becomes username1. Leave it empty for no message. */
  welcomeText: z.string(),
  /** Images that circle tldraw, then stack up and turn to reveal the customer logo. The three that open the clip are always there. */
  imageCount: z.number().min(DRAWN).max(10).step(1),
  /** Corner rounding of the images while they circle: 0 keeps them square, and 1 matches the semicolon tile. They are always square in the row. */
  imageRounding: z.number().min(0).max(2).step(0.05),
  /** Pixels of blur on everything behind the large image while it covers tldraw. It fades in and out as the image grows and shrinks. 0 keeps it all sharp. */
  blurBehindLargeImage: z.number().min(0).max(40).step(1),
  /** 12 looks like animation drawn on twos; 60 is fully smooth. The video itself stays at 60 fps. */
  posesPerSecond: z.number().min(6).max(60).step(1),
  /** Images each frame flips through per second. 0 keeps one image in each frame. 3, 4 and 6 divide evenly into 12 poses per second. */
  flipRate: z.number().min(0).max(12).step(1),
  /** The ellipse that the images travel along. The settings are for 16:9, and the other shapes adjust its radii to fit. */
  ellipseProperties: z.object({
    centerX: z.number().min(0).max(1).step(0.005),
    centerY: z.number().min(0).max(1).step(0.005),
    radiusX: z.number().min(0.1).max(0.6).step(0.005),
    radiusY: z.number().min(0.1).max(0.6).step(0.005),
    /** Turns the whole path, in degrees. Positive is clockwise. The images stay upright. */
    rotation: z.number().min(-45).max(45).step(1),
    degreesPerSecond: z.number().min(60).max(300).step(5),
    /** Degrees per second at which the first frames already travel while the cursors draw them. 0 keeps them still until they are all drawn. */
    speedWhileDrawn: z.number().min(0).max(100).step(5),
    /** 0 keeps the ring flat; 1 gives it full perspective. */
    depth: z.number().min(0).max(1).step(0.05),
    /** Handles on the preview to drag the ellipse with. Letting go saves the settings above. They only show here in Studio and in the app, and are never part of a render. */
    ellipseHandles: z.boolean(),
  }),
  /** The look of the drawn ellipse. */
  ink: z.object({
    /** Line width in pixels at the top of the ring. */
    minWidth: z.number().min(1).max(40).step(0.5),
    /** Line width in pixels at the bottom of the ring. */
    maxWidth: z.number().min(1).max(40).step(0.5),
    /** How the width grows from top to bottom, as in CSS cubic-bezier(x1, y1, x2, y2). */
    curve: z.object({
      x1: z.number().min(0).max(1).step(0.05),
      y1: z.number().min(0).max(1).step(0.05),
      x2: z.number().min(0).max(1).step(0.05),
      y2: z.number().min(0).max(1).step(0.05),
    }),
  }),
  /** With swipePhotos off, the images in the row flip over like 3D boxes to reveal the customer logo. */
  logoFlip: z.object({
    /** Pixels from the camera to the images. Near 1500 the perspective is strong, and from 10000 up it looks almost orthographic. */
    cameraDistance: z.number().min(1000).max(20000).step(500),
  }),
  /** The dotted grid of the tldraw canvas, behind everything. */
  grid: z.object({
    enabled: z.boolean(),
    /** 1 is 100% in tldraw. The dots spread out as this grows, and finer ones fade in between them. */
    zoom: z.number().min(0.1).max(8).step(0.05),
  }),
  hands: z.object({
    /** The hand throws the large frame over tldraw. Otherwise it only spins the ring. */
    throwImages: z.boolean(),
    /** Strength of the soft shadow below the hand. 0 removes it. */
    shadow: z.number().min(0).max(1).step(0.05),
  }),
  /** Lines to compose the shot with. They only show here in Studio, and are never part of a render. */
  guides: z.object({
    /** Shows or hides all of them. */
    enabled: z.boolean(),
    /** Lines through the exact centre. */
    centre: z.boolean(),
    thirds: z.boolean(),
    /** Broadcast margins: 5% for movement, and 10% for text. */
    margins: z.boolean(),
    /** What stays visible if the clip is cropped to 4:3 or 1:1. */
    crops: z.boolean(),
    /** The path of the images. */
    ring: z.boolean(),
    /** What Instagram covers of the video. Only shows in 9:16. */
    instagram: z.boolean(),
  }),
  /** Low-pass filter on the three marker strokes: the lower the number, the less hiss. */
  markerFilter: z.enum(['off', '7 kHz', '4 kHz', '2.5 kHz']),
  /** The sound of the images landing in the row. */
  stackClicks: z.enum(['vault dial', 'soft keys']),
  /** The soft chord under the whole clip. */
  pad: z.enum(['light waves', 'warm', 'glassy', 'drift']),
  /** Blurs whatever moves, along its path. The cursors, the pen and its line always stay sharp. */
  motionBlur: z.object({
    enabled: z.boolean(),
    /** Moments blended into each pose. More is smoother and slower; too few shows separate copies. */
    samples: z.number().min(2).max(64).step(1),
  }),
})

/** Length of the motion blur, as a share of the movement from one pose to the next. The same as a 90° shutter on a film camera. */
const SHUTTER = 0.25

const INK = '#1d1d1d'
const BLUE = '#3182ed'
/** Of the three cursors, in the order of the frames that they draw. */
export const CURSOR_COLORS = [BLUE, '#1b6b47', '#9747ff']

/** How many bands sweep each image out of the row. */
const BANDS_PER_IMAGE = 3

const box = (r: Rect) => ({ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h }) as const

type RevealProps = z.infer<typeof revealSchema>
type SceneProps = Omit<RevealProps, 'ellipseProperties' | 'imageCount' | 'customerLogo' | 'turnTogether' | 'shape'> & { orbit: Orbit; customer: Customer }

/** Holds every pose for a few frames, so the whole clip moves in steps while the video stays at full frame rate. */
export function Reveal({ uploaded, preview, onEllipse, ...saved }: RevealProps & { uploaded?: Customer; preview?: boolean; onEllipse?: (values: Partial<EllipseValues>) => void }) {
  const { shape, imageCount, customerLogo, ellipseProperties, turnTogether, ...settings } = saved
  const shot = SHOTS[shape]
  // The app passes the files that someone uploaded. Studio picks one of the customers in customers.ts.
  const customer: Customer = uploaded ?? CUSTOMERS[customerLogo]
  const ellipse = useEllipseEditor('Reveal', saved)
  // Studio lets people type any number, so keep it whole and in range.
  const images = Math.min(10, Math.max(DRAWN, Math.round(imageCount)))
  const { values } = ellipse
  // The same object for every frame, because layout.ts keeps what it worked out for each orbit.
  const orbit = useMemo<Orbit>(() => {
    const path = { ...ellipseProperties, ...values }
    return { ...path, radiusX: path.radiusX * shot.ring.x, radiusY: path.radiusY * shot.ring.y, shot, images, rowWidth: rowWidthFor(customer.logo, shot), turnTogether }
  }, [ellipseProperties, values, shot, images, customer.logo, turnTogether])
  const props: SceneProps = {
    ...settings,
    customer,
    username1: settings.username1 || customer.name,
    username2: settings.username2 || customer.name,
    orbit,
  }
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const hold = Math.max(1, Math.round(fps / props.posesPerSecond))
  const pose = Math.floor(frame / hold) * hold
  const { enabled, samples } = props.motionBlur
  const count = enabled ? samples : 1
  const shutter = SHUTTER * hold
  return (
    <AbsoluteFill className="clip" style={{ backgroundColor: '#fff' }}>
      <PreloadImages images={customer.images} />
      {!preview && <Sounds {...saved} />}
      {/* Each layer is the scene at one moment while the shutter is open. These opacities give every layer equal weight. */}
      {Array.from({ length: count }, (_, i) => (
        <Sequence key={i} showInTimeline={false} style={count > 1 ? { opacity: 1 / (i + 1), isolation: 'isolate' } : undefined}>
          <Freeze frame={Math.max(0, pose + shutter * ((i + 0.5) / count - 0.5))}>
            <Scene {...props} pose={pose} preview={preview} />
          </Freeze>
        </Sequence>
      ))}
      <Freeze frame={pose}>
        <Cursors {...props} />
        <Guides
          preview={preview}
          settings={props.guides}
          ellipseHandles={ellipseProperties.ellipseHandles}
          orbit={props.orbit}
          // The app keeps the ellipse itself, so that all its previews follow.
          onDrag={onEllipse ?? ellipse.drag}
          onDrop={onEllipse ?? ellipse.drop}
        />
      </Freeze>
    </AbsoluteFill>
  )
}

/** Loads each sound this many frames before it starts. Otherwise the preview pauses until it is ready. */
const AHEAD = 60

/** Every sound in the clip. The app also plays these on their own, once for all the shapes on its canvas. */
export function Sounds(saved: Pick<RevealProps, 'markerFilter' | 'stackClicks' | 'pad' | 'shape'>) {
  const frame = useCurrentFrame()
  const shot = SHOTS[saved.shape]
  return (
    <>
      {/* Fades in and out, so the clip loops through silence. trimBefore picks which part of the recording plays. */}
      <Audio
        name="Pad"
        src={staticFile(PADS[saved.pad].file)}
        trimBefore={PADS[saved.pad].from}
        durationInFrames={480}
        volume={interpolate(frame, [23, 130, 300, 407], [0, 0.5, 0.5, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp'
        })}
      />
      {/* One marker stroke as each of the three frames is drawn, all cut from the same recording. The starts match drawStarts in timeline.ts. */}
      <Audio name="Marker 1" src={staticFile(MARKER_SOUNDS[saved.markerFilter])} from={59} premountFor={AHEAD} trimBefore={82} durationInFrames={22} volume={0.4} />
      <Audio name="Marker 2" src={staticFile(MARKER_SOUNDS[saved.markerFilter])} from={80} premountFor={AHEAD} trimBefore={114} durationInFrames={19} volume={0.4} />
      <Audio name="Marker 3" src={staticFile(MARKER_SOUNDS[saved.markerFilter])} from={97} premountFor={AHEAD} trimBefore={247} durationInFrames={15} volume={0.4} />
      {/* A second, slightly brighter layer over the pad: it swells and fades under the large welcomes image. */}
      <Audio
        name="Bright pad"
        src={staticFile('sounds/pad-glass.mp3')}
        from={131}
        premountFor={AHEAD}
        trimBefore={42}
        durationInFrames={104}
        volume={interpolate(frame, [131, 173, 189, 235], [0, 0.2, 0.15, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp'
        })}
      />
      {/* A muffled click as each of the four images lands in the row, the last one the heaviest. */}
      <Sequence from={shot.landsLater[0]} layout="none" showInTimeline={false}>
        <Audio name="Stack click 1" src={staticFile(`sounds/stack-${STACK_CLICKS[saved.stackClicks]}-1.wav`)} from={235} premountFor={AHEAD} durationInFrames={6} volume={0.25} />
      </Sequence>
      <Sequence from={shot.landsLater[1]} layout="none" showInTimeline={false}>
        <Audio name="Stack click 2" src={staticFile(`sounds/stack-${STACK_CLICKS[saved.stackClicks]}-2.wav`)} from={245} premountFor={AHEAD} durationInFrames={6} volume={0.25} />
      </Sequence>
      <Sequence from={shot.landsLater[2]} layout="none" showInTimeline={false}>
        <Audio name="Stack click 3" src={staticFile(`sounds/stack-${STACK_CLICKS[saved.stackClicks]}-3.wav`)} from={252} premountFor={AHEAD} durationInFrames={6} volume={0.25} />
      </Sequence>
      <Sequence from={shot.landsLater[3]} layout="none" showInTimeline={false}>
        <Audio name="Stack click 4" src={staticFile(`sounds/stack-${STACK_CLICKS[saved.stackClicks]}-4.wav`)} from={259} premountFor={AHEAD} durationInFrames={6} volume={0.25} />
      </Sequence>
      {/* A soft click as tldraw appears beside the customer logo. */}
      <Audio name="tldraw click" src={staticFile('sounds/click.wav')} from={387} premountFor={AHEAD} durationInFrames={5} volume={0.32} />
    </>
  )
}

function Scene({ customer, username1, welcomeText, buildLogo, imageRounding, blurBehindLargeImage, flipRate, orbit, swipePhotos, showInkAndPen, ink, logoFlip, grid, gridRipple, pose, preview }: SceneProps & { pose: number; preview?: boolean }) {
  const { fps } = useVideoConfig()
  const { shot } = orbit
  // Half a millisecond absorbs rounding, so beats land on the same frame at any frame rate.
  const t = useCurrentFrame() / fps + 0.0005
  // Not blurred: pictures only change between poses, so two never blend, and the ink ends exactly at the sharp pen.
  const poseTime = pose / fps + 0.0005

  const turn = turnTimes(orbit)
  const ripple = gridRipple ? t - (turn.done - T.rippleLead) : undefined
  const showCustomer = t >= turn.done && t < T.lockupStart
  const turning = t >= turn.start && t < turn.done
  const frames = layoutFrames(t, orbit)
  const blur = blurBehindLargeImage * Math.max(...frames.map((frame) => frame.cover))
  const pictures = pictureCount(customer.images)
  // Spreads the frames over all the pictures, so no two frames show the same one at the same time.
  const apart = Math.max(1, Math.floor(pictures / orbit.images))
  const imageOf = (k: number) => (k * apart + Math.floor(poseTime * flipRate + k / orbit.images)) % pictures

  /** The image stands on the bottom edge of its frame, so a frame that changes height covers or uncovers its top. */
  const pictureIn = ({ k, rect, picture }: (typeof frames)[number], shift = 0) => (
    <div key={shift} style={{ position: 'absolute', left: (rect.w - picture.w) / 2 + shift, bottom: 0, width: picture.w, height: picture.h }}>
      <CustomerImage images={customer.images} index={imageOf(k)} />
    </div>
  )

  /** Whether the next image in the row lies right against this one, and on top of it. */
  const hasNeighbour = ({ rect, landed }: (typeof frames)[number]) => landed && frames.some((other) => Math.abs(other.rect.x - rect.x - rect.w) < 1)

  const inRow = frames.filter((frame) => frame.landed)
  /** The part of the row that is there already. The customer logo lies behind it while the images are swept away. */
  const row = { x: Math.min(...inRow.map(({ rect }) => rect.x)), w: 0, y: inRow[0]?.rect.y, h: inRow[0]?.rect.h }
  row.w = Math.max(...inRow.map(({ rect }) => rect.x + rect.w)) - row.x
  const sweptTogether = turning && swipePhotos && orbit.turnTogether && inRow.length > 0 && { progress: inRow[0].leaving, k: 0, size: { w: row.w, h: row.h }, down: true, count: BANDS_PER_IMAGE * inRow.length }

  return (
    <AbsoluteFill
      style={{ backgroundColor: '#fff', overflow: 'hidden', fontFamily: LABEL }}
    >
      {grid.enabled && <Grid zoom={grid.zoom} ripple={ripple} lift={shot.lift} preview={preview} />}
      {showInkAndPen && <InkPath t={poseTime} orbit={orbit} ink={ink} />}
      {/* Opening is written for 16:9. Here it is centred in the shot, and scaled to fit. */}
      <div style={{ position: 'absolute', zIndex: 10, left: (shot.w - OPENING.w) / 2, top: (shot.h - OPENING.h) / 2, width: OPENING.w, height: OPENING.h, scale: shot.tldraw === 1 ? undefined : shot.tldraw }}>
        <Opening buildLogo={buildLogo} />
      </div>
      {t >= T.lockupStart && <Finale t={t} logo={customer.logo} buildLogo={buildLogo} shot={shot} />}
      {showCustomer && <CustomerLogo logo={customer.logo} shot={shot} />}

      {turning && swipePhotos && inRow.length > 0 && (
        <div style={{ ...box(row), overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: -row.x, top: -row.y, width: shot.w, height: shot.h }}><CustomerLogo logo={customer.logo} shot={shot} /></div>
        </div>
      )}
      {/* All at once, they leave as one wide picture, in the colours of all three cursors. */}
      {sweptTogether && (
        <div style={{ ...box(row), zIndex: 200 }}>
          <SwipeCover {...sweptTogether}>
            {inRow.map((frame) => (
              <div key={frame.k} style={{ ...box({ ...frame.rect, x: frame.rect.x - row.x, y: 0, w: frame.rect.w + (hasNeighbour(frame) ? OVERLAP : 0) }), zIndex: Math.round(frame.z * 10), overflow: 'hidden' }}>
                {pictureIn(frame, OVERLAP)}
                {pictureIn(frame)}
              </div>
            ))}
          </SwipeCover>
          <SwipeBlocks {...sweptTogether} colors={CURSOR_COLORS} />
        </div>
      )}
      {turning && !swipePhotos && (
        <LogoBoxes
          cameraDistance={logoFlip.cameraDistance}
          lift={shot.lift}
          boxes={frames.filter((frame) => frame.landed).map((frame) => ({ k: frame.k, rect: frame.rect, turn: frame.turn, image: pictureIn(frame), edges: [pictureIn(frame, -OVERLAP), pictureIn(frame, OVERLAP)] }))}
          logos={[
            (box: number) => <CustomerLogo logo={customer.logo} shot={shot} listed={box === 0} />,
          ].map((logo) => (box: number) => (
            <AbsoluteFill style={{ backgroundColor: '#fff' }}>
              {grid.enabled && <Grid zoom={grid.zoom} ripple={ripple} lift={shot.lift} preview={preview} />}
              {logo(box)}
            </AbsoluteFill>
          ))}
        />
      )}

      {/* Just below the large image, which is at 300, and above all the others. */}
      {blur > 0 && <AbsoluteFill style={{ zIndex: 299, backdropFilter: `blur(${blur}px)` }} />}

      {/* One after another, the first boxes already turn while the last images are still on their way. */}
      {t < turn.done && frames.filter((frame) => t < turn.start || !frame.landed || swipePhotos).map((frame) => {
        const { k, rect, z, radius, cover, landed, leaving } = frame
        const progress = drawn(k, t, orbit)
        if (progress <= 0 || rect.h < 1) return null
        if (turning && landed) {
          if (sweptTogether) return null
          // The image before this one may be gone already, and its right with it. So now it is the left of this one that covers the seam.
          const overlap = frames.some((other) => hasNeighbour(other) && Math.abs(other.rect.x + other.rect.w - rect.x) < 1) ? OVERLAP : 0
          const swipe = { progress: leaving, k, size: { w: rect.w + overlap, h: rect.h }, down: true, count: BANDS_PER_IMAGE }
          return leaving < 1 && (
            <div key={k} style={{ ...box({ ...rect, x: rect.x - overlap, w: rect.w + overlap }), zIndex: Math.round(z * 10) }}>
              <SwipeCover {...swipe}>{overlap > 0 && pictureIn(frame)}{pictureIn(frame, overlap)}</SwipeCover>
              <SwipeBlocks {...swipe} colors={[CURSOR_COLORS[k % CURSOR_COLORS.length]]} />
            </div>
          )
        }
        const swipes = swipePhotos && k < DRAWN
        const filled = progress === 1 && t >= (swipes ? swipeStart(k) : T.fillStart + k * T.fillStagger)
        const borderRadius = radius * imageRounding
        const overlap = hasNeighbour(frame) ? OVERLAP : 0
        /** How far the blocks have swept the image in. The frames that are not drawn come out from behind the large one with their image in place. */
        const swipe = swipes && filled ? swipeProgress(k, t) : 1
        const size = { ...rect, w: rect.w * progress + overlap, h: rect.h * progress }
        const outline = { position: 'absolute', inset: 0, borderRadius, boxShadow: `inset 0 0 0 ${progress < 1 ? 3 : 2}px ${progress < 1 ? BLUE : INK}` } as const
        return (
          <div key={k} style={{ ...box(size), zIndex: Math.round(z * 10) }}>
            {!filled && progress === 1 && (
              <div style={{ position: 'absolute', top: -28, left: 0, fontSize: 19, color: INK }}>Frame</div>
            )}
            <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#fff', borderRadius }}>
              {/* A second copy, moved to the right, fills the overlap. Widening the picture itself would zoom it. */}
              {filled && overlap > 0 && pictureIn(frame, overlap)}
              {filled && pictureIn(frame)}
              {swipe < 1 && <SwipeCover progress={swipe} k={k} size={size}><div style={outline} /></SwipeCover>}
              {cover > 0 && welcomeText && <Welcome text={welcomeText.replaceAll('{customer}', username1)} t={t} amount={cover} cover={shot.cover} scale={rect.w / shot.cover.w} />}
            </div>
            {/* Only empty frames need an outline. */}
            {!filled && <div style={outline} />}
            {swipe < 1 && <SwipeBlocks progress={swipe} k={k} size={size} colors={[CURSOR_COLORS[k]]} />}
          </div>
        )
      })}
    </AbsoluteFill>
  )
}

/** The pen, the hand and the multiplayer cursors, above everything else and never blurred. */
function Cursors({ username1, username2, orbit, hands, showInkAndPen, showFrameCursors }: SceneProps) {
  const { fps } = useVideoConfig()
  const t = useCurrentFrame() / fps + 0.0005
  const cursors = [
    { name: 'tldraw', color: CURSOR_COLORS[0] },
    { name: username1, color: CURSOR_COLORS[1] },
    { name: username2, color: CURSOR_COLORS[2] },
  ]

  return (
    <AbsoluteFill style={{ fontFamily: LABEL }}>
      {cursors.map((c, i) => {
        if (!showFrameCursors && i !== 0 && i !== HAND) return null
        const own = showFrameCursors ? cursorAt(i, t, orbit) : penAt(t, orbit)
        const thrower = hands.throwImages && i === HAND ? throwingHandAt(t, orbit) : null
        const p = thrower ?? (i === HAND ? handAt(t, orbit, showFrameCursors) : own)
        if (p.tool === 'pen' && !showInkAndPen) return null
        const shadow = p.tool === 'hand' && hands.shadow > 0 ? `drop-shadow(0 12px 9px rgba(0, 0, 0, ${hands.shadow}))` : undefined
        return (
          <div key={i} style={{ position: 'absolute', left: p.x, top: p.y, zIndex: 1000 }}>
            {p.tool !== 'frame' && <div style={{ filter: shadow }}><ToolIcon tool={p.tool} spin={p.spin} /></div>}
            {p.tool === 'frame' && (
              <svg width="42" height="42" style={{ position: 'absolute', left: -21, top: -21 }}>
                <path d="M21 0V42M0 21H42" stroke={c.color} strokeWidth="4" />
              </svg>
            )}
            <div
              style={{
                position: 'absolute', left: 38, top: 62, padding: '7px 14px', borderRadius: 11,
                background: c.color, color: '#fff', fontSize: 28, fontWeight: 700, whiteSpace: 'nowrap',
              }}
            >
              {c.name}
            </div>
          </div>
        )
      })}
    </AbsoluteFill>
  )
}

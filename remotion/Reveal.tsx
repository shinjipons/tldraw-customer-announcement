import { AbsoluteFill, Freeze, Sequence, useCurrentFrame, useVideoConfig } from 'remotion'
import { z } from 'zod'
import { COVER, DRAWN, HAND, TURNED, cursorAt, drawn, handAt, layoutFrames, penAt, rowWidthFor, throwingHandAt, type Orbit, type Rect } from './layout'
import { InkEchoes, InkPath } from './InkPath'
import { CustomerImage, PreloadImages, pictureCount } from './CustomerImage'
import { CustomerLogo } from './CustomerLogo'
import { CUSTOMERS, CUSTOMER_IDS, type Customer } from './customers'
import { Finale } from './Finale'
import { Grid } from './Grid'
import { Guides } from './Guides'
import { LogoBoxes } from './LogoBoxes'
import { Opening } from './Opening'
import { ToolIcon } from './ToolIcon'
import { Welcome } from './Welcome'
import { useEllipseEditor } from './useEllipseEditor'
import { T } from './timeline'

export const revealSchema = z.object({
  /** Whose logo and images to show. Customers are set up in customers.ts. */
  customer: z.enum(CUSTOMER_IDS),
  /** The customer's name, on their cursor and in the message. Leave it empty to use the customer's own name. */
  customerName: z.string(),
  /** The message inside the large frame. {customer} becomes the customer's name. Leave it empty for no message. */
  welcomeText: z.string(),
  /** The clip opens on the semicolon tile and the letters rise next to it. Off, the whole tldraw logo is there from the start. The ending always matches. */
  buildLogo: z.boolean(),
  /** What the bars reveal. */
  stage: z.enum(['customer', 'lockup']),
  /** Images that circle tldraw, then stack up and turn to reveal the customer logo. The three that open the clip are always there. */
  imageCount: z.number().min(DRAWN).max(10).step(1),
  /** Corner rounding of the images while they circle: 0 keeps them square, and 1 matches the semicolon tile. They are always square in the row. */
  imageRounding: z.number().min(0).max(2).step(0.05),
  /** 12 looks like animation drawn on twos; 60 is fully smooth. The video itself stays at 60 fps. */
  posesPerSecond: z.number().min(6).max(60).step(1),
  /** Images each frame flips through per second. 0 keeps one image in each frame. 3, 4 and 6 divide evenly into 12 poses per second. */
  flipRate: z.number().min(0).max(12).step(1),
  orbit: z.object({
    centerX: z.number().min(0).max(1).step(0.005),
    centerY: z.number().min(0).max(1).step(0.005),
    radiusX: z.number().min(0.1).max(0.6).step(0.005),
    radiusY: z.number().min(0.1).max(0.6).step(0.005),
    degreesPerSecond: z.number().min(60).max(300).step(5),
    /** 0 keeps the ring flat; 1 gives it full perspective. */
    depth: z.number().min(0).max(1).step(0.05),
  }),
  /** The drawn ellipse. */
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
  /** Fainter copies of the drawn ellipse that follow it and shrink towards a point. */
  echo: z.object({
    enabled: z.boolean(),
    count: z.number().min(1).max(12).step(1),
    /** Seconds each copy runs behind the one before it. */
    delay: z.number().min(0).max(0.3).step(0.01),
    /** Size of each copy relative to the one before it, when the ellipse starts being drawn. Above 1, copies are larger. */
    scaleStart: z.number().min(0.3).max(1.5).step(0.01),
    /** The same when the ellipse is gone. The size moves from start to end the whole time in between. */
    scaleEnd: z.number().min(0.3).max(1.5).step(0.01),
    /** Opacity of each copy, relative to the one before it. */
    fade: z.number().min(0.1).max(1).step(0.05),
    /** The point the copies shrink towards. 0 to 1 spans the frame, and the point may lie outside it. */
    originX: z.number().min(-0.5).max(1.5).step(0.005),
    originY: z.number().min(-0.5).max(1.5).step(0.005),
  }),
  /** Blurs whatever moves, along its path. The cursors, the pen and its line always stay sharp. */
  motionBlur: z.object({
    enabled: z.boolean(),
    /** Length of the blur. 360 covers all the movement from one pose to the next, and 180 covers half of it. */
    shutterAngle: z.number().min(0).max(360).step(10),
    /** Moments blended into each pose. More is smoother and slower; too few shows separate copies. */
    samples: z.number().min(2).max(64).step(1),
  }),
  /** The images turning as 3D boxes to show the logos. */
  boxes: z.object({
    /** Pixels from the camera to the boxes. Near 1500 the perspective is strong, and from 10000 up it looks almost orthographic. */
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
    /** The path of the images, and the point the echoes shrink towards. */
    ring: z.boolean(),
    /** Handles on the preview to drag the ellipse with: its centre, width, height, speed and depth. Letting go saves to `orbit`. */
    ellipseHandles: z.boolean(),
  }),
  /** Shows the multiplayer cursors that draw the image frames. The pen and the hand always show. */
  showFrameCursors: z.boolean(),
})

const INK = '#1d1d1d'
const BLUE = '#3182ed'
const FONT = 'Inter, "Segoe UI", system-ui, sans-serif'

const box = (r: Rect) => ({ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h }) as const

type RevealProps = z.infer<typeof revealSchema>
type SceneProps = Omit<RevealProps, 'orbit' | 'imageCount' | 'customer'> & { orbit: Orbit; customer: Customer }

/** Holds every pose for a few frames, so the whole clip moves in steps while the video stays at full frame rate. */
export function Reveal(saved: RevealProps) {
  const { imageCount, customer: customerId, ...settings } = saved
  const customer: Customer = CUSTOMERS[customerId]
  const ellipse = useEllipseEditor('Reveal', saved)
  // Studio lets people type any number, so keep it whole and in range.
  const images = Math.min(10, Math.max(DRAWN, Math.round(imageCount)))
  const props: SceneProps = {
    ...settings,
    customer,
    customerName: settings.customerName || customer.name,
    orbit: { ...settings.orbit, ...ellipse.values, images, rowWidth: rowWidthFor(customer.logo) },
  }
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const hold = Math.max(1, Math.round(fps / props.posesPerSecond))
  const pose = Math.floor(frame / hold) * hold
  const { enabled, shutterAngle, samples } = props.motionBlur
  const count = enabled && shutterAngle > 0 ? samples : 1
  const shutter = (shutterAngle / 360) * hold
  return (
    <AbsoluteFill style={{ backgroundColor: '#fff' }}>
      <PreloadImages images={customer.images} />
      {/* Each layer is the scene at one moment while the shutter is open. These opacities give every layer equal weight. */}
      {Array.from({ length: count }, (_, i) => (
        <Sequence key={i} showInTimeline={false} style={count > 1 ? { opacity: 1 / (i + 1), isolation: 'isolate' } : undefined}>
          <Freeze frame={Math.max(0, pose + shutter * ((i + 0.5) / count - 0.5))}>
            <Scene {...props} pose={pose} />
          </Freeze>
        </Sequence>
      ))}
      <Freeze frame={pose}>
        <Cursors {...props} />
        <Guides
          settings={props.guides}
          orbit={props.orbit}
          echoOrigin={props.echo.enabled ? { x: props.echo.originX, y: props.echo.originY } : null}
          onDrag={ellipse.drag}
          onDrop={ellipse.drop}
        />
      </Freeze>
    </AbsoluteFill>
  )
}

function Scene({ customer, customerName, welcomeText, buildLogo, stage, imageRounding, flipRate, orbit, ink, echo, boxes, grid, pose }: SceneProps & { pose: number }) {
  const { fps } = useVideoConfig()
  // Half a millisecond absorbs rounding, so beats land on the same frame at any frame rate.
  const t = useCurrentFrame() / fps + 0.0005
  // Not blurred: pictures only change between poses, so two never blend, and the ink ends exactly at the sharp pen.
  const poseTime = pose / fps + 0.0005

  const showCustomer = t >= TURNED && t < T.lockupStart
  const turning = t >= T.turnStart && t < TURNED
  const frames = layoutFrames(t, orbit, stage)
  const pictures = pictureCount(customer.images)
  // Spreads the frames over all the pictures, so no two frames show the same one at the same time.
  const apart = Math.max(1, Math.floor(pictures / orbit.images))
  const imageOf = (k: number) => (k * apart + Math.floor(poseTime * flipRate + k / orbit.images)) % pictures

  /** The image stands on the bottom edge of its frame, so a frame that changes height covers or uncovers its top. */
  const pictureIn = ({ k, rect, picture }: (typeof frames)[number]) => (
    <div style={{ position: 'absolute', left: (rect.w - picture.w) / 2, bottom: 0, width: picture.w, height: picture.h }}>
      <CustomerImage images={customer.images} index={imageOf(k)} />
    </div>
  )

  return (
    <AbsoluteFill
      style={{ backgroundColor: '#fff', overflow: 'hidden', fontFamily: FONT }}
    >
      {grid.enabled && <Grid zoom={grid.zoom} />}
      {echo.enabled && <InkEchoes t={poseTime} orbit={orbit} ink={ink} echo={echo} />}
      <InkPath t={poseTime} orbit={orbit} ink={ink} />
      <Opening buildLogo={buildLogo} />
      {t >= T.lockupStart && <Finale t={t} logo={customer.logo} stage={stage} buildLogo={buildLogo} />}
      {showCustomer && <CustomerLogo logo={customer.logo} stage={stage} />}

      {turning && (
        <LogoBoxes
          cameraDistance={boxes.cameraDistance}
          boxes={frames.map((frame) => ({ k: frame.k, rect: frame.rect, turn: frame.turn, image: pictureIn(frame) }))}
          logos={[
            (box: number) => <CustomerLogo logo={customer.logo} stage={stage} listed={box === 0} />,
          ].map((logo) => (box: number) => (
            <AbsoluteFill style={{ backgroundColor: '#fff' }}>
              {grid.enabled && <Grid zoom={grid.zoom} />}
              {logo(box)}
            </AbsoluteFill>
          ))}
        />
      )}

      {t < T.turnStart && frames.map((frame) => {
        const { k, rect, z, radius, cover } = frame
        const progress = drawn(k, t, orbit)
        if (progress <= 0 || rect.h < 1) return null
        const filled = t >= T.fillStart + k * T.fillStagger
        const borderRadius = radius * imageRounding
        const size = { ...rect, w: rect.w * progress, h: rect.h * progress }
        return (
          <div key={k} style={{ ...box(size), zIndex: Math.round(z * 10) }}>
            {!filled && progress === 1 && (
              <div style={{ position: 'absolute', top: -28, left: 0, fontSize: 19, color: INK }}>Frame</div>
            )}
            <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#fff', borderRadius }}>
              {filled && pictureIn(frame)}
              {cover > 0 && welcomeText && <Welcome text={welcomeText.replaceAll('{customer}', customerName)} t={t} amount={cover} scale={rect.w / COVER.w} />}
            </div>
            {/* Only empty frames need an outline. */}
            {!filled && (
              <div style={{ position: 'absolute', inset: 0, borderRadius, boxShadow: `inset 0 0 0 ${progress < 1 ? 3 : 2}px ${progress < 1 ? BLUE : INK}` }} />
            )}
          </div>
        )
      })}
    </AbsoluteFill>
  )
}

/** The pen, the hand and the multiplayer cursors, above everything else and never blurred. */
function Cursors({ customerName, stage, orbit, hands, showFrameCursors }: SceneProps) {
  const { fps } = useVideoConfig()
  const t = useCurrentFrame() / fps + 0.0005
  const cursors = [
    { name: 'tldraw', color: BLUE },
    { name: customerName, color: '#1b6b47' },
    { name: customerName, color: '#9747ff' },
  ]

  return (
    <AbsoluteFill style={{ fontFamily: FONT }}>
      {cursors.map((c, i) => {
        if (!showFrameCursors && i !== 0 && i !== HAND) return null
        const own = showFrameCursors ? cursorAt(i, t, orbit) : penAt(t, orbit)
        const thrower = hands.throwImages && i === HAND ? throwingHandAt(t, orbit, stage) : null
        const p = thrower ?? (i === HAND ? handAt(t, orbit, showFrameCursors) : own)
        const shadow = p.tool === 'hand' && hands.shadow > 0 ? `drop-shadow(0 12px 9px rgba(0, 0, 0, ${hands.shadow}))` : undefined
        return (
          <div key={i} style={{ position: 'absolute', left: p.x, top: p.y, zIndex: 1000 }}>
            {p.tool !== 'frame' && <div style={{ filter: shadow }}><ToolIcon tool={p.tool} /></div>}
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

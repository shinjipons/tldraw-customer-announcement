import { Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame } from 'remotion'
import type { Logo } from './customers'
import { H, W, logoAlone, type Stage } from './layout'
import { Lockup } from './Lockup'

/**
 * What the images turn into. It keeps growing while it is on screen, so the clip never stands still.
 *
 * The scale keyframes are written out in full so they can be edited in Remotion Studio.
 * Keep the scale at 1 or below while the images turn, or its edges will be cut off.
 * Each turning image draws its own copy, so only one of them is `listed` in the timeline.
 */
export function CustomerLogo({ logo, stage, listed = true }: { logo: Logo; stage: Stage; listed?: boolean }) {
  const frame = useCurrentFrame()
  const { x, y, w, h } = logoAlone(logo)
  return (
    <Interactive.Div
      name="Customer logo"
      showInTimeline={listed}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: W,
        height: H,
        zIndex: 10,
        // Some logo files have a solid white background. This lets the grid show through it.
        mixBlendMode: 'multiply',
        scale: interpolate(frame, [275, 410], [0.88, 1], {
          easing: Easing.bezier(0.45, 0, 0.55, 1),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
      }}
    >
      {stage === 'lockup' ? (
        <Lockup logo={logo} />
      ) : (
        <Img src={staticFile(logo.src)} style={{ position: 'absolute', left: x, top: y, width: w, height: h }} />
      )}
    </Interactive.Div>
  )
}

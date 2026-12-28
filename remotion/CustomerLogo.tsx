import { Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame } from 'remotion'
import { CUSTOMER, H, W, type Stage } from './layout'
import { Lockup } from './Lockup'

/**
 * What the images turn into. It keeps growing while it is on screen, so the clip never stands still.
 *
 * The scale keyframes are written out in full so they can be edited in Remotion Studio.
 * Keep the scale at 1 or below while the images turn, or its edges will be cut off.
 * Each turning image draws its own copy, so only one of them is `listed` in the timeline.
 */
export function CustomerLogo({ stage, listed = true }: { stage: Stage; listed?: boolean }) {
  const frame = useCurrentFrame()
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
        // The logo file has a solid white background. This lets the grid show through it.
        mixBlendMode: 'multiply',
        scale: interpolate(frame, [318, 414], [0.88, 1], {
          easing: Easing.bezier(0.87, 0, 0.13, 1),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
      }}
    >
      {stage === 'lockup' ? (
        <Lockup />
      ) : (
        <Img src={staticFile('the-onion.png')} style={{ position: 'absolute', left: CUSTOMER.x, top: CUSTOMER.y, width: CUSTOMER.w, height: CUSTOMER.h }} />
      )}
    </Interactive.Div>
  )
}

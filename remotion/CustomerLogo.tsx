import { Easing, Img, Interactive, interpolate, staticFile, useCurrentFrame } from 'remotion'
import { CUSTOMER, H, W, type Stage } from './layout'
import { Lockup } from './Lockup'

/**
 * What the images uncover. It keeps growing while it is on screen, so the clip never stands still.
 *
 * The scale keyframes are written out in full so they can be edited in Remotion Studio.
 * Keep the scale at 1 or below while the images cover it, or its edges will show.
 */
export function CustomerLogo({ stage }: { stage: Stage }) {
  const frame = useCurrentFrame()
  return (
    <Interactive.Div
      name="Customer logo"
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

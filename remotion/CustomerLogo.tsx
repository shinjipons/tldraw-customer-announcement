import { Easing, Img, Interactive, interpolate, useCurrentFrame } from 'remotion'
import { fileUrl, type Logo } from './customers'
import { logoAlone } from './layout'
import type { Shot } from './shots'

/**
 * What the images turn into. It grows until Finale takes over at its full size.
 *
 * The scale keyframes are written out in full so they can be edited in Remotion Studio.
 * Keep the scale at 1 or below while the images turn, or its edges will be cut off.
 * Each turning image draws its own copy, so only one of them is `listed` in the timeline.
 */
export function CustomerLogo({ logo, shot, listed = true }: { logo: Logo; shot: Shot; listed?: boolean }) {
  const frame = useCurrentFrame()
  const { x, y, w, h } = logoAlone(logo, shot)
  return (
    <Interactive.Div
      name="Customer logo"
      showInTimeline={listed}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: shot.w,
        height: shot.h,
        zIndex: 10,
        // Grows from its own centre.
        transformOrigin: `50% ${shot.h / 2 - (shot.lift ?? 0)}px`,
        // Some logo files have a solid white background. This lets the grid show through it.
        mixBlendMode: 'multiply',
        scale: interpolate(frame, [259, 350], [0.88, 1], {
          easing: Easing.bezier(0.45, 0, 0.55, 1),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
      }}
    >
      <Img src={fileUrl(logo.src)} style={{ filter: logo.inBlack ? 'brightness(0)' : undefined, position: 'absolute', left: x, top: y, width: w, height: h }} />
    </Interactive.Div>
  )
}

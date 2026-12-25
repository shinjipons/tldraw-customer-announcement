import { Easing, Interactive, interpolate, useCurrentFrame } from 'remotion'
import { SEMICOLON, TILE, WORDMARK } from './logoPaths'

/**
 * The semicolon tile starts alone in the centre, then moves to its place in the logo while the
 * wordmark slides out from behind it.
 *
 * Every animated value here is written out in full so it can be edited in Remotion Studio.
 * Constants, maths or loops would make Studio show the value as read-only.
 * Keyframes are frame numbers at 60 fps. The first frame has to match the last frame of
 * TldrawEnding for the clip to loop.
 */
export function Opening() {
  const frame = useCurrentFrame()
  return (
    <Interactive.Div
      name="Logo scale"
      durationInFrames={195}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        zIndex: 10,
        // Shrinks as the wordmark slides out, makes room for the ring, then swells to meet the image that covers it.
        scale: interpolate(frame, [0, 40, 130, 195], [1.6, 1, 0.8, 1.25], {
          easing: [Easing.bezier(0.87, 0, 0.13, 1), Easing.bezier(0.87, 0, 0.13, 1), Easing.bezier(0.87, 0, 0.13, 1)],
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
      }}
    >
      <Interactive.Div
        name="Logo position"
        durationInFrames={195}
        style={{
          position: 'absolute',
          left: 630,
          top: 454,
          width: 660,
          height: 171,
          zIndex: 10,
          translate: interpolate(frame, [20, 45], ['249.11px 0px', '0px 0px'], {
            easing: Easing.bezier(0.333, 1.433, 0.667, 1),
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }),
        }}
      >
        {/* Hides whatever part of the wordmark is still left of the tile's centre. */}
        <div style={{ position: 'absolute', left: 80.89, top: 0, width: 660, height: 171, clipPath: 'inset(-1000px -2000px -1000px 0px)' }}>
          <Interactive.Div
            name="Wordmark"
            style={{
              position: 'absolute',
              left: -80.89,
              top: 0,
              width: 660,
              height: 171,
              translate: interpolate(frame, [23, 47], ['-578.2px 0px', '0px 0px'], {
                easing: Easing.bezier(0.333, 1.367, 0.667, 1),
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }),
            }}
          >
            <svg viewBox="0 0 933.33 241.82" width={660} height={171} style={{ display: 'block', overflow: 'visible' }}>
              <path d={WORDMARK} />
            </svg>
          </Interactive.Div>
        </div>
        <Interactive.Div
          name="Semicolon tile"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 161.78,
            height: 170.51,
          }}
        >
          <svg viewBox="0 0 228.773 241.12" width={161.78} height={170.51} style={{ position: 'absolute', overflow: 'visible' }}>
            <path d={TILE} />
          </svg>
          <svg viewBox="0 0 228.773 241.12" width={161.78} height={170.51} style={{ position: 'absolute', overflow: 'visible' }}>
            <path d={SEMICOLON} fill="#fff" />
          </svg>
        </Interactive.Div>
      </Interactive.Div>
    </Interactive.Div>
  )
}

import { Easing, Interactive, interpolate, useCurrentFrame } from 'remotion'
import { SEMICOLON, TILE, WORDMARK } from './logoPaths'

/**
 * The semicolon tile waits alone in the centre, is pressed like a button, and springs back
 * to its place in the logo while the wordmark slides out from behind it.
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
        name="Semicolon button"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 161.78,
          height: 170.51,
          scale: interpolate(frame, [8, 17, 20, 45], [1.2, 0.95, 0.78, 1], {
            easing: [
              Easing.bezier(0.5, 0, 0.9, 0.6),
              Easing.linear,
              Easing.bezier(0.333, 2.333, 0.667, 1)
            ],
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            outputType: 'scale'
          })
        }}
      >
        <svg viewBox="0 0 228.773 241.12" width={161.78} height={170.51} style={{ position: 'absolute', overflow: 'visible' }}>
          <path d={TILE} />
        </svg>
        <Interactive.Div
          name="Semicolon"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 161.78,
            height: 170.51,
            scale: interpolate(frame, [8, 17, 20, 45], [1, 0.84, 0.84, 1], {
              easing: [Easing.bezier(0.5, 0, 0.9, 0.6), Easing.linear, Easing.bezier(0.333, 2.333, 0.667, 1)],
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          <svg viewBox="0 0 228.773 241.12" width={161.78} height={170.51} style={{ position: 'absolute', overflow: 'visible' }}>
            <path d={SEMICOLON} fill="#fff" />
          </svg>
        </Interactive.Div>
      </Interactive.Div>
    </Interactive.Div>
  )
}

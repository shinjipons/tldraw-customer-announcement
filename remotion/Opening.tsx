import { Easing, Freeze, Interactive, interpolate, useCurrentFrame } from 'remotion'
import { LETTERS, SEMICOLON, TILE } from './logoPaths'

/**
 * The semicolon tile starts alone in the centre. The whole logo then slides to the left while the
 * letters rise into place, one after another. With `buildLogo` off, the finished logo is there from the start.
 *
 * Every animated value here is written out in full so it can be edited in Remotion Studio.
 * Constants, maths or loops would make Studio show the value as read-only.
 * Keyframes are frame numbers at 60 fps. The first frame has to match the last frame of
 * Finale for the clip to loop.
 */
export function Opening({ buildLogo }: { buildLogo: boolean }) {
  const frame = useCurrentFrame()
  return (
    <Interactive.Div
      name="Logo scale"
      durationInFrames={168}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        zIndex: 10,
        // Makes room for the ring, then swells to meet the image that covers it.
        scale: interpolate(frame, [28, 121, 168], [1, 0.8, 1.25], {
          easing: [Easing.bezier(0.87, 0, 0.13, 1), Easing.bezier(0.87, 0, 0.13, 1)],
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
      }}
    >
      {/* Frame 60 is after the last keyframe in here, so everything is in its final place. */}
      <Freeze frame={60} active={!buildLogo}>
        <Wordmark />
      </Freeze>
    </Interactive.Div>
  )
}

/** The tile and the letters, moving into place. Reads the frame itself, so that Freeze can hold it still. */
function Wordmark() {
  const frame = useCurrentFrame()
  return (
    <Interactive.Div
      name="Logo position"
      durationInFrames={168}
      style={{
        position: 'absolute',
        left: 630,
        top: 454,
        width: 660,
        height: 171,
        zIndex: 10,
        translate: interpolate(frame, [7, 45], ['249.11px 0px', '0px 0px'], {
          easing: Easing.bezier(0.6, 0, 0.2, 1),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
      }}
    >
      {/* Hides the letters while they are still below the line they stand on. */}
      <div style={{ position: 'absolute', inset: 0, clipPath: 'inset(-1000px -1000px 23px -1000px)' }}>
        <Interactive.Div
          name="Letter t"
          style={{
            position: 'absolute',
            inset: 0,
            translate: interpolate(frame, [9, 27], ['0px 122px', '0px 0px'], {
              easing: Easing.bezier(0.333, 1.367, 0.667, 1),
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          <Letter d={LETTERS.t} />
        </Interactive.Div>
        <Interactive.Div
          name="Letter l"
          style={{
            position: 'absolute',
            inset: 0,
            translate: interpolate(frame, [14, 32], ['0px 122px', '0px 0px'], {
              easing: Easing.bezier(0.333, 1.367, 0.667, 1),
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          <Letter d={LETTERS.l} />
        </Interactive.Div>
        <Interactive.Div
          name="Letter d"
          style={{
            position: 'absolute',
            inset: 0,
            translate: interpolate(frame, [19, 37], ['0px 122px', '0px 0px'], {
              easing: Easing.bezier(0.333, 1.367, 0.667, 1),
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          <Letter d={LETTERS.d} />
        </Interactive.Div>
        <Interactive.Div
          name="Letter r"
          style={{
            position: 'absolute',
            inset: 0,
            translate: interpolate(frame, [24, 42], ['0px 122px', '0px 0px'], {
              easing: Easing.bezier(0.333, 1.367, 0.667, 1),
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          <Letter d={LETTERS.r} />
        </Interactive.Div>
        <Interactive.Div
          name="Letter a"
          style={{
            position: 'absolute',
            inset: 0,
            translate: interpolate(frame, [29, 47], ['0px 122px', '0px 0px'], {
              easing: Easing.bezier(0.333, 1.367, 0.667, 1),
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          <Letter d={LETTERS.a} />
        </Interactive.Div>
        <Interactive.Div
          name="Letter w"
          style={{
            position: 'absolute',
            inset: 0,
            translate: interpolate(frame, [34, 52], ['0px 122px', '0px 0px'], {
              easing: Easing.bezier(0.333, 1.367, 0.667, 1),
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          <Letter d={LETTERS.w} />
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
  )
}

function Letter({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 933.33 241.82" width={660} height={171} style={{ display: 'block', overflow: 'visible' }}>
      <path d={d} />
    </svg>
  )
}

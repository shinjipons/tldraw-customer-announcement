import { Easing, Interactive, interpolate, useCurrentFrame } from 'remotion'
import { loadFont } from '@remotion/google-fonts/Archivo'

/** The headline typeface on tldraw.dev. */
const { fontFamily } = loadFont('normal', { weights: ['600'], subsets: ['latin'] })

const LETTERS = [...'welcomes']

/** All in frames at 60 fps. Multiples of 5 line up with the 12 poses per second. */
const APPEAR_START = 200
const APPEAR_EVERY = 5
const BLINK_START = 240
/** How long each letter stays transparent. The next one starts as it returns, so only one is ever missing. */
const BLINK_LENGTH = 10

/** Both passes run from the last letter to the first, and switch with no fade. */
function isVisible(index: number, frame: number) {
  const fromEnd = LETTERS.length - 1 - index
  const appears = APPEAR_START + fromEnd * APPEAR_EVERY
  const blinks = BLINK_START + fromEnd * BLINK_LENGTH
  return frame >= appears && !(frame >= blinks && frame < blinks + BLINK_LENGTH)
}

/**
 * "welcomes" appears letter by letter at the right edge, then crosses to the left at a steady speed and leaves
 * the screen. On the way, one letter at a time blinks. Letters keep their space while hidden.
 *
 * The translate keyframes are written out in full so they can be edited in Remotion Studio.
 */
export function Welcome() {
  const frame = useCurrentFrame()
  return (
    <Interactive.Div
      name="Welcomes"
      style={{
        position: 'absolute',
        left: 0,
        top: 440,
        height: 200,
        // Above the images and below the cursors.
        zIndex: 900,
        display: 'flex',
        alignItems: 'center',
        whiteSpace: 'nowrap',
        fontFamily,
        fontWeight: 600,
        fontSize: 140,
        letterSpacing: '-0.03em',
        color: '#000',
        translate: interpolate(frame, [235, 350], ['1240px 0px', '0px 0px'], {
          easing: Easing.linear,
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          outputType: 'translate'
        })
      }}
      hidden
    >
      {LETTERS.map((letter, i) => (
        <span key={i} style={{ visibility: isVisible(i, frame) ? 'visible' : 'hidden' }}>
          {letter}
        </span>
      ))}
    </Interactive.Div>
  )
}

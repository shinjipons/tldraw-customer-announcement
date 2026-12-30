import { Easing, Interactive } from 'remotion'
import { loadFont } from '@remotion/google-fonts/Archivo'
import { ramp, type Size } from './layout'
import { T } from './timeline'

/** The headline typeface on tldraw.dev. */
const { fontFamily } = loadFont('normal', { weights: ['600'], subsets: ['latin'] })

/** Relative to the width of the large frame. */
const PADDING = 0.065
const LARGEST = 0.19
/** Average width of a letter in this typeface, relative to the font size. Rounded up, so long names stay inside. */
const LETTER = 0.5

/**
 * The welcome message inside the large frame. It is part of the frame: it grows, drifts and shrinks with it.
 * `amount` runs from 0 on the ring to 1 at full size, and `scale` is the size of the frame relative to `cover`, its full size.
 */
export function Welcome({ text, t, amount, scale, cover }: { text: string; t: number; amount: number; scale: number; cover: Size }) {
  const padding = cover.w * PADDING
  const lines = text.split('\n')
  const longest = Math.max(1, ...lines.map((line) => line.length))
  const stagger = Math.min(T.welcomeStagger, T.welcomeSpread / Math.max(1, text.length - 1))
  /** Same easing as the letters of the tldraw wordmark in Opening.tsx. */
  const rise = (index: number) => {
    const start = T.welcomeStart + index * stagger
    return ramp(t, start, start + T.welcomeLength, Easing.bezier(0.333, 1.367, 0.667, 1))
  }
  const opacity = ramp(amount, 0.1, 0.45, (n) => n)
  return (
    <Interactive.Div name="Welcomes" style={{ position: 'absolute', inset: 0, opacity }}>
      {/* Darkens the image, most behind the text, so that white reads on any photo. */}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(rgba(0, 0, 0, 0.55) 35%, rgba(0, 0, 0, 0.1))' }} />
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: cover.w,
          height: cover.h,
          boxSizing: 'border-box',
          // At the top, clear of the hand that throws the frame.
          padding,
          transform: `scale(${scale})`,
          transformOrigin: '0 0',
          whiteSpace: 'pre',
          fontFamily,
          fontWeight: 600,
          fontSize: Math.min(cover.w * LARGEST, (cover.w - 2 * padding) / (longest * LETTER)),
          lineHeight: 1.05,
          letterSpacing: '-0.03em',
          color: '#fff',
        }}
      >
        {lines.map((line, i) => {
          const before = lines.slice(0, i).join('').length
          // Hides the letters while they are still below the line they stand on, or below their tails if they have any.
          const cut = /[gjpqy,;Q]/.test(line) ? 0 : 0.17
          return (
            <div key={i} style={{ clipPath: `inset(-1em -2em ${cut}em -1em)` }}>
              {[...line].map((letter, n) => (
                <span key={n} style={{ display: 'inline-block', transform: `translateY(${1.1 * (1 - rise(before + n))}em)` }}>
                  {letter}
                </span>
              ))}
            </div>
          )
        })}
      </div>
    </Interactive.Div>
  )
}

import { Easing, Interactive } from 'remotion'
import { HEADLINE } from './fonts'
import { ramp, type Size } from './layout'
import { T } from './timeline'

/** Relative to the width of the large frame. */
const PADDING = 0.065
const LARGEST = 0.19
/** Average width of a letter in this typeface, relative to the font size. Rounded up, so long names stay inside. */
const LETTER = 0.5
/** How far a letter slides into place, relative to the font size. About as far as the letters of the logo in Opening.tsx. */
const SLIDE = 0.1

/**
 * The welcome message inside the large frame. It is part of the frame: it grows, drifts and shrinks with it.
 * `amount` runs from 0 on the ring to 1 at full size, and `scale` is the size of the frame relative to `cover`, its full size.
 */
export function Welcome({ text, t, amount, scale, cover }: { text: string; t: number; amount: number; scale: number; cover: Size }) {
  const padding = cover.w * PADDING
  const lines = text.split('\n')
  const longest = Math.max(1, ...lines.map((line) => line.length))
  const stagger = Math.min(T.welcomeStagger, T.welcomeSpread / Math.max(1, text.length - 1))
  /** Like the letters of the logo in Opening.tsx, each appears at once, already moving, and slows down as it slides left into place. */
  const snap = (index: number) => {
    const start = T.welcomeStart + index * stagger
    const left = 1 - ramp(t, start, start + T.welcomeLength, Easing.bezier(0.33, 1, 0.68, 1))
    return { visibility: t < start ? 'hidden' : undefined, transform: `translateX(${SLIDE * left}em)` } as const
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
          fontFamily: HEADLINE,
          fontWeight: 600,
          fontSize: Math.min(cover.w * LARGEST, (cover.w - 2 * padding) / (longest * LETTER)),
          lineHeight: 1.05,
          letterSpacing: '-0.03em',
          color: '#fff',
        }}
      >
        {lines.map((line, i) => {
          const before = lines.slice(0, i).join('').length
          return (
            <div key={i}>
              {[...line].map((letter, n) => (
                <span key={n} style={{ display: 'inline-block', ...snap(before + n) }}>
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

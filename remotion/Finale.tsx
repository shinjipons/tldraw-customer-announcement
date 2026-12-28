import { Easing, Img, staticFile } from 'remotion'
import type { Logo } from './customers'
import { H, LOCKUP, TLDRAW, W, logoAlone, logoInLockup, mix, ramp, sideBySide, type Rect, type Stage } from './layout'
import { LETTERS, SEMICOLON, TILE } from './logoPaths'
import { T } from './timeline'

/** The tldraw logo file: its width, the centre of its tile, and the line its letters stand on. */
const FILE = { w: 933.33, tileX: 114.386, baseline: 209.3 }
/** How far a letter sinks to be completely below that line. */
const SINK = 172.5
const CROSS = { length: 62, stroke: 5 }

const smooth = Easing.bezier(0.6, 0, 0.2, 1)
const mixRect = (a: Rect, b: Rect, p: number): Rect => ({ x: mix(a.x, b.x, p), y: mix(a.y, b.y, p), w: mix(a.w, b.w, p), h: mix(a.h, b.h, p) })

/**
 * The end of the clip. The customer logo slides aside while a plus appears next to it and spins into a cross, and
 * tldraw comes out from behind the cross. After a moment side by side, everything folds back into the semicolon
 * tile in the centre, exactly where Opening starts, so the clip loops.
 *
 * With the stacked lockup, both logos and the cross are already there and only move into one row.
 */
export function Finale({ t, logo, stage }: { t: number; logo: Logo; stage: Stage }) {
  const stacked = stage === 'lockup'
  const end = sideBySide(logo)
  const aside = ramp(t, T.lockupStart, T.lockupStart + T.lockupLength, smooth)
  const leave = ramp(t, T.foldStart + T.foldDelay, T.foldStart + T.foldLength, smooth)
  // Grows very slightly while the logos are side by side, so the clip never stands still.
  const zoom = 1 + 0.025 * (ramp(t, T.lockupStart, T.foldStart, (n) => n) - leave)
  const zoomed = (r: Rect): Rect => ({ x: W / 2 + (r.x - W / 2) * zoom, y: H / 2 + (r.y - H / 2) * zoom, w: r.w * zoom, h: r.h * zoom })

  const customer = zoomed(mixRect(stacked ? logoInLockup(logo) : logoAlone(logo), end.customer, aside))
  /** Left edge of the artwork, which can start further in than the file does. */
  const artLeft = customer.x + (logo.art.x / logo.w) * customer.w
  const artRight = artLeft + (logo.art.w / logo.w) * customer.w

  // The plus travels with the customer logo, and then keeps its place while the logo goes behind it.
  const start = LOCKUP.cross
  const besideLogo = artLeft - end.gap - CROSS.length / 2
  const crossX = stacked ? mix(start.x + start.w / 2, besideLogo, aside) : besideLogo
  const crossY = stacked ? mix(start.y + start.h / 2, H / 2, aside) : H / 2
  const shrink = ramp(t, T.foldStart + 0.14, T.foldStart + 0.3, Easing.in(Easing.cubic))
  // The stacked cross is larger and thinner, so it changes size on the way.
  const crossLength = stacked ? mix(start.w * Math.SQRT2, CROSS.length, aside) : CROSS.length
  const crossStroke = stacked ? mix(3, CROSS.stroke, aside) : CROSS.stroke
  const crossSize = (stacked ? 1 : ramp(t, T.plusStart, T.plusStart + 0.16, Easing.out(Easing.back(1.6)))) * (1 - shrink)
  const crossTurn = (stacked ? 45 : 45 * ramp(t, T.crossTurn, T.crossTurn + 0.2, Easing.inOut(Easing.quad))) + 90 * shrink

  const hide = ramp(t, T.foldStart, T.foldStart + 0.2, Easing.in(Easing.cubic))
  const customerShift = -hide * (artRight - crossX)

  // From the lockup to the centre of the shot, where only its tile is left.
  const emerge = stacked ? 1 : ramp(t, T.tldrawOut, T.tldrawOut + 0.26, Easing.out(Easing.cubic))
  const inRow = zoomed(mixRect(stacked ? LOCKUP.tldraw : end.tldraw, end.tldraw, aside))
  const alone = { ...TLDRAW, x: W / 2 - (FILE.tileX * TLDRAW.w) / FILE.w }
  const tldraw = mixRect(inRow, alone, leave)
  const tldrawShift = (1 - emerge) * (crossX - tldraw.x)

  return (
    <>
      {hide < 1 && (
        // Some logo files have a solid white background. This lets the grid show through it.
        <div style={{ position: 'absolute', inset: 0, mixBlendMode: 'multiply', clipPath: hide > 0 ? `inset(0 0 0 ${crossX}px)` : undefined }}>
          <Img
            src={staticFile(logo.src)}
            style={{ position: 'absolute', left: customer.x + customerShift, top: customer.y, width: customer.w, height: customer.h }}
          />
        </div>
      )}
      {emerge > 0 && (
        // While it comes out, everything beyond the cross is hidden.
        <div style={{ position: 'absolute', inset: 0, clipPath: emerge < 1 ? `inset(0 ${W - crossX + CROSS.length / 2}px 0 0)` : undefined }}>
          <svg width={W} height={H} style={{ position: 'absolute' }}>
            <defs>
              <clipPath id="above-baseline">
                <rect x={-200} y={-200} width={FILE.w + 400} height={200 + FILE.baseline} />
              </clipPath>
            </defs>
            <g transform={`translate(${tldraw.x + tldrawShift} ${tldraw.y}) scale(${tldraw.w / FILE.w})`}>
              <path d={TILE} />
              <path d={SEMICOLON} fill="#fff" />
              <g clipPath="url(#above-baseline)">
                {Object.entries(LETTERS).map(([letter, d], i, all) => {
                  // The last letter goes first, the reverse of how they rise in the opening.
                  const from = T.foldStart + (all.length - 1 - i) * 0.03
                  return <path key={letter} d={d} transform={`translate(0 ${SINK * ramp(t, from, from + 0.2, Easing.in(Easing.quad))})`} />
                })}
              </g>
            </g>
          </svg>
        </div>
      )}
      {crossSize > 0 && (
        <svg width={W} height={H} style={{ position: 'absolute' }}>
          <path
            d={`M${-crossLength / 2} 0H${crossLength / 2}M0 ${-crossLength / 2}V${crossLength / 2}`}
            transform={`translate(${crossX} ${crossY}) rotate(${crossTurn}) scale(${crossSize})`}
            stroke="#000"
            strokeWidth={crossStroke}
          />
        </svg>
      )}
    </>
  )
}

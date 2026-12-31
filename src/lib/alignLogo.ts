import type { Logo } from '../../remotion/customers'
import { lockup } from '../../remotion/layout'
import { SHOTS } from '../../remotion/shots'
import { cleanPart, customerFor, type Part } from './customer'
import type { LogoShape } from './logoShapes'

/** The tldraw logo of remotion/logoPaths.ts, in the units of its artboard. The flat w gives the x-height and the baseline. */
const TLDRAW = { h: 242, tall: 40, xHeight: 82, baseline: 202.4 }

/** Puts the middle of the logo's box on the line halfway between the baseline and the x-height of tldraw. */
export const SHIFT_TO_TLDRAW = Math.round((((TLDRAW.xHeight + TLDRAW.baseline) / 2 - TLDRAW.h / 2) / TLDRAW.h) * 1000) / 1000

/** Where the balance is judged, because it is the shape that shows both logos side by side at their largest. */
const SHOT = SHOTS['16:9']

/**
 * The size at which a logo looks as large as tldraw beside it. Letters of equal height make a long name look larger,
 * and boxes of equal area make its letters too small, so this takes the middle of the two.
 */
function balancedSize({ art }: Logo, part: Part, letter: { height: number; low: boolean }, range: { min: number; max: number }) {
  const { tldraw: width, customer: space } = SHOT.lockup
  const tldraw = lockup({ src: '', w: 1, h: 1, art: { x: 0, y: 0, w: 1, h: 1 } }, SHOT).tldraw
  const byLetters = (((TLDRAW.baseline - (letter.low ? TLDRAW.xHeight : TLDRAW.tall)) / TLDRAW.h) * tldraw.h) / (letter.height * art.h)
  const byArea = Math.sqrt((width * tldraw.h) / (art.w * art.h))
  const fits = Math.min(space.w / (part.w * art.w), space.h / (part.h * art.h))
  const size = Math.sqrt(byLetters * byArea) / fits
  return Math.round(Math.min(range.max, Math.max(range.min, size)) * 100) / 100
}

/**
 * Bounds from the cap height of the first line down to the baseline of the last one, across the whole logo, with the
 * size and the shift that go with them. `top` and `bottom` are letters that show those heights. `low` means that the
 * name has neither capitals nor tall letters, so `top` only shows the x-height.
 */
export function alignTo(logo: Logo, top: LogoShape, bottom: LogoShape, low: boolean, range: { min: number; max: number }) {
  const part = { x: 0, y: top.y, w: 1, h: bottom.y + bottom.h - top.y }
  return { logoPart: cleanPart(part), logoSize: balancedSize(logo, part, { height: top.h, low }, range), logoShiftY: SHIFT_TO_TLDRAW }
}

/** How large both logos are side by side on 16:9, in pixels of the video, so an agent can compare them. */
export function sideBySide(customer: Parameters<typeof customerFor>[0], clip: Parameters<typeof customerFor>[1]) {
  const { logo } = customerFor(customer, clip)
  const { tldraw, customer: placed } = lockup(logo, SHOT)
  const scale = placed.w / logo.w
  const round = Math.round
  return {
    tldraw: { width: round(tldraw.w), height: round(tldraw.h), letterHeight: round(((TLDRAW.baseline - TLDRAW.tall) / TLDRAW.h) * tldraw.h) },
    customer: { width: round(logo.art.w * scale), height: round(logo.art.h * scale), boundsHeight: round((logo.part ?? logo.art).h * scale) },
  }
}

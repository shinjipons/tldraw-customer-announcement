import { RIPPLE } from '../../remotion/Grid'
import { DURATION, T } from '../../remotion/timeline'
import { turnTimes } from '../../remotion/layout'
import type { Options } from './options'

/** What the timeline can show the moments of: the options under Effects, by the names of their clips, and the sliders under Photos and Ink. */
export type Effect = 'showFrameCursors' | 'turnTogether' | 'grid' | 'gridRipple' | 'showInkAndPen' | 'buildLogo' | 'hands' | 'imageRounding' | 'blurBehindLargeImage' | 'ink'

/** Opening.tsx has the last letter of tldraw in place on this frame, at 60 a second. */
const LOGO_BUILT = 52 / 60

/** When an effect shows in the clip, from and to in seconds. For an effect that is off, when it would. */
export function timesOf(effect: Effect, { turnTogether }: Options): [from: number, to: number][] {
  switch (effect) {
    // From the first cursor coming in, 0.42 seconds before it draws, to the last one leaving, 0.06 seconds after it is done.
    case 'showFrameCursors':
      return [[Math.min(...T.drawStarts) - 0.42, Math.max(...T.drawStarts.map((start, k) => start + T.drawLengths[k])) + 0.06 + T.cursorsOut]]
    case 'turnTogether':
      return [[T.turnTogetherStart, T.turnTogetherStart + T.turnLength]]
    case 'grid':
      return [[0, DURATION]]
    case 'gridRipple': {
      const start = turnTimes({ turnTogether }).done - T.rippleLead
      return [[start, start + RIPPLE.length]]
    }
    case 'showInkAndPen':
      return [[T.cursorsIn, T.eraseStart + T.eraseLength]]
    // It also folds up at the end, and stays that way until the clip loops.
    case 'buildLogo':
      return [[0, LOGO_BUILT], [T.foldStart, DURATION]]
    // Until the ring is let go, the hand does the same without it.
    case 'hands':
      return [[T.handRelease, T.throwCover + T.cursorsOut]]
    // The photos are square before they start to move, and again in the row.
    case 'imageRounding':
      return [[T.orbitStart, T.gatherStart + T.gatherLength]]
    // While the large photo is in front.
    case 'blurBehindLargeImage':
      return [[T.coverIn, T.coverOut]]
    // The line itself, without the pen coming in.
    case 'ink':
      return [[T.pathStart, T.eraseStart + T.eraseLength]]
  }
}

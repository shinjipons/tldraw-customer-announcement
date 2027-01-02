import { RIPPLE } from '../../remotion/Grid'
import { swipeTimes } from '../../remotion/PhotoSwipe'
import { DURATION, T } from '../../remotion/timeline'
import { turnTimes } from '../../remotion/layout'
import { SHOTS, type Shape } from '../../remotion/shots'
import type { Options } from './options'

/** What the timeline can show the moments of: the options under Effects, by the names of their clips, and what is under Photos, Ink and Sounds. */
export type Effect = 'showFrameCursors' | 'swipePhotos' | 'turnTogether' | 'grid' | 'gridRipple' | 'showInkAndPen' | 'buildLogo' | 'hands' | 'imageRounding' | 'blurBehindLargeImage' | 'ink' | 'markerFilter' | 'stackClicks' | 'pad'

/** Opening.tsx has the whole tldraw logo in place on this frame, at 60 a second. */
const LOGO_BUILT = 45 / 60

/** The frames in which Reveal.tsx plays the three marker strokes, and the four clicks of the photos. */
const MARKERS = { from: 59, to: 112 }
const CLICKS = { from: 235, to: 265 }
/** The frames in which its pad can be heard. */
const PAD = { from: 23, to: 407 }

/** When an effect shows in the clip, or is heard, from and to in seconds. For an effect that is off, when it would. The sounds are those of `shape`. */
export function timesOf(effect: Effect, { turnTogether }: Options, shape: Shape): [from: number, to: number][] {
  switch (effect) {
    // From the first cursor coming in, 0.42 seconds before it draws, to the last one leaving, 0.06 seconds after it is done.
    case 'showFrameCursors':
      return [[Math.min(...T.drawStarts) - 0.42, Math.max(...T.drawStarts.map((start, k) => start + T.drawLengths[k])) + 0.06 + T.cursorsOut]]
    // Into the drawn frames, and out of the row.
    case 'swipePhotos': {
      const { start, done } = turnTimes({ turnTogether })
      return [swipeTimes(), [start, done]]
    }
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
    case 'markerFilter':
      return [[MARKERS.from / 60, MARKERS.to / 60]]
    case 'pad':
      return [[PAD.from / 60, PAD.to / 60]]
    case 'stackClicks': {
      const { landsLater } = SHOTS[shape]
      return [[(CLICKS.from + landsLater[0]) / 60, (CLICKS.to + landsLater[3]) / 60]]
    }
  }
}

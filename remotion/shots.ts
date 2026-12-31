interface Size {
  w: number
  h: number
}

/** One shape of the video, and how the clip is arranged in it. Sizes are in pixels. */
export interface Shot extends Size {
  /** Size of the tldraw logo while it is alone, where 1 is 660 pixels wide. */
  tldraw: number
  /** The ring keeps the settings of the ellipse, with its radii multiplied by these. */
  ring: { x: number; y: number }
  /** Size of the images on the ring, compared with 16:9. */
  images: number
  /** The large image that hides the tldraw logo. */
  cover: Size
  /** How fast the large image drifts to the right, in pixels per second. Much faster, and the tldraw logo shows past its edges before it is swapped out. */
  drift: number
  /** Space for the customer logo on its own. The row of images is just wider than the logo. */
  customer: Size
  /** Height of the images in the row, tall enough to hide everything behind it. */
  rowHeight: number
  /** How far before its place in the row an image leaves the ellipse to drop in. */
  dropAhead: number
  /** How many frames later than in 16:9 each of the four images lands, or earlier below 0, so the clicks in Reveal.tsx play on time. */
  landsLater: [number, number, number, number]
  /** How far above the centre of the shot the row of images stacks, and everything after it happens: the customer logo, and both logos together. */
  lift?: number
  /** The two logos together, with the cross between them in the exact centre, or above it by `lift`. */
  lockup: {
    /** tldraw above the customer, instead of to its left. */
    stacked: boolean
    /** Width of the tldraw logo. */
    tldraw: number
    /** Space for the customer logo. */
    customer: Size
    /** From the cross to each logo. */
    gap: number
    /** Length of the lines of the cross. */
    cross: number
  }
}

export const SHAPES = ['16:9', '1.91:1', '4:3', '1:1', '4:5', '9:16'] as const
export type Shape = (typeof SHAPES)[number]

export const SHOTS: Record<Shape, Shot> = {
  '16:9': {
    w: 1920,
    h: 1080,
    tldraw: 1,
    ring: { x: 1, y: 1 },
    images: 1,
    cover: { w: 1224, h: 736 },
    drift: 140,
    customer: { w: 1240, h: 380 },
    rowHeight: 460,
    dropAhead: 140,
    landsLater: [0, 0, 0, 0],
    lockup: { stacked: false, tldraw: 560, customer: { w: 620, h: 165 }, gap: 78, cross: 62 },
  },
  // Exported at 1200 x 628. Arranged in the same height as the others, so that all the sizes compare.
  '1.91:1': {
    w: 2064,
    h: 1080,
    tldraw: 1,
    ring: { x: 0.96, y: 1 },
    images: 1,
    cover: { w: 1300, h: 736 },
    drift: 145,
    customer: { w: 1240, h: 380 },
    rowHeight: 460,
    dropAhead: 140,
    landsLater: [0, 0, 0, 0],
    lockup: { stacked: false, tldraw: 580, customer: { w: 640, h: 170 }, gap: 80, cross: 64 },
  },
  '4:3': {
    w: 1440,
    h: 1080,
    tldraw: 0.92,
    ring: { x: 0.96, y: 1.16 },
    images: 0.95,
    cover: { w: 1040, h: 760 },
    drift: 115,
    customer: { w: 1010, h: 380 },
    rowHeight: 480,
    dropAhead: 105,
    landsLater: [3, 3, 2, 1],
    lockup: { stacked: false, tldraw: 465, customer: { w: 515, h: 137 }, gap: 64, cross: 52 },
  },
  '1:1': {
    w: 1080,
    h: 1080,
    tldraw: 0.85,
    ring: { x: 0.92, y: 1.36 },
    images: 0.82,
    cover: { w: 860, h: 800 },
    drift: 95,
    customer: { w: 776, h: 380 },
    rowHeight: 520,
    dropAhead: 55,
    landsLater: [7, 6, 4, 1],
    lockup: { stacked: true, tldraw: 600, customer: { w: 700, h: 200 }, gap: 84, cross: 66 },
  },
  '4:5': {
    w: 1080,
    h: 1350,
    tldraw: 0.88,
    ring: { x: 0.92, y: 1.2 },
    images: 0.88,
    cover: { w: 860, h: 960 },
    drift: 95,
    customer: { w: 760, h: 400 },
    rowHeight: 600,
    dropAhead: 45,
    landsLater: [8, 7, 5, 0],
    lockup: { stacked: true, tldraw: 630, customer: { w: 740, h: 215 }, gap: 92, cross: 70 },
  },
  '9:16': {
    w: 1080,
    h: 1920,
    tldraw: 0.9,
    ring: { x: 0.92, y: 1 },
    images: 0.92,
    cover: { w: 860, h: 1240 },
    drift: 95,
    customer: { w: 740, h: 420 },
    rowHeight: 720,
    dropAhead: 15,
    landsLater: [4, 4, 2, -2],
    // The middle of what Instagram leaves uncovered: see InstagramZones.tsx.
    lift: 202,
    lockup: { stacked: true, tldraw: 660, customer: { w: 770, h: 230 }, gap: 104, cross: 76 },
  },
}

/** Every beat after the opening, in seconds. The opening keeps its own keyframes in Opening.tsx. */
export const DURATION = 8

export const T = {
  cursorsIn: 0.43,
  /** The tldraw cursor inks the ellipse in one stroke. */
  pathStart: 0.67,
  pathLength: 0.69,
  /** Then the pen spins once in the fingers, from frame 82, before its cursor draws a frame. */
  twirlLength: 0.255,
  /** The customer cursors draw their frames just after the ink has passed, and tldraw draws its own after the twirl, from frame 97. */
  drawStarts: [1.615, 0.99, 1.33],
  /** The tldraw cursor is quick, because the images appear as soon as it is done. */
  drawLengths: [0.245, 0.36, 0.36],
  cursorsOut: 0.45,

  /** A customer cursor lands on its frame, turns into the hand, and pushes the ring into its spin. */
  handIn: 1.3,
  handGrab: 1.7,
  handRelease: 2.1,
  /** When the hand throws images, it holds on until here and flings its frame over tldraw. */
  throwCover: 2.42,

  orbitStart: 1.83,
  orbitRamp: 0.4,
  /** The flat ellipse tips into 3D over this long, from orbitStart. */
  tipLength: 0.6,
  fillStart: 1.83,
  fillStagger: 0.05,
  /**
   * With swipePhotos on, blocks of colour sweep each photo into its frame instead: one start for each drawn frame, and how long each takes.
   * The second frame goes first, because it has to be done before welcomeStart. None can start before its frame is drawn.
   */
  swipeStarts: [1.94, 1.74, 1.84],
  swipeLength: 0.6,

  /** One frame swings in front of tldraw, hides it, shows the welcome message, and swings back while the first image leaves for the row. */
  coverIn: 2.2,
  coverFull: 2.57,
  /** Opening.tsx ends here too: 168 frames. */
  hideTldraw: 2.8,
  coverHoldEnd: 3.4,
  coverOut: 3.65,

  /** The letters of the message snap into place one after another, as fast as those of the logo in Opening.tsx. */
  welcomeStart: 2.35,
  welcomeStagger: 0.05,
  /** The last letter starts no later than this after the first. */
  welcomeSpread: 0.35,
  welcomeLength: 10 / 60,

  /** Any other frames burst out from behind it while it is at full size. */
  spawnStart: 2.57,
  spawnStagger: 0.08,
  /** The last one appears no later than this after the first. */
  spawnSpread: 0.2,
  spawnLength: 0.4,
  /** From spawnStart, the frames already on the ring take this long to make room. */
  settleLength: 0.5,

  /** From frame 141, the ink's tail chases its head around the loop until the line is gone. */
  eraseStart: 2.35,
  eraseLength: 0.6,

  /** The ring speeds up and whips its frames along the ellipse. One by one, each drops into the row as it passes above its place, from left to right. */
  gatherStart: 3.55,
  /** From the ring speeding up to the last frame leaving the ellipse. Its drop then takes less than 0.1 seconds. */
  gatherLength: 0.7,
  /** Each frame takes the shape of its place in the row over this long, up to its landing. */
  shapeLength: 0.2,

  /** The images turn like 3D boxes, or are swept away with swipePhotos on, from left to right, and show the customer logo on their next side. The first is barely turning when the last image lands, on frame 259. */
  turnStart: 4.23,
  /** From the first box starting to turn to the last one starting. */
  turnSpread: 0.36,
  /** With turnTogether on, they all start here instead, just after the last image has landed. */
  turnTogetherStart: 4.42,
  turnLength: 0.56,
  /** The ripple in the grid starts this long before the whole customer logo has been revealed. */
  rippleLead: 0.3,

  /** The customer logo slides aside to make a row with tldraw. */
  lockupStart: 5.8,
  lockupLength: 0.5,
  /** A plus pops up in the centre once the logo has made room, waits a moment, and turns into a cross. */
  plusStart: 6.12,
  crossTurn: 6.38,
  crossTurnLength: 0.24,
  /** tldraw appears at once, already moving, and slows down as it slides left into place. */
  tldrawOut: 6.45,
  tldrawLength: 0.45,
  /** The customer logo leaves the way tldraw came: it speeds up to the left, then is gone at once. It has to be gone before tldraw moves far. */
  customerOut: 7.17,
  customerOutLength: 0.28,
  /** Everything folds back into the semicolon tile. The tile then holds still for the last 0.25 seconds. */
  foldStart: 7.25,
  foldLength: 0.5,
  /** With buildLogo on, the letters leave one after another, each over this long. */
  letterStagger: 0.04,
  letterLength: 0.12,
  /** tldraw waits this long before it moves, so its letters never cross the customer logo. */
  foldDelay: 0.15,
} as const

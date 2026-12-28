/** Every beat after the opening, in seconds. The opening keeps its own keyframes in Opening.tsx. */
export const DURATION = 8

export const T = {
  cursorsIn: 0.43,
  /** The tldraw cursor inks the ellipse in one stroke. */
  pathStart: 0.67,
  pathLength: 0.72,
  /** Each frame is drawn just after the ink has passed: tldraw, then the two customer cursors. */
  drawStarts: [1.45, 0.99, 1.33],
  drawLength: 0.36,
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

  /** One frame swings in front of tldraw, hides it, shows the welcome message, and swings back while the first image leaves for the row. */
  coverIn: 2.2,
  coverFull: 2.57,
  /** Opening.tsx ends here too: 168 frames. */
  hideTldraw: 2.8,
  coverHoldEnd: 3.4,
  coverOut: 3.65,

  /** The letters of the message rise into place one after another, like the tldraw wordmark. */
  welcomeStart: 2.35,
  welcomeStagger: 0.05,
  /** The last letter starts no later than this after the first. */
  welcomeSpread: 0.35,
  welcomeLength: 0.3,

  /** Any other frames burst out from behind it while it is at full size. */
  spawnStart: 2.57,
  spawnStagger: 0.08,
  /** The last one appears no later than this after the first. */
  spawnSpread: 0.2,
  spawnLength: 0.4,
  /** From spawnStart, the frames already on the ring take this long to make room. */
  settleLength: 0.5,

  /** The ink's tail chases its head around the loop until the line is gone. */
  eraseStart: 2.95,
  eraseLength: 0.6,

  /** Frames leave the ring one by one, in travel order, and stack from left to right in the centre. */
  gatherStart: 3.55,
  gatherLength: 1.02,
  /** The ring speeds up over this long as it starts to empty. */
  gatherRamp: 0.2,
  /** Time each frame takes from leaving the ring to landing in the row. */
  hopLength: 0.3,

  /** The images turn like 3D boxes, from left to right, and show the customer logo on their next side. */
  turnStart: 4.48,
  /** From the first box starting to turn to the last one starting. */
  turnSpread: 0.36,
  turnLength: 0.56,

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
  /** Everything folds back into the semicolon tile. The tile then holds still for the last 0.25 seconds. */
  foldStart: 7.25,
  foldLength: 0.5,
  /** tldraw waits this long before it moves, so its letters never cross the customer logo. */
  foldDelay: 0.15,
} as const

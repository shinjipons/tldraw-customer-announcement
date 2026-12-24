/** Every beat after the opening, in seconds. The opening keeps its own keyframes in Opening.tsx. */
export const DURATION = 8

export const T = {
  cursorsIn: 0.58,
  /** The tldraw cursor inks the ellipse in one stroke. */
  pathStart: 0.82,
  pathLength: 0.72,
  /** Each frame is drawn just after the ink has passed: tldraw, then the two customer cursors. */
  drawStarts: [1.6, 1.14, 1.48],
  drawLength: 0.36,
  cursorsOut: 0.45,

  /** A customer cursor lands on its frame, turns into the hand, and pushes the ring into its spin. */
  handIn: 1.45,
  handGrab: 1.85,
  handRelease: 2.4,

  orbitStart: 1.98,
  orbitRamp: 0.4,
  fillStart: 1.98,
  fillStagger: 0.05,

  /** One frame swings in front of tldraw, hides it, and swings back. */
  coverIn: 2.5,
  coverFull: 2.93,
  /** Opening.tsx ends here too: 195 frames. */
  hideTldraw: 3.25,
  coverHoldEnd: 3.31,
  coverOut: 3.62,

  /** Any other frames burst out from behind it while it is at full size. */
  spawnStart: 2.93,
  spawnStagger: 0.1,
  spawnLength: 0.48,

  /** The ink's tail chases its head around the loop until the line is gone. */
  eraseStart: 2.93,
  eraseLength: 0.72,

  /** The ring opens at the top and unrolls into the row of bars. */
  gatherStart: 3.65,
  gatherLength: 0.68,
  showCustomer: 4.37,

  dropStart: 4.4,
  dropStagger: 0.06,
  dropLength: 0.28,

  riseStart: 6.42,
  riseStagger: 0.012,
  riseLength: 0.24,
  swapBack: 6.73,

  closeStart: 6.76,
  closeStagger: 0.03,
  closeLength: 0.23,

  /** The wordmark folds back behind the tile, which returns to the centre for the next press. */
  tuckStart: 7.66,
  tuckLength: 0.32,
} as const

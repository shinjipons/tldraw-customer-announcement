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
  handRelease: 2.25,
  /** When the hand throws images, it holds on until here and flings its frame over tldraw. */
  throwCover: 2.57,

  orbitStart: 1.98,
  orbitRamp: 0.4,
  /** The flat ellipse tips into 3D over this long, from orbitStart. */
  tipLength: 0.6,
  fillStart: 1.98,
  fillStagger: 0.05,

  /** One frame swings in front of tldraw, hides it, and swings back. */
  coverIn: 2.35,
  coverFull: 2.72,
  /** Opening.tsx ends here too: 177 frames. */
  hideTldraw: 2.95,
  coverHoldEnd: 2.97,
  coverOut: 3.22,

  /** Any other frames burst out from behind it while it is at full size. */
  spawnStart: 2.72,
  spawnStagger: 0.08,
  /** The last one appears no later than this after the first. */
  spawnSpread: 0.2,
  spawnLength: 0.4,

  /** The ink's tail chases its head around the loop until the line is gone. */
  eraseStart: 2.87,
  eraseLength: 0.6,

  /** Frames leave the ring one by one, in travel order, and stack from left to right in the centre. */
  gatherStart: 3.47,
  gatherLength: 1.02,
  /** The ring speeds up over this long as it starts to empty. */
  gatherRamp: 0.2,
  /** Time each frame takes from leaving the ring to landing in the row. */
  hopLength: 0.3,

  /** The images turn like 3D boxes, from left to right, and show the customer logo on their next side. */
  turnStart: 4.4,
  /** From the first box starting to turn to the last one starting. */
  turnSpread: 0.36,
  turnLength: 0.56,

  /** The boxes turn once more in the same way, from the customer logo to the semicolon tile. The tile then holds still for the last 0.25 seconds. */
  returnStart: 6.83,
} as const

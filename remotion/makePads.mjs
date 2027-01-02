// Synthesizes the pads in remotion/public/sounds, from nothing but the numbers below. Needs ffmpeg. Give names to only make those: node remotion/makePads.mjs warm
import { execFileSync } from 'node:child_process'

const RATE = 48000
/** As long as the clip, and a little more for the end of the MP3. */
const LENGTH = 8.5
/** Played before the part that is kept, so that the pad and its echo are already there when the clip starts. */
const BEFORE = 4
/** As loud as pad-lightwaves.mp3 in the part that plays, so that they can share their volume in Reveal.tsx. */
const LOUDNESS = -22

const E2 = 82.407
/** Semitones above the low E. `root` is one plain low tone, and `notes` are the full voices over it. The glass layer over the pad is an E as well, which fits every chord. */
const PADS = {
  // E major with a seventh and a ninth, over a deep low E.
  warm: { chords: [{ at: -BEFORE, root: 0, notes: [7, 16, 19, 23, 26, 31] }], low: 0.24, cutoff: 1700, sway: 600, saw: 1, air: 0.2, detune: 9, echo: 0.45 },
  // The same mood higher up, with soft round voices and hardly any low end.
  glassy: { chords: [{ at: -BEFORE, root: 12, notes: [19, 23, 28, 31, 35, 38] }], low: 0.06, cutoff: 2200, sway: 800, saw: 0.35, air: 0.35, detune: 6, echo: 0.65 },
  // Opens on A major, and comes home to E as the customer logo is revealed.
  drift: { chords: [{ at: -BEFORE, root: 5, notes: [12, 16, 19, 21, 28] }, { at: 4.1, root: 0, notes: [7, 16, 19, 23, 26] }], low: 0.16, cutoff: 1500, sway: 500, saw: 0.8, air: 0.22, detune: 8, echo: 0.55 },
}
/** Seconds in which one chord blends into the next. */
const BLEND = 1

/** The same numbers every time, so that a pad sounds the same when it is made again. */
function randomFrom(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let n = Math.imul(state ^ (state >>> 15), 1 | state)
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}

const smooth = (n) => {
  const x = Math.min(1, Math.max(0, n))
  return x * x * (3 - 2 * x)
}

/** A sawtooth without the harsh overtones of a plain one. `phase` runs from 0 to 1, by `step` a sample. */
function sawtooth(phase, step) {
  let value = 2 * phase - 1
  if (phase < step) value -= 2 * (phase / step) - (phase / step) ** 2 - 1
  else if (phase > 1 - step) value -= ((phase - 1) / step) ** 2 + 2 * ((phase - 1) / step) + 1
  return value
}

/** A low-pass filter, 12 decibels per octave. */
function lowPass() {
  let [a, b] = [0, 0]
  return (input, cutoff) => {
    const g = Math.tan((Math.PI * cutoff) / RATE)
    const k = 1.5
    const c = 1 / (1 + g * (g + k))
    const x = input - b
    const band = c * a + g * c * x
    const low = b + g * band
    a = 2 * band - a
    b = 2 * low - b
    return low
  }
}

/** Adds the echo of a large hall: eight delays that feed each other, each duller than the last. */
function hall(left, right) {
  const delays = [1687, 2053, 2411, 2801, 3251, 3677, 4099, 4657].map((length) => ({ line: new Float64Array(length), at: 0, dull: 0 }))
  const wet = [new Float64Array(left.length), new Float64Array(left.length)]
  for (let i = 0; i < left.length; i++) {
    let sum = 0
    for (const delay of delays) {
      const out = delay.line[delay.at]
      delay.dull += 0.28 * (out - delay.dull)
      sum += delay.dull
    }
    delays.forEach((delay, n) => {
      wet[n % 2][i] += delay.dull * (n & 2 ? -0.5 : 0.5)
      delay.line[delay.at] = 0.93 * (delay.dull - sum / 4) + (n % 2 ? right[i] : left[i]) * 0.5
      delay.at = (delay.at + 1) % delay.line.length
    })
  }
  return wet
}

function make({ chords, low, cutoff, sway, saw, air, detune, echo }, seed) {
  const random = randomFrom(seed)
  const count = Math.round((BEFORE + LENGTH) * RATE)
  const dry = [new Float64Array(count), new Float64Array(count)]
  const tone = new Float64Array(count)
  const turn = 2 * Math.PI

  chords.forEach((chord, c) => {
    const next = chords[c + 1]
    const loudness = (t) => (c ? smooth((t - chord.at) / BLEND) : 1) * (next ? 1 - smooth((t - next.at) / BLEND) : 1)
    chord.notes.forEach((note, n) => {
      const pitch = E2 * 2 ** (note / 12)
      // Every voice swells at a pace of its own, so that the chord never stands still.
      const swell = { pace: 0.09 + 0.12 * random(), phase: random() }
      const open = { pace: 0.06 + 0.08 * random(), phase: random() }
      // Low voices stay in the middle, and high ones spread out.
      const width = Math.min(1, (n + 1) / 3)
      // High voices are softer.
      const level = 0.16 / (1 + note / 22)
      const sides = [lowPass(), lowPass()].map((first) => ({ first, second: lowPass() }))
      const players = Array.from({ length: 7 }, (_, i) => ({
        tune: 2 ** ((((i - 3) / 3) * detune + (random() - 0.5) * 2) / 1200),
        phase: random(),
        wander: { pace: 0.15 + 0.3 * random(), phase: random() },
        pan: 0.5 + 0.5 * width * (((i * 3) % 7) / 3 - 1),
      }))
      for (let i = 0; i < count; i++) {
        const t = i / RATE - BEFORE
        const amount = loudness(t)
        if (amount === 0) continue
        let [l, r] = [0, 0]
        for (const player of players) {
          const step = (pitch * player.tune * (1 + 0.0012 * Math.sin(turn * (t * player.wander.pace + player.wander.phase)))) / RATE
          player.phase = (player.phase + step) % 1
          const value = saw * sawtooth(player.phase, step) + (1 - saw) * (Math.sin(turn * player.phase) + 0.25 * Math.sin(2 * turn * player.phase))
          l += value * Math.cos((player.pan * Math.PI) / 2)
          r += value * Math.sin((player.pan * Math.PI) / 2)
        }
        const bright = cutoff + sway * Math.sin(turn * (t * open.pace + open.phase))
        const gain = amount * level * (0.75 + 0.25 * Math.sin(turn * (t * swell.pace + swell.phase)))
        dry[0][i] += gain * sides[0].second(sides[0].first(l, bright), bright * 1.6)
        dry[1][i] += gain * sides[1].second(sides[1].first(r, bright), bright * 1.6)
      }
    })
    // One plain low tone under the chord, in the middle. The echo would make some notes much louder than others, so it gets none.
    const pitch = E2 * 2 ** (chord.root / 12)
    for (let i = 0; i < count; i++) {
      const t = i / RATE - BEFORE
      tone[i] += low * loudness(t) * Math.sin(turn * pitch * t)
    }
  })

  // A breath of noise, different on both sides.
  for (const side of dry) {
    const [first, second] = [lowPass(), lowPass()]
    for (let i = 0; i < count; i++) {
      const t = i / RATE
      side[i] += air * second(first(random() * 2 - 1, 1800), 2600) * (0.7 + 0.3 * Math.sin(turn * t * 0.13))
    }
  }

  const wet = hall(...dry)
  const from = Math.round(BEFORE * RATE)
  return dry.map((side, s) => side.map((value, i) => value * (1 - echo * 0.5) + wet[s][i] * echo + tone[i]).subarray(from))
}

/** Leaves out the rumble below 35 Hz, and sets how loud it is. */
function save(name, [left, right]) {
  const peak = Math.max(...[left, right].map((side) => side.reduce((most, value) => Math.max(most, Math.abs(value)), 0)))
  const samples = new Float32Array(left.length * 2)
  for (let i = 0; i < left.length; i++) samples.set([(left[i] / peak) * 0.5, (right[i] / peak) * 0.5], i * 2)
  const input = ['-hide_banner', '-f', 'f32le', '-ar', `${RATE}`, '-ac', '2', '-i', 'pipe:0']
  const measure = execFileSync('sh', ['-c', 'ffmpeg "$@" 2>&1', 'sh', ...input, '-af', 'highpass=f=35,ebur128', '-f', 'null', '-'], { input: Buffer.from(samples.buffer), maxBuffer: 1e8 }).toString()
  const loudness = Number(measure.match(/I:\s+(-[\d.]+) LUFS/g).at(-1).match(/-[\d.]+/)[0])
  const file = `remotion/public/sounds/pad-${name}.mp3`
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...input.slice(1), '-af', `highpass=f=35,volume=${LOUDNESS - loudness}dB`, '-c:a', 'libmp3lame', '-b:a', '192k', file], { input: Buffer.from(samples.buffer) })
  console.log(file)
}

const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PADS)
for (const name of names) save(name, make(PADS[name], 7 + Object.keys(PADS).indexOf(name)))

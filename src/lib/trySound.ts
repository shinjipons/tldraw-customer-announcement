import { staticFile } from 'remotion'
import { MARKER_SOUNDS, PADS, STACK_CLICKS } from '../../remotion/Reveal'
import { SHOTS } from '../../remotion/shots'
import type { Options } from './options'
import { useStore } from './store'

const FPS = 60

/** A part of a recording, in frames: when it starts, where it is in the recording, and how long it is. */
interface Part { file: string; at: number; from: number; length: number }

// These are copied from Sounds in Reveal.tsx, without the wait before the first one.
const MARKER_VOLUME = 0.4
const STROKES = [
  { at: 0, from: 82, length: 22 },
  { at: 21, from: 114, length: 19 },
  { at: 38, from: 247, length: 15 },
]
const CLICK_VOLUME = 0.25
const CLICKS = [0, 10, 17, 24]
const CLICK_LENGTH = 6
const PAD_VOLUME = 0.5
/** Long enough to hear a chord change, from just before the customer logo. In the clip the pad fades much more slowly. */
const PAD = { from: 150, length: 270, fade: 24 }

let context: AudioContext | undefined
const recordings = new Map<string, Promise<AudioBuffer>>()
let playing: AudioBufferSourceNode[] = []
/** The one that was asked for last. It may still have to load. */
let wanted: Part[] | null = null

function load(audio: AudioContext, file: string) {
  let recording = recordings.get(file)
  if (!recording) {
    recording = fetch(staticFile(file))
      .then((response) => response.arrayBuffer())
      .then((data) => audio.decodeAudioData(data))
    // Tries again the next time.
    recording.catch(() => recordings.delete(file))
    recordings.set(file, recording)
  }
  return recording
}

function stop() {
  wanted = null
  for (const source of playing) source.stop()
  playing = []
}

/** Plays these parts instead of the ones that still play. Not while the clip plays or the sound is off. `others` are the files for the other steps of the slider, which then start without a wait. */
async function play(parts: Part[], gain: number, others: string[], fade = 0) {
  stop()
  const { playing: clipPlays, muted } = useStore.getState()
  if (clipPlays || muted) return
  wanted = parts
  context ??= new AudioContext()
  const audio = context
  void audio.resume()
  for (const other of others) load(audio, other).catch(() => {})
  const loaded = await Promise.all(parts.map(({ file }) => load(audio, file))).catch(() => null)
  if (!loaded || wanted !== parts) return

  const volume = new GainNode(audio, { gain })
  volume.connect(audio.destination)
  const start = audio.currentTime
  if (fade) {
    const end = start + Math.max(...parts.map(({ at, length }) => at + length)) / FPS
    volume.gain.setValueAtTime(0, start).linearRampToValueAtTime(gain, start + fade / FPS).setValueAtTime(gain, end - fade / FPS).linearRampToValueAtTime(0, end)
  }
  playing = parts.map(({ at, from, length }, i) => {
    const source = new AudioBufferSourceNode(audio, { buffer: loaded[i] })
    source.connect(volume)
    source.start(start + at / FPS, from / FPS, length / FPS)
    return source
  })
}

/** Plays the marker strokes as they sound in the clip. */
export function tryMarker(filter: Options['markerFilter']) {
  return play(STROKES.map((stroke) => ({ ...stroke, file: MARKER_SOUNDS[filter] })), MARKER_VOLUME, Object.values(MARKER_SOUNDS))
}

/** Plays the clicks of the four photos that land, as they sound in the clip. */
export function tryClicks(clicks: Options['stackClicks']) {
  const fileOf = (name: string, i: number) => `sounds/stack-${name}-${i + 1}.wav`
  // The shape that is heard.
  const { landsLater } = SHOTS[useStore.getState().solo ?? '16:9']
  return play(
    CLICKS.map((at, i) => ({ file: fileOf(STACK_CLICKS[clicks], i), at: at + landsLater[i] - landsLater[0], from: 0, length: CLICK_LENGTH })),
    CLICK_VOLUME,
    Object.values(STACK_CLICKS).flatMap((name) => CLICKS.map((_, i) => fileOf(name, i))),
  )
}

/** Plays a few seconds of the pad, as loud as it gets in the clip. */
export function tryPad(pad: Options['pad']) {
  const { file, from } = PADS[pad]
  return play([{ file, at: 0, from: from + PAD.from, length: PAD.length }], PAD_VOLUME, Object.values(PADS).map((other) => other.file), PAD.fade)
}

useStore.subscribe((now, before) => {
  if ((now.playing && !before.playing) || (now.muted && !before.muted)) stop()
})

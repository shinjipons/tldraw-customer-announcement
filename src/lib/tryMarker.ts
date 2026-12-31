import { staticFile } from 'remotion'
import { MARKER_SOUNDS } from '../../remotion/Reveal'
import type { Options } from './options'
import { useStore } from './store'

type Filter = Options['markerFilter']

const FPS = 60
const VOLUME = 0.4
/** The three strokes, in frames: when each starts, where it is in the recording, and how long it is. Copied from Sounds in Reveal.tsx, without the wait before the first one. */
const STROKES = [
  { at: 0, from: 82, length: 22 },
  { at: 21, from: 114, length: 19 },
  { at: 38, from: 247, length: 15 },
]

let context: AudioContext | undefined
const recordings = new Map<Filter, Promise<AudioBuffer>>()
let playing: AudioBufferSourceNode[] = []
/** The one that was asked for last. It may still have to load. */
let wanted: Filter | null = null

function load(audio: AudioContext, filter: Filter) {
  let recording = recordings.get(filter)
  if (!recording) {
    recording = fetch(staticFile(MARKER_SOUNDS[filter]))
      .then((response) => response.arrayBuffer())
      .then((data) => audio.decodeAudioData(data))
    // Tries again the next time.
    recording.catch(() => recordings.delete(filter))
    recordings.set(filter, recording)
  }
  return recording
}

function stop() {
  wanted = null
  for (const source of playing) source.stop()
  playing = []
}

/** Plays the marker strokes as they sound in the clip, instead of the ones that still play. Not while the clip plays or the sound is off. */
export async function tryMarker(filter: Filter) {
  stop()
  const { playing: clipPlays, muted } = useStore.getState()
  if (clipPlays || muted) return
  wanted = filter
  context ??= new AudioContext()
  const audio = context
  void audio.resume()
  // The next steps of the slider then start without a wait.
  for (const other of Object.keys(MARKER_SOUNDS) as Filter[]) load(audio, other).catch(() => {})
  const recording = await load(audio, filter).catch(() => null)
  if (!recording || wanted !== filter) return

  const volume = new GainNode(audio, { gain: VOLUME })
  volume.connect(audio.destination)
  const start = audio.currentTime
  playing = STROKES.map(({ at, from, length }) => {
    const source = new AudioBufferSourceNode(audio, { buffer: recording })
    source.connect(volume)
    source.start(start + at / FPS, from / FPS, length / FPS)
    return source
  })
}

useStore.subscribe((now, before) => {
  if ((now.playing && !before.playing) || (now.muted && !before.muted)) stop()
})

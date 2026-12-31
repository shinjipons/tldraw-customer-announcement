import { fileOf, type Asset } from './assets'

/** How many bars a waveform has. */
export const BARS = 32
/** Enough to see the shape of a sound, and it keeps long recordings small in memory. */
const RATE = 8000

const waveforms = new Map<string, Promise<number[]>>()

async function read(asset: Asset) {
  const bytes = await (await fileOf(asset)).arrayBuffer()
  const audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(bytes)
  const [from, to] = asset.part ?? [0, audio.duration]
  const start = Math.floor(from * RATE)
  const length = Math.min(audio.length, Math.ceil(to * RATE)) - start
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i))
  const bars = Array.from({ length: BARS }, (_, bar) => {
    let loudest = 0
    for (let i = start + Math.floor((bar / BARS) * length); i < start + Math.floor(((bar + 1) / BARS) * length); i++) {
      for (const channel of channels) loudest = Math.max(loudest, Math.abs(channel[i]))
    }
    return loudest
  })
  // The loudest bar fills the height, because some sounds are very quiet.
  const top = Math.max(...bars) || 1
  return bars.map((bar) => bar / top)
}

/** The loudness of a sound from start to end, from 0 to 1. Only of the part that the clip uses. */
export function waveformOf(asset: Asset) {
  const known = waveforms.get(asset.id)
  if (known) return known
  const made = read(asset)
  waveforms.set(asset.id, made)
  made.catch(() => waveforms.delete(asset.id))
  return made
}

import { downloadZip } from 'client-zip'
import { create } from 'zustand'
import { SHOTS, type Shape } from '../../remotion/shots'
import { customerFor } from './customer'
import { exportClip } from './exportClip'
import { settingsFor } from './options'
import { useStore } from './store'

export interface Size {
  /** Also the end of the file name, where a colon is not allowed. */
  id: string
  shape: Shape
  width: number
  height: number
  use: string
}

/** The sizes of the original prototype. */
export const SIZES: Size[] = [
  { id: '16x9', shape: '16:9', width: 1920, height: 1080, use: 'YouTube, X, LinkedIn' },
  { id: '1.91x1', shape: '1.91:1', width: 1200, height: 628, use: 'LinkedIn, Facebook' },
  { id: '4x3', shape: '4:3', width: 1440, height: 1080, use: 'Slides, web pages' },
  { id: '1x1', shape: '1:1', width: 1080, height: 1080, use: 'Instagram, LinkedIn, X' },
  { id: '4x5', shape: '4:5', width: 1080, height: 1350, use: 'Instagram, LinkedIn' },
  { id: '9x16', shape: '9:16', width: 1080, height: 1920, use: 'Reels, TikTok, Shorts' },
]

interface ExportState {
  /** Whether the tray is down. What it shows stays while it slides away. */
  open: boolean
  status: 'busy' | 'done' | 'failed'
  /** What is being exported, in order. `progress` is from 0 to 1, and only 1 once the video is finished. */
  rows: { size: Size; progress: number }[]
  error: string
}

export const useExport = create<ExportState>()(() => ({ open: false, status: 'done', rows: [], error: '' }))

let stop: AbortController | null = null
/** The last export, which takes a moment to stop after it is cancelled. */
let last: Promise<void> = Promise.resolve()

/** Also stops the export, if it is still going. */
export function closeExport() {
  stop?.abort()
  useExport.setState({ open: false })
}

const slug = (name: string) => name.normalize('NFKD').replace(/[^\w\s-]/g, '').toLowerCase().replace(/[\s_-]+/g, '-').replace(/^-|-$/g, '') || 'announcement'

/** Like 2027-01-02_tldraw_walter-p-moore: underscores between the parts, and hyphens inside them. The date is the one where the person is. */
export function exportName(customer: string, date = new Date()) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
  return `${day}_tldraw_${slug(customer)}`
}

export function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Exports the open project in these sizes, one after another. Several videos download as one zip, with a folder in it. One video downloads as it is. */
export function exportAll(sizes: Size[], sound: boolean) {
  const before = last
  return (last = run(sizes, sound, before))
}

async function run(sizes: Size[], sound: boolean, before: Promise<void>) {
  const { clip, customer } = useStore.getState()
  const { signal } = (stop = new AbortController())
  const name = exportName(clip.customer || clip.name)
  const setProgress = (size: Size, progress: number) =>
    !signal.aborted && useExport.setState(({ rows }) => ({ rows: rows.map((row) => (row.size === size ? { size, progress } : row)) }))
  useStore.setState({ playing: false, error: null })
  useExport.setState({ open: true, status: 'busy', rows: sizes.map((size) => ({ size, progress: 0 })), error: '' })
  await before
  try {
    signal.throwIfAborted()
    const files: File[] = []
    for (const size of sizes) {
      const blob = await exportClip({
        settings: settingsFor(clip.options, size.shape),
        customer: customerFor(customer, clip),
        scale: size.width / SHOTS[size.shape].w,
        sound,
        signal,
        // The file still has to be put together after the last frame.
        onProgress: (progress) => setProgress(size, Math.min(progress, 0.99)),
      })
      signal.throwIfAborted()
      files.push(new File([blob], `${name}_${size.id}.mp4`, { type: 'video/mp4' }))
      setProgress(size, 1)
    }
    if (files.length === 1) save(files[0], files[0].name)
    else {
      const zip = await downloadZip(files.map((input) => ({ input, name: `${name}/${input.name}` }))).blob()
      signal.throwIfAborted()
      save(zip, `${name}.zip`)
    }
    useExport.setState({ status: 'done' })
  } catch (error) {
    if (!signal.aborted) useExport.setState({ status: 'failed', error: error instanceof Error ? error.message : String(error) })
  }
}

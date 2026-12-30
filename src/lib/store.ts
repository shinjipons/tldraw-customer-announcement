import { create } from 'zustand'
import type { Customer } from '../../remotion/customers'
import type { Shape } from '../../remotion/shots'
import { forget, readyLogo, readyPhoto, sampleAssets, uploadedAsset, type Asset, type FolderId } from './assets'
import { MIN_PHOTOS, prepareLogo, preparePhoto, type LogoNote } from './customer'
import * as db from './db'
import { FRAMES } from './exportClip'
import { isSvg } from './logo'
import { changeOptions, DEFAULT_OPTIONS, restoreOptions, type Changes, type Options } from './options'

export type Clip = Omit<db.Clip, 'options'> & { options: Options }
export const LOGO_SIZE = { min: 0.6, max: 1.1, step: 0.05 }

/** Stands in until there is a logo. */
const NO_LOGO: Customer['logo'] = {
  src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="300" viewBox="0 0 1200 300"><rect x="4" y="4" width="1192" height="292" rx="40" fill="none" stroke="#a3a3a3" stroke-width="8" stroke-dasharray="28 20"/><circle cx="600" cy="150" r="56" fill="#d4d4d4"/></svg>')}`,
  w: 1200,
  h: 300,
  art: { x: 0, y: 0, w: 1200, h: 300 },
}

interface State {
  ready: boolean
  error: string | null
  clips: Clip[]
  clip: Clip
  assets: Asset[]
  folder: FolderId
  /** The photo place that the next picked photo goes to. */
  slot: number
  /** What the clip shows, once its files are ready. */
  customer: Customer
  notes: LogoNote[]

  frame: number
  playing: boolean
  loop: boolean
  muted: boolean
  /** Shows one shape on its own. */
  solo: Shape | null

  load: () => Promise<void>
  edit: (changes: Partial<Pick<Clip, 'name' | 'logo' | 'logoSize' | 'photos'>>) => Promise<void>
  setOptions: (changes: Changes) => void
  resetOptions: () => void
  addFiles: (files: File[], kind?: 'photo' | 'logo') => Promise<Asset[]>
  deleteAsset: (asset: Asset) => Promise<void>
  usePhoto: (id: string, slot?: number) => void
  clearPhoto: (slot: number) => void
  newClip: () => void
  duplicateClip: () => void
  openClip: (id: string) => void
  deleteClip: () => Promise<void>
}

const emptyPhotos = () => Array<string | null>(MIN_PHOTOS).fill(null)
const blankClip = (): Clip => ({ id: crypto.randomUUID(), name: 'New customer', logo: null, logoSize: 1, photos: emptyPhotos(), options: DEFAULT_OPTIONS, updatedAt: Date.now() })

/** Shows what a finished announcement looks like the first time someone opens the app. */
const exampleClip = (assets: Asset[]): Clip => {
  const photos = assets.filter((asset) => asset.folder === 'walter-p-moore' && asset.kind === 'photo')
  return { ...blankClip(), name: 'Walter P Moore', logo: 'walter-p-moore/logo', photos: [0, 3, 6, 9].map((i) => photos[i].id) }
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export const useStore = create<State>()((set, get) => {
  /** Changes the open clip, and saves it. */
  const change = (changes: Partial<Clip>) => {
    const clip = { ...get().clip, ...changes, updatedAt: Date.now() }
    set({ clip, clips: get().clips.map((other) => (other.id === clip.id ? clip : other)) })
    void db.saveClip(clip).catch((error) => set({ error: `This change could not be saved. ${message(error)}` }))
  }
  const open = (clip: Clip) => {
    set({ clip, slot: Math.max(0, clip.photos.indexOf(null)) })
    void showFiles()
  }
  const add = (clip: Clip) => {
    set({ clips: [clip, ...get().clips] })
    void db.saveClip(clip).catch((error) => set({ error: message(error) }))
    open(clip)
  }

  let latest = 0
  /** Prepares the clip's files, and then shows them all at once. */
  const showFiles = async () => {
    const turn = ++latest
    const { clip, assets } = get()
    const find = (id: string | null) => assets.find((asset) => asset.id === id)
    try {
      const logo = find(clip.logo)
      const [ready, images] = await Promise.all([
        logo && readyLogo(logo),
        Promise.all(clip.photos.map((id) => {
          const photo = find(id)
          return photo ? readyPhoto(photo) : ''
        })),
      ])
      if (turn !== latest) return
      set({ customer: { name: clip.name, logo: ready ? ready.logo : NO_LOGO, images }, notes: ready ? ready.notes : [] })
    } catch (error) {
      if (turn === latest) set({ error: message(error) })
    }
  }

  return {
    ready: false,
    error: null,
    clips: [],
    clip: blankClip(),
    assets: [],
    folder: 'walter-p-moore',
    slot: 0,
    customer: { name: '', logo: NO_LOGO, images: ['', '', '', ''] },
    notes: [],
    frame: 0,
    playing: false,
    loop: true,
    muted: false,
    solo: null,

    load: async () => {
      if (get().ready) return
      const assets = sampleAssets()
      try {
        const [clips, files] = await Promise.all([db.allClips(), db.allFiles()])
        // React runs this twice while developing.
        if (get().ready) return
        assets.push(...files.map(uploadedAsset))
        set({ assets, clips: clips.map((clip) => ({ ...clip, options: restoreOptions(clip.options) })), ready: true })
      } catch (error) {
        if (get().ready) return
        set({ assets, ready: true, error: `Your saved work could not be opened, so changes may be lost. ${message(error)}` })
      }
      const [first] = get().clips
      if (first) open(first)
      else add(exampleClip(assets))
    },

    edit: async (changes) => {
      change(changes)
      // The cursors carry it when they have no name of their own.
      if (changes.name !== undefined) set({ customer: { ...get().customer, name: changes.name } })
      if ('logo' in changes || 'photos' in changes) await showFiles()
    },
    setOptions: (changes) => change({ options: changeOptions(get().clip.options, changes) }),
    resetOptions: () => change({ options: DEFAULT_OPTIONS, logoSize: 1 }),

    addFiles: async (files, kind) => {
      const added: Asset[] = []
      const problems: string[] = []
      for (const file of files) {
        try {
          const isLogo = kind ? kind === 'logo' : await isSvg(file)
          if (isLogo && !/\.(svg|png)$/i.test(file.name)) throw new Error(`${file.name} is not a logo file. Use SVG, or PNG if there is no SVG.`)
          // Opens the file once before keeping it, so a broken one is never saved.
          await (isLogo ? prepareLogo(file) : preparePhoto(file))
          const stored: db.StoredFile = { id: crypto.randomUUID(), kind: isLogo ? 'logo' : 'photo', name: file.name.replace(/\.\w+$/, ''), blob: file, addedAt: Date.now() }
          await db.saveFile(stored)
          const asset = uploadedAsset(stored)
          added.push(asset)
          set({ assets: [...get().assets, asset], folder: asset.folder })
        } catch (error) {
          const text = message(error)
          problems.push(text.includes(file.name) ? text : `${file.name}: ${text}`)
        }
      }
      if (problems.length) set({ error: problems.join('\n') })
      return added
    },

    deleteAsset: async (asset) => {
      await db.removeFile(asset.id)
      const without = (clip: Clip): Clip => ({ ...clip, logo: clip.logo === asset.id ? null : clip.logo, photos: clip.photos.map((id) => (id === asset.id ? null : id)) })
      const uses = (clip: Clip) => clip.logo === asset.id || clip.photos.includes(asset.id)
      for (const clip of get().clips.filter(uses)) await db.saveClip(without(clip))
      set({ assets: get().assets.filter(({ id }) => id !== asset.id), clips: get().clips.map(without), clip: without(get().clip) })
      await showFiles()
      forget(asset)
    },

    usePhoto: (id, slot = get().slot) => {
      const photos = [...get().clip.photos]
      // A photo that is already in the clip swaps places, so none shows twice.
      const before = photos.indexOf(id)
      if (before >= 0) photos[before] = photos[slot]
      photos[slot] = id
      const empty = photos.indexOf(null)
      void get().edit({ photos })
      set({ slot: empty >= 0 ? empty : (slot + 1) % photos.length })
    },
    clearPhoto: (slot) => {
      void get().edit({ photos: get().clip.photos.map((id, i) => (i === slot ? null : id)) })
      set({ slot })
    },

    newClip: () => add(blankClip()),
    duplicateClip: () => add({ ...get().clip, id: crypto.randomUUID(), name: `${get().clip.name} copy`, updatedAt: Date.now() }),
    openClip: (id) => {
      const clip = get().clips.find((other) => other.id === id)
      if (clip) open(clip)
    },
    deleteClip: async () => {
      const { id } = get().clip
      await db.removeClip(id)
      const clips = get().clips.filter((clip) => clip.id !== id)
      set({ clips })
      if (clips.length) open(clips[0])
      else add(blankClip())
    },
  }
})

/** What is still missing before the clip can be exported. */
export function missing({ logo, photos }: Clip): string | null {
  const count = photos.filter((id) => id === null).length
  const parts = [logo ? '' : 'a logo', count ? `${count} more photo${count > 1 ? 's' : ''}` : ''].filter(Boolean)
  return parts.length ? `Add ${parts.join(' and ')} to export.` : null
}

export const clampFrame = (frame: number) => Math.min(FRAMES - 1, Math.max(0, Math.round(frame)))

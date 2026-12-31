import { create } from 'zustand'
import type { Customer } from '../../remotion/customers'
import type { Shape } from '../../remotion/shots'
import { EXAMPLE, fileOf, forget, readyLogo, readyPhoto, sampleAssets, uploadedAsset, type Asset } from './assets'
import { MIN_PHOTOS, prepareLogo, preparePhoto, type LogoNote } from './customer'
import * as db from './db'
import { isMain, type MainShape } from './ellipse'
import { FRAMES } from './exportClip'
import { endStep, NO_HISTORY, record, rewrite, stepOf, type History, type Step } from './history'
import { isSvg } from './logo'
import { changeOptions, DEFAULT_OPTIONS, restoreOptions, type Changes, type Options } from './options'

export type Clip = Omit<db.Clip, 'options'> & { options: Options }

/** The customer of the sample folder. */
const EXAMPLE_NAME = 'Walter P Moore'

/** Projects from before they had folders get one. The one for the sample customer keeps the sample folder, because no two projects share one. */
function withFolders(clips: Clip[]) {
  const example = clips.find((clip) => clip.folder === EXAMPLE) ?? clips.find((clip) => !clip.folder && (clip.logo === 'walter-p-moore/logo' || clip.name === EXAMPLE_NAME))
  return clips.map((clip) => ({ ...clip, customer: clip.customer ?? clip.name, logoPart: clip.logoPart ?? null, folder: clip.folder ?? (clip === example ? EXAMPLE : clip.id) }))
}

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
  /** For each project, by id. It lasts until the page is closed. */
  history: Record<string, History>
  assets: Asset[]
  folder: string
  /** The photo place that is waiting for another photo to swap with. */
  swapping: number | null
  /** What the clip shows, once its files are ready. */
  customer: Customer
  notes: LogoNote[]

  frame: number
  playing: boolean
  loop: boolean
  muted: boolean
  /** Shows one shape on its own. */
  solo: Shape | null
  /** Shows the canvas as large as fits, or one shape at the size of its video. */
  zoom: 'fit' | 'full'
  /** Shows the handles to drag the ellipse with. */
  handles: boolean
  /** Shows the dialog to mark the main part of the logo. */
  marking: boolean
  /** The shape whose ellipse the sliders change. */
  ellipseShape: MainShape

  load: () => Promise<void>
  edit: (changes: Partial<Pick<Clip, 'name' | 'customer' | 'logo' | 'logoSize' | 'logoPart' | 'photos' | 'options'>>) => Promise<void>
  undo: () => void
  redo: () => void
  setOptions: (changes: Changes) => void
  resetOptions: () => void
  addFiles: (files: File[], kind?: 'photo' | 'logo') => Promise<Asset[]>
  deleteAsset: (asset: Asset) => Promise<void>
  usePhoto: (id: string, slot?: number) => void
  /** Moves a photo to another place, and the ones in between shift along. */
  movePhoto: (from: number, to: number) => void
  clearPhoto: (slot: number) => void
  /** A new project, named after the customer, with a folder of its own. */
  newClip: (customer: string) => void
  duplicateClip: () => Promise<void>
  openClip: (id: string) => void
  deleteClip: () => Promise<void>
}

const emptyPhotos = () => Array<string | null>(MIN_PHOTOS).fill(null)
const blankClip = (customer: string): Clip => {
  const id = crypto.randomUUID()
  return { id, name: customer, customer, folder: id, logo: null, logoSize: 1, logoPart: null, photos: emptyPhotos(), options: DEFAULT_OPTIONS, updatedAt: Date.now() }
}

/** Shows what a finished announcement looks like the first time someone opens the app. */
const exampleClip = (assets: Asset[]): Clip => {
  const photos = assets.filter((asset) => asset.folder === EXAMPLE && asset.kind === 'photo')
  return { ...blankClip(EXAMPLE_NAME), folder: EXAMPLE, logo: 'walter-p-moore/logo', photos: [0, 3, 6, 9].map((i) => photos[i].id) }
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export const useStore = create<State>()((set, get) => {
  /** Shows a version of the open clip, and saves it. */
  const put = (changes: Partial<Clip>) => {
    const clip = { ...get().clip, ...changes, updatedAt: Date.now() }
    set({ clip, clips: get().clips.map((other) => (other.id === clip.id ? clip : other)) })
    void db.saveClip(clip).catch((error) => set({ error: `This change could not be saved. ${message(error)}` }))
  }
  /** An edit, which can be undone. */
  const change = (changes: Partial<Step>) => {
    const { clip, history } = get()
    const next = record(history[clip.id] ?? NO_HISTORY, clip.id, stepOf(clip), stepOf({ ...clip, ...changes }))
    set({ history: { ...history, [clip.id]: next } })
    put(changes)
  }
  const goTo = (step: Step | undefined, next: (now: Step, history: History) => History) => {
    if (!step) return
    const { clip, history } = get()
    endStep()
    set({ swapping: null, customer: { ...get().customer, name: step.customer }, history: { ...history, [clip.id]: next(stepOf(clip), history[clip.id]) } })
    put(step)
    if (step.logo !== clip.logo || step.photos !== clip.photos) void showFiles()
  }
  const open = (clip: Clip) => {
    set({ clip, folder: clip.folder, swapping: null, marking: false })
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
      set({ customer: { name: get().clip.customer, logo: ready ? ready.logo : NO_LOGO, images }, notes: ready ? ready.notes : [] })
    } catch (error) {
      if (turn === latest) set({ error: message(error) })
    }
  }

  /** Deletes files, and empties their places in every project. */
  const dropAssets = async (assets: Asset[]) => {
    const gone = new Set(assets.map((asset) => asset.id))
    const has = (id: string | null) => id !== null && gone.has(id)
    const uses = (clip: Step) => has(clip.logo) || clip.photos.some(has)
    const without = <T extends Step>(clip: T): T => (uses(clip) ? { ...clip, ...(has(clip.logo) && { logo: null, logoPart: null }), photos: clip.photos.map((id) => (has(id) ? null : id)) } : clip)
    for (const { id } of assets) await db.removeFile(id)
    for (const clip of get().clips.filter(uses)) await db.saveClip(without(clip))
    // Undo must not bring back a file that is gone.
    const history = Object.fromEntries(get().clips.flatMap((clip) => (get().history[clip.id] ? [[clip.id, rewrite(get().history[clip.id], stepOf(clip), without)]] : [])))
    endStep()
    set({ history, assets: get().assets.filter((asset) => !gone.has(asset.id)), clips: get().clips.map(without), clip: without(get().clip) })
    assets.forEach(forget)
  }

  return {
    ready: false,
    error: null,
    clips: [],
    clip: blankClip(''),
    history: {},
    assets: [],
    folder: EXAMPLE,
    swapping: null,
    customer: { name: '', logo: NO_LOGO, images: ['', '', '', ''] },
    notes: [],
    frame: 0,
    playing: false,
    loop: true,
    muted: false,
    solo: null,
    zoom: 'fit',
    handles: true,
    marking: false,
    ellipseShape: '16:9',

    load: async () => {
      if (get().ready) return
      const assets = sampleAssets()
      try {
        const [clips, files] = await Promise.all([db.allClips(), db.allFiles()])
        // React runs this twice while developing.
        if (get().ready) return
        const owned = withFolders(clips.map((clip) => ({ ...clip, options: restoreOptions(clip.options) })))
        const folderOf = (file: db.StoredFile) => file.folder ?? (owned.find((clip) => clip.logo === file.id || clip.photos.includes(file.id)) ?? owned[0])?.folder ?? EXAMPLE
        assets.push(...files.map((file) => uploadedAsset({ ...file, folder: folderOf(file) })))
        set({ assets, clips: owned, ready: true })
      } catch (error) {
        if (get().ready) return
        set({ assets, ready: true, error: `Your saved work could not be opened, so changes may be lost. ${message(error)}` })
      }
      const [first] = get().clips
      if (first) open(first)
      else add(exampleClip(assets))
    },

    edit: async (changes) => {
      // The box belongs to the logo it was drawn on.
      const otherLogo = changes.logo !== undefined && changes.logo !== get().clip.logo
      change(otherLogo ? { logoPart: null, ...changes } : changes)
      // The cursors carry it when they have no name of their own.
      if (changes.customer !== undefined) set({ customer: { ...get().customer, name: changes.customer } })
      if ('logo' in changes || 'photos' in changes) await showFiles()
    },
    undo: () => goTo(get().history[get().clip.id]?.past.at(-1), (now, { past, future }) => ({ past: past.slice(0, -1), future: [now, ...future] })),
    redo: () => goTo(get().history[get().clip.id]?.future[0], (now, { past, future }) => ({ past: [...past, now], future: future.slice(1) })),
    setOptions: (changes) => change({ options: changeOptions(get().clip.options, changes) }),
    resetOptions: () => change({ options: DEFAULT_OPTIONS, logoSize: 1 }),

    addFiles: async (files, kind) => {
      const { folder } = get().clip
      const added: Asset[] = []
      const problems: string[] = []
      for (const file of files) {
        try {
          const isLogo = kind ? kind === 'logo' : await isSvg(file)
          if (isLogo && !/\.(svg|png)$/i.test(file.name)) throw new Error(`${file.name} is not a logo file. Use SVG, or PNG if there is no SVG.`)
          // Opens the file once before keeping it, so a broken one is never saved.
          await (isLogo ? prepareLogo(file) : preparePhoto(file))
          const stored: db.StoredFile = { id: crypto.randomUUID(), folder, kind: isLogo ? 'logo' : 'photo', name: file.name.replace(/\.\w+$/, ''), blob: file, addedAt: Date.now() }
          await db.saveFile(stored)
          const asset = uploadedAsset(stored)
          added.push(asset)
          set({ assets: [...get().assets, asset], folder })
        } catch (error) {
          const text = message(error)
          problems.push(text.includes(file.name) ? text : `${file.name}: ${text}`)
        }
      }
      if (problems.length) set({ error: problems.join('\n') })
      return added
    },

    deleteAsset: async (asset) => {
      await dropAssets([asset])
      await showFiles()
    },

    usePhoto: (id, slot) => {
      const photos = [...get().clip.photos]
      const empty = photos.indexOf(null)
      const to = slot ?? get().swapping ?? (empty >= 0 ? empty : null)
      if (to === null) return set({ error: 'All four places are taken. Point at a photo at the bottom, and use its swap button to replace it.' })
      // A photo that is already in the clip swaps places, so none shows twice.
      const before = photos.indexOf(id)
      if (before >= 0) photos[before] = photos[to]
      photos[to] = id
      set({ swapping: null })
      void get().edit({ photos })
    },
    movePhoto: (from, to) => {
      const photos = [...get().clip.photos]
      photos.splice(to, 0, ...photos.splice(from, 1))
      set({ swapping: null })
      void get().edit({ photos })
    },
    clearPhoto: (slot) => {
      set({ swapping: null })
      void get().edit({ photos: get().clip.photos.map((id, i) => (i === slot ? null : id)) })
    },

    newClip: (customer) => add(blankClip(customer)),
    duplicateClip: async () => {
      const { clip, assets } = get()
      const id = crypto.randomUUID()
      const copies = new Map<string, string>()
      try {
        // Each project owns its folder, so the copy gets copies of the files too.
        for (const asset of assets.filter((other) => other.folder === clip.folder && other.kind !== 'sound')) {
          const stored: db.StoredFile = { id: crypto.randomUUID(), folder: id, kind: asset.kind as 'photo' | 'logo', name: asset.name, blob: await fileOf(asset), addedAt: Date.now() + copies.size }
          await db.saveFile(stored)
          copies.set(asset.id, stored.id)
          set({ assets: [...get().assets, uploadedAsset(stored)] })
        }
      } catch (error) {
        return set({ error: `The project could not be duplicated. ${message(error)}` })
      }
      const copyOf = (file: string | null) => (file ? copies.get(file) ?? file : null)
      add({ ...clip, id, folder: id, name: `${clip.name} copy`, logo: copyOf(clip.logo), photos: clip.photos.map(copyOf), updatedAt: Date.now() })
    },
    openClip: (id) => {
      const clip = get().clips.find((other) => other.id === id)
      if (clip) open(clip)
    },
    deleteClip: async () => {
      const { id } = get().clip
      await db.removeClip(id)
      const { folder } = get().clip
      const clips = get().clips.filter((clip) => clip.id !== id)
      set({ clips })
      await dropAssets(get().assets.filter((asset) => asset.uploaded && asset.folder === folder))
      const [next] = get().clips
      if (next) open(next)
      else add(exampleClip(get().assets))
    },
  }
})

/** Shows one shape, or all the main ones, and lets the sliders follow. */
export const show = (solo: Shape | null) => useStore.setState({ solo, ...(solo ? isMain(solo) && { ellipseShape: solo } : { zoom: 'fit' }) })

/** What is still missing before the clip can be exported. */
export function missing({ logo, photos }: Clip): string | null {
  const count = photos.filter((id) => id === null).length
  const parts = [logo ? '' : 'a logo', count ? `${count} more photo${count > 1 ? 's' : ''}` : ''].filter(Boolean)
  return parts.length ? `Add ${parts.join(' and ')} to export.` : null
}

export const clampFrame = (frame: number) => Math.min(FRAMES - 1, Math.max(0, Math.round(frame)))

/** The folders of the left panel: one for each project, and the samples. */
export function foldersOf(clips: Clip[]) {
  const projects = clips.map(({ folder, name, customer }) => ({ id: folder, name, customer }))
  const isTwice = (customer: string) => projects.filter((other) => other.customer === customer).length > 1
  return [
    ...projects.map(({ id, name, customer }) => ({ id, label: (isTwice(customer) ? name : customer) || name || 'Untitled' })),
    ...(projects.some(({ id }) => id === EXAMPLE) ? [] : [{ id: EXAMPLE, label: EXAMPLE_NAME }]),
    { id: 'sample-logos', label: 'Customer logos' },
    { id: 'sounds', label: 'Sounds' },
  ]
}

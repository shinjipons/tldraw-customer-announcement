import { create } from 'zustand'
import type { Customer } from '../../remotion/customers'
import { SHAPES, type Shape } from '../../remotion/shots'
import { EXAMPLE, fileOf, forget, readyLogo, readyPhoto, sampleAssets, uploadedAsset, type Asset } from './assets'
import { MIN_PHOTOS, prepareLogo, preparePhoto, type LogoNote } from './customer'
import * as db from './db'
import type { Effect } from './effects'
import { FRAMES } from './exportClip'
import { endStep, NO_HISTORY, record, rewrite, stepOf, type History, type Step } from './history'
import { isSvg } from './logo'
import { packProject, unpackProject } from './projectFile'
import { changeOptions, DEFAULT_OPTIONS, restoreOptions, type Changes, type Options } from './options'

export type Clip = Omit<db.Clip, 'options'> & { options: Options }

/** The customer of the sample folder. */
const EXAMPLE_NAME = 'Walter P Moore'

/** Projects from before they had folders get one. The one for the sample customer keeps the sample folder, because no two projects share one. */
function withFolders(clips: Clip[]) {
  const example = clips.find((clip) => clip.folder === EXAMPLE) ?? clips.find((clip) => !clip.folder && (clip.logo === 'walter-p-moore/logo' || clip.name === EXAMPLE_NAME))
  return clips.map((clip) => ({ ...clip, customer: clip.customer ?? clip.name, logoPart: clip.logoPart ?? null, logoShiftY: clip.logoShiftY ?? 0, folder: clip.folder ?? (clip === example ? EXAMPLE : clip.id) }))
}

/** The Trash is shown as a folder. Nothing moves on disk, because everything is saved in the browser: what is in it only has a `deletedAt`. */
export const TRASH = 'trash'
/** Remembers that the sample customer was deleted for good, because its files come with the app. */
const SAMPLE_GONE = 'sample-customer-deleted'
/** Where this tab was before it was reloaded. A new tab starts fresh. */
const PLACE = 'place'
/** The undo history of this tab, for after a reload. */
const UNDO = 'undo'

export const LOGO_SIZE = { min: 0.6, max: 1.1, step: 0.05 }
export const LOGO_SHIFT = { min: -0.5, max: 0.5, step: 0.01 }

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
  /** Deleted projects, latest first. Their folders are in the Trash with them. */
  trash: Clip[]
  sampleGone: boolean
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
  /** Which way it plays, or last played. */
  backwards: boolean
  loop: boolean
  muted: boolean
  /** Shows one shape on its own. */
  solo: Shape | null
  /** Shows the canvas as large as fits, or one shape at the size of its video. */
  zoom: 'fit' | 'full'
  /** Shows the ellipse, with the handles to drag it with. */
  handles: boolean
  /** The option that is pointed at, which the timeline shows the moments of. */
  pointed: Effect | null
  /** Shows the dialog to mark the main part of the logo. */
  marking: boolean

  load: () => Promise<void>
  edit: (changes: Partial<Pick<Clip, 'name' | 'customer' | 'logo' | 'logoSize' | 'logoPart' | 'logoShiftY' | 'photos' | 'options'>>) => Promise<void>
  undo: () => void
  redo: () => void
  setOptions: (changes: Changes) => void
  resetOptions: () => void
  addFiles: (files: File[], kind?: 'photo' | 'logo') => Promise<Asset[]>
  /** Moves an upload to the Trash, and empties its places in every project. */
  trashAsset: (asset: Asset) => Promise<void>
  restoreAsset: (asset: Asset) => Promise<void>
  /** Moves a customer's folder to the Trash, with its files and its project. */
  trashFolder: (folder: string) => Promise<void>
  restoreFolder: (folder: string) => Promise<void>
  /** Deletes these for good, or everything in the Trash. */
  emptyTrash: (only?: { folder?: string; asset?: Asset }) => Promise<void>
  usePhoto: (id: string, slot?: number) => void
  /** Moves a photo to another place, and the ones in between shift along. */
  movePhoto: (from: number, to: number) => void
  clearPhoto: (slot: number) => void
  /** A new project, named after the customer, with a folder of its own. */
  newClip: (customer: string) => void
  duplicateClip: () => Promise<void>
  openClip: (id: string) => void
  /** The open project with its files, as one file. Nothing when that failed. */
  packClip: () => Promise<Blob | undefined>
  /** Adds the project from such a file, and opens it. */
  importClip: (file: File) => Promise<void>
}

const emptyPhotos = () => Array<string | null>(MIN_PHOTOS).fill(null)
const blankClip = (customer: string): Clip => {
  const id = crypto.randomUUID()
  return { id, name: customer, customer, folder: id, logo: null, logoSize: 1, logoPart: null, logoShiftY: 0, photos: emptyPhotos(), options: DEFAULT_OPTIONS, updatedAt: Date.now() }
}

/** Shows what a finished announcement looks like the first time someone opens the app. */
const exampleClip = (assets: Asset[]): Clip => {
  const photos = assets.filter((asset) => asset.folder === EXAMPLE && asset.kind === 'photo')
  return { ...blankClip(EXAMPLE_NAME), folder: EXAMPLE, logo: 'walter-p-moore/logo', photos: [0, 3, 6, 9].map((i) => photos[i].id) }
}

type Place = Pick<State, 'frame' | 'solo' | 'zoom' | 'handles'>

/** What the tab showed before it was reloaded. */
function savedPlace(): { view: Partial<Place>; project?: string } {
  try {
    const { project, frame, solo, zoom, handles } = JSON.parse(sessionStorage.getItem(PLACE) ?? '{}')
    const shape = SHAPES.find((other) => other === solo) ?? null
    return { project, view: { frame: clampFrame(Number(frame) || 0), solo: shape, zoom: shape && zoom === 'full' ? 'full' : 'fit', handles: handles !== false } }
  } catch {
    return { view: {} }
  }
}

/** The undo history from before the reload, without files that are gone since, and with options that still work. */
function savedHistory(clips: Clip[], assets: Asset[]): State['history'] {
  try {
    const saved: State['history'] = JSON.parse(sessionStorage.getItem(UNDO) ?? '{}')
    const files = new Set(assets.map((asset) => asset.id))
    const known = (id: string | null) => (id !== null && files.has(id) ? id : null)
    const repair = (step: Step): Step => ({ ...step, logo: known(step.logo), photos: step.photos.map(known), options: restoreOptions(step.options) })
    return Object.fromEntries(clips.flatMap((clip) => (saved[clip.id] ? [[clip.id, rewrite(saved[clip.id], stepOf(clip), repair)]] : [])))
  } catch {
    return {}
  }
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
    db.keepData()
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

  /** Opens another project after the open one was deleted. */
  const openNext = () => {
    const { clips, trash, sampleGone, assets } = get()
    if (clips[0]) open(clips[0])
    // The example has to stay away when it was deleted.
    else add(sampleGone || trash.some((clip) => clip.folder === EXAMPLE) ? blankClip('New customer') : exampleClip(assets))
  }

  /** Empties the places of these files in every project, also in deleted ones. */
  const clearPlaces = async (assets: Asset[]) => {
    const gone = new Set(assets.map((asset) => asset.id))
    const has = (id: string | null) => id !== null && gone.has(id)
    const uses = (clip: Step) => has(clip.logo) || clip.photos.some(has)
    const without = <T extends Step>(clip: T): T => (uses(clip) ? { ...clip, ...(has(clip.logo) && { logo: null, logoPart: null, logoShiftY: 0 }), photos: clip.photos.map((id) => (has(id) ? null : id)) } : clip)
    for (const clip of [...get().clips, ...get().trash].filter(uses)) await db.saveClip(without(clip))
    // Undo must not bring back a file that is gone.
    const history = Object.fromEntries([...get().clips, ...get().trash].flatMap((clip) => (get().history[clip.id] ? [[clip.id, rewrite(get().history[clip.id], stepOf(clip), without)]] : [])))
    endStep()
    set({ history, clips: get().clips.map(without), trash: get().trash.map(without), clip: without(get().clip) })
  }
  /** Deletes files for good. */
  const dropAssets = async (assets: Asset[]) => {
    const gone = new Set(assets.map((asset) => asset.id))
    await clearPlaces(assets)
    for (const id of gone) await db.removeFile(id)
    set({ assets: get().assets.filter((asset) => !gone.has(asset.id)) })
    assets.forEach(forget)
  }
  /** Runs a change to the Trash, and says so when it could not be saved. */
  const safely = async (change: () => Promise<void>) => {
    try {
      await change()
    } catch (error) {
      set({ error: `This could not be saved. ${message(error)}` })
    }
  }

  return {
    ready: false,
    error: null,
    clips: [],
    clip: blankClip(''),
    trash: [],
    sampleGone: localStorage.getItem(SAMPLE_GONE) !== null,
    history: {},
    assets: [],
    folder: EXAMPLE,
    swapping: null,
    customer: { name: '', logo: NO_LOGO, images: ['', '', '', ''] },
    notes: [],
    frame: 0,
    playing: false,
    backwards: false,
    loop: true,
    muted: false,
    solo: null,
    zoom: 'fit',
    handles: true,
    pointed: null,
  marking: false,

    load: async () => {
      if (get().ready) return
      const assets = sampleAssets()
      const { view, project } = savedPlace()
      try {
        const [clips, files] = await Promise.all([db.allClips(), db.allFiles()])
        // React runs this twice while developing.
        if (get().ready) return
        const owned = withFolders(clips.map((clip) => ({ ...clip, options: restoreOptions(clip.options) })))
        const folderOf = (file: db.StoredFile) => file.folder ?? (owned.find((clip) => clip.logo === file.id || clip.photos.includes(file.id)) ?? owned[0])?.folder ?? EXAMPLE
        assets.push(...files.map((file) => uploadedAsset({ ...file, folder: folderOf(file) })))
        set({ assets, clips: owned.filter((clip) => !clip.deletedAt), trash: owned.filter((clip) => clip.deletedAt).sort((a, b) => b.deletedAt! - a.deletedAt!), history: savedHistory(owned, assets), ...view, ready: true })
      } catch (error) {
        if (get().ready) return
        set({ assets, ready: true, error: `Your saved work could not be opened, so changes may be lost. ${message(error)}` })
      }
      const last = get().clips.find((clip) => clip.id === project)
      if (last) open(last)
      else openNext()
    },

    edit: async (changes) => {
      // The box and the shift belong to the logo they were made for.
      const otherLogo = changes.logo !== undefined && changes.logo !== get().clip.logo
      change(otherLogo ? { logoPart: null, logoShiftY: 0, ...changes } : changes)
      // The cursors carry it when they have no name of their own.
      if (changes.customer !== undefined) set({ customer: { ...get().customer, name: changes.customer } })
      if ('logo' in changes || 'photos' in changes) await showFiles()
    },
    undo: () => goTo(get().history[get().clip.id]?.past.at(-1), (now, { past, future }) => ({ past: past.slice(0, -1), future: [now, ...future] })),
    redo: () => goTo(get().history[get().clip.id]?.future[0], (now, { past, future }) => ({ past: [...past, now], future: future.slice(1) })),
    setOptions: (changes) => change({ options: changeOptions(get().clip.options, changes) }),
    resetOptions: () => change({ options: DEFAULT_OPTIONS, logoSize: 1, logoShiftY: 0 }),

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
          db.keepData()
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

    trashAsset: (asset) => safely(async () => {
      const deletedAt = Date.now()
      await db.markFile(asset.id, deletedAt)
      set({ assets: get().assets.map((other) => (other.id === asset.id ? { ...other, deletedAt } : other)) })
      await clearPlaces([asset])
      await showFiles()
    }),
    restoreAsset: (asset) => safely(async () => {
      await db.markFile(asset.id)
      set({ assets: get().assets.map((other) => (other.id === asset.id ? { ...other, deletedAt: undefined } : other)) })
    }),
    trashFolder: (folder) => safely(async () => {
      // The sample customer has no project when nobody made one. It gets one, so that it can be restored like the others.
      const clip = get().clips.find((other) => other.folder === folder) ?? (folder === EXAMPLE ? exampleClip(get().assets) : undefined)
      if (!clip) return
      const deleted = { ...clip, deletedAt: Date.now() }
      await db.saveClip(deleted)
      set({ clips: get().clips.filter((other) => other.id !== clip.id), trash: [deleted, ...get().trash] })
      if (get().clip.id === clip.id) openNext()
      else if (get().folder === folder) set({ folder: get().clip.folder })
    }),
    restoreFolder: (folder) => safely(async () => {
      const deleted = get().trash.find((clip) => clip.folder === folder)
      if (!deleted) return
      const clip = { ...deleted, deletedAt: undefined, updatedAt: Date.now() }
      await db.saveClip(clip)
      set({ clips: [clip, ...get().clips], trash: get().trash.filter((other) => other.id !== clip.id) })
    }),
    emptyTrash: (only) => safely(async () => {
      const folders = get().trash.filter((clip) => !only || clip.folder === only.folder)
      const inFolders = (asset: Asset) => folders.some((clip) => clip.folder === asset.folder)
      const files = get().assets.filter((asset) => asset.uploaded && (inFolders(asset) || (only ? asset.id === only.asset?.id : asset.deletedAt)))
      if (folders.some((clip) => clip.folder === EXAMPLE)) {
        localStorage.setItem(SAMPLE_GONE, 'yes')
        set({ sampleGone: true })
      }
      for (const { id } of folders) await db.removeClip(id)
      set({ trash: get().trash.filter((clip) => !folders.includes(clip)) })
      await dropAssets(files)
      await showFiles()
    }),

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
        for (const asset of inFolder(assets, clip.folder).filter((other) => other.kind !== 'sound')) {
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

    packClip: async () => {
      const { clip, assets } = get()
      try {
        // Also the ones from other folders that it uses, such as a sample logo.
        const used = (asset: Asset) => asset.id === clip.logo || clip.photos.includes(asset.id)
        const files = assets.filter((asset) => asset.kind !== 'sound' && (used(asset) || (asset.folder === clip.folder && !asset.deletedAt)))
        return packProject(clip, await Promise.all(files.map(async (asset) => ({ id: asset.id, kind: asset.kind as 'photo' | 'logo', name: asset.name, blob: await fileOf(asset) }))))
      } catch (error) {
        set({ error: `The project could not be exported. ${message(error)}` })
      }
    },
    importClip: async (file) => {
      try {
        const { project, files } = await unpackProject(file)
        // Opens every picture once, like an upload.
        for (const { kind, name, blob } of files) await (kind === 'logo' ? prepareLogo(blob) : preparePhoto(new File([blob], name, { type: blob.type })))
        const names = new Set(get().clips.map((clip) => clip.name))
        let name = project.name
        for (let i = 1; names.has(name); i++) name = `${project.name} copy${i > 1 ? ` ${i}` : ''}`
        const within = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, value))
        const blank = blankClip(project.customer)
        const clip: Clip = {
          ...blank, name, logo: project.logo, photos: project.photos, logoPart: project.logoPart,
          logoSize: within(project.logoSize, LOGO_SIZE), logoShiftY: within(project.logoShiftY, LOGO_SHIFT), options: restoreOptions(project.options),
        }
        const stored = files.map((packed, i): db.StoredFile => ({ ...packed, folder: clip.folder, addedAt: Date.now() + i }))
        await db.saveProject(clip, stored)
        db.keepData()
        set({ assets: [...get().assets, ...stored.map(uploadedAsset)], clips: [clip, ...get().clips] })
        open(clip)
      } catch (error) {
        set({ error: `The project could not be imported. ${message(error)}` })
      }
    },
  }
})

window.addEventListener('pagehide', () => {
  const { ready, clip, history, frame, solo, zoom, handles } = useStore.getState()
  // While it still loads, what was kept before is still right.
  if (!ready) return
  // An old history must not come back when there is no room for this one.
  sessionStorage.removeItem(UNDO)
  try {
    sessionStorage.setItem(PLACE, JSON.stringify({ project: clip.id, frame, solo, zoom, handles }))
    sessionStorage.setItem(UNDO, JSON.stringify(history))
  } catch {
    // The reload then starts without it.
  }
})

/** Shows one shape, or all the main ones. */
export const show = (solo: Shape | null) => useStore.setState({ solo, ...(!solo && { zoom: 'fit' }) })

/** What is still missing before the clip can be exported. */
export function missing({ logo, photos }: Clip): string | null {
  const count = photos.filter((id) => id === null).length
  const parts = [logo ? '' : 'a logo', count ? `${count} more photo${count > 1 ? 's' : ''}` : ''].filter(Boolean)
  return parts.length ? `Add ${parts.join(' and ')} to export.` : null
}

export const clampFrame = (frame: number) => Math.min(FRAMES - 1, Math.max(0, Math.round(frame)))

/** The files of a folder, without those that were moved to the Trash on their own. */
export const inFolder = (assets: Asset[], folder: string) => assets.filter((asset) => asset.folder === folder && !asset.deletedAt)

/** Everything that was deleted: folders with their files, and files on their own. A file that was deleted before its folder is only seen again when the folder is back. */
export function trashOf({ assets, trash }: Pick<State, 'assets' | 'trash'>) {
  const folders = trash.map((clip) => ({ id: clip.folder, label: clip.name || clip.customer || 'Untitled', count: inFolder(assets, clip.folder).length }))
  const files = assets.filter((asset) => asset.deletedAt && !folders.some(({ id }) => id === asset.folder)).sort((a, b) => b.deletedAt! - a.deletedAt!)
  return { folders, files }
}

/** The files that can be found in a folder of the left panel. */
export function notInTrash(state: State) {
  const folders = new Set(foldersOf(state).map(({ id }) => id))
  return state.assets.filter((asset) => !asset.deletedAt && folders.has(asset.folder))
}

/** The folders of the left panel: one for each project, and the samples. */
export function foldersOf({ clips, trash, sampleGone }: Pick<State, 'clips' | 'trash' | 'sampleGone'>) {
  const projects = clips.map(({ folder, name, customer }) => ({ id: folder, name, customer }))
  const isTwice = (customer: string) => projects.filter((other) => other.customer === customer).length > 1
  return [
    ...projects.map(({ id, name, customer }) => ({ id, label: (isTwice(customer) ? name : customer) || name || 'Untitled', isCustomer: true })),
    ...(sampleGone || [...clips, ...trash].some(({ folder }) => folder === EXAMPLE) ? [] : [{ id: EXAMPLE, label: EXAMPLE_NAME, isCustomer: true }]),
    { id: 'sample-logos', label: 'Customer logos', isCustomer: false },
    { id: 'sounds', label: 'Sounds', isCustomer: false },
  ]
}

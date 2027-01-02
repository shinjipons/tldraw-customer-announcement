import { ArrowUpDown, Copy, FileDown, FileUp, Folder, FolderOpen, Image as ImageIcon, Pencil, Play, Plus, RotateCcw, Scan, Square, Trash2, Upload, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import type { Asset } from '../lib/assets'
import type { LogoNote } from '../lib/customer'
import { exportName, save } from '../lib/exportAll'
import { PROJECT_FILE } from '../lib/projectFile'
import { foldersOf, inFolder, TRASH, trashOf, useStore } from '../lib/store'
import { BARS, waveformOf } from '../lib/waveform'
import { ask, askFor } from './Ask'
import { IconButton, INPUT, Menu } from './ui'

const NOTES: Record<LogoNote, string> = {
  'shown-in-black': 'This logo is white, so it is shown in black.',
  'partly-faint': 'Parts of this logo are too pale to see well on white.',
  'coloured-box': 'This logo sits on a coloured box. A version with a transparent background looks better.',
}
const PHOTO_FILES = 'image/jpeg,image/png,image/webp'
const LOGO_FILES = '.svg,.png,image/svg+xml,image/png'

export function AssetsPanel() {
  const [dragging, setDragging] = useState(false)
  return (
    <aside
      aria-label="Assets"
      className="relative flex min-h-0 flex-col border-r border-neutral-200 bg-white"
      onDragOver={(event) => {
        // Photos that are dragged around inside the app are not uploads.
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node) && setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        void upload([...event.dataTransfer.files])
      }}
    >
      <Projects />
      <Split top={<div className="p-2"><Folders /></div>} bottom={<Grid />} />
      <InThisClip />
      {dragging && <div className="pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-lg border-2 border-dashed border-blue-500 bg-blue-50/90 font-medium text-blue-700">Drop photos, a logo or a project file</div>}
    </aside>
  )
}

/** The folders' share of the height that they divide with the files. */
const SHARE = 0.42
const REMEMBER_SHARE = 'folders-share'
/** Neither part gets smaller than this, in pixels. */
const SMALLEST = { top: 80, bottom: 120 }

/** Two parts above each other, with a line between them to drag. The browser remembers where it was left. */
function Split({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  const [share, setShare] = useState(() => Number(localStorage.getItem(REMEMBER_SHARE)) || SHARE)
  const box = useRef<HTMLDivElement>(null)
  const above = useRef<HTMLDivElement>(null)
  /** Puts the line this many pixels below the top. */
  const place = (y: number) => {
    const { height } = box.current!.getBoundingClientRect()
    const next = Math.max(SMALLEST.top, Math.min(height - SMALLEST.bottom, y)) / height
    setShare(next)
    localStorage.setItem(REMEMBER_SHARE, String(next))
  }
  const reset = () => {
    setShare(SHARE)
    localStorage.removeItem(REMEMBER_SHARE)
  }
  return (
    <div ref={box} className="flex min-h-0 flex-1 flex-col">
      <div ref={above} className="basis-0 overflow-y-auto" style={{ flexGrow: share, minHeight: SMALLEST.top }}>{top}</div>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Height of the folders"
        aria-valuenow={Math.round(share * 100)}
        tabIndex={0}
        title="Drag to resize. Double-click to reset."
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && place(event.clientY - box.current!.getBoundingClientRect().top)}
        onDoubleClick={reset}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
          event.preventDefault()
          place(above.current!.offsetHeight + (event.key === 'ArrowUp' ? -16 : 16))
        }}
        // Only a thin line, but easy to grab.
        className="relative z-[1] h-px shrink-0 cursor-row-resize touch-none bg-neutral-200 outline-none after:absolute after:inset-x-0 after:-inset-y-1.5 hover:bg-blue-500 hover:ring-1 hover:ring-blue-500 focus-visible:bg-blue-500 focus-visible:ring-1 focus-visible:ring-blue-500 active:bg-blue-500 active:ring-1 active:ring-blue-500"
      />
      <div className="flex basis-0 flex-col" style={{ flexGrow: 1 - share, minHeight: SMALLEST.bottom }}>{bottom}</div>
    </div>
  )
}

/** Adds the files, and puts them straight into the clip. */
async function upload(all: File[], kind?: 'photo' | 'logo', slot?: number) {
  // Project files that are dropped here open instead.
  const isProject = (file: File) => file.name.endsWith(PROJECT_FILE)
  for (const file of all.filter(isProject)) await useStore.getState().importClip(file)
  const files = all.filter((file) => !isProject(file))
  if (!files.length) return
  const added = await useStore.getState().addFiles(files, kind)
  const logo = added.filter((asset) => asset.kind === 'logo').at(-1)
  if (logo) useStore.getState().edit({ logo: logo.id })
  added.filter((asset) => asset.kind === 'photo').slice(0, 4).forEach((photo, i) => {
    const { clip, usePhoto } = useStore.getState()
    // More photos than places stay in the folder, so they don't push out ones that were chosen before.
    if (i === 0 && slot !== undefined) usePhoto(photo.id, slot)
    else if (clip.photos.includes(null)) usePhoto(photo.id, clip.photos.indexOf(null))
  })
}

const countOf = (count: number) => `${count} file${count === 1 ? '' : 's'}`

/** Asks first, and then moves a customer's folder and its project to the Trash. */
async function deleteFolder(folder: string, label: string) {
  const { assets, clips } = useStore.getState()
  const project = clips.find((clip) => clip.folder === folder)
  const count = inFolder(assets, folder).length
  const what = [count ? countOf(count) : '', project ? `the project “${project.name || 'Untitled'}”` : ''].filter(Boolean).join(' and ')
  const sure = await ask({ title: `Delete “${label}”?`, text: `This moves the folder to the Trash${what ? `, along with ${what}` : ''}. You can restore it until the Trash is emptied.`, action: 'Delete folder', danger: true })
  if (sure) void useStore.getState().trashFolder(folder)
}

function useFolders() {
  const clips = useStore((s) => s.clips)
  const trash = useStore((s) => s.trash)
  const sampleGone = useStore((s) => s.sampleGone)
  return foldersOf({ clips, trash, sampleGone })
}

function useTrash() {
  const assets = useStore((s) => s.assets)
  const trash = useStore((s) => s.trash)
  return trashOf({ assets, trash })
}

function Projects() {
  const clips = useStore((s) => s.clips)
  const clip = useStore((s) => s.clip)
  const { newClip, duplicateClip, openClip, packClip, importClip, trashFolder, edit } = useStore.getState()
  const input = useRef<HTMLInputElement>(null)
  const create = async () => {
    const customer = await askFor({ title: 'New project', text: 'The project starts with the name of the customer, and gets a folder of its own.', action: 'Create project', input: { label: 'Customer name', value: '' } })
    if (customer) newClip(customer)
  }
  const rename = async () => {
    const name = await askFor({ title: 'Rename project', action: 'Rename', input: { label: 'Project name', value: clip.name } })
    if (name) void edit({ name })
  }
  const exportFile = async () => {
    const file = await packClip()
    if (file) save(file, `${exportName(clip.name || clip.customer)}${PROJECT_FILE}`)
  }
  const remove = async () => {
    const sure = await ask({ title: `Delete “${clip.name}”?`, text: 'This moves the project to the Trash, along with its folder and every file in it. You can restore it until the Trash is emptied.', action: 'Delete project', danger: true })
    if (sure) void trashFolder(clip.folder)
  }
  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b border-neutral-200 px-2">
      <select aria-label="Project" className={`${INPUT} min-w-0 flex-1 truncate font-medium`} value={clip.id} onChange={(event) => openClip(event.target.value)}>
        {clips.map(({ id, name }) => <option key={id} value={id}>{name || 'Untitled'}</option>)}
      </select>
      <Menu
        label="Project actions"
        items={[
          { icon: Plus, label: 'New project', onSelect: () => void create() },
          { icon: Pencil, label: 'Rename project', onSelect: () => void rename() },
          { icon: Copy, label: 'Duplicate project', onSelect: () => void duplicateClip() },
          { icon: FileDown, label: 'Export project file', onSelect: () => void exportFile() },
          { icon: FileUp, label: 'Import project file', onSelect: () => input.current?.click() },
          { icon: Trash2, label: 'Delete project', danger: true, onSelect: () => void remove() },
        ]}
      />
      <input
        ref={input}
        type="file"
        hidden
        accept={PROJECT_FILE}
        onChange={(event) => {
          const [file] = event.target.files ?? []
          event.target.value = ''
          if (file) void importClip(file)
        }}
      />
    </header>
  )
}

function Folders() {
  const assets = useStore((s) => s.assets)
  const folder = useStore((s) => s.folder)
  const trash = useTrash()
  return (
    <>
      <h2 className="px-2 py-1.5 text-xs font-medium text-neutral-500">Assets</h2>
      {useFolders().map(({ id, label, isCustomer }) => (
        <FolderRow key={id} id={id} label={label} icon={id === folder ? FolderOpen : Folder} count={inFolder(assets, id).length} onDelete={isCustomer ? () => void deleteFolder(id, label) : undefined} />
      ))}
      <FolderRow id={TRASH} label="Trash" icon={Trash2} count={trash.folders.length + trash.files.length} />
    </>
  )
}

function FolderRow({ id, label, icon: Icon, count, onDelete }: { id: string; label: string; icon: LucideIcon; count: number; onDelete?: () => void }) {
  const open = useStore((s) => s.folder === id)
  return (
    <div className="group relative">
      <button
        type="button"
        aria-current={open}
        onClick={() => useStore.setState({ folder: id, ...(id === TRASH && { swapping: null }) })}
        className={`flex h-8 w-full items-center gap-2 rounded-md pl-2 text-left group-hover:bg-neutral-100 aria-current:bg-neutral-100 aria-current:font-medium ${onDelete ? 'pr-9' : 'pr-2'}`}
      >
        <Icon size={16} className="shrink-0 text-neutral-500" />
        <span className="flex-1 truncate">{label}</span>
        <span className={`text-xs font-normal text-neutral-400 tabular-nums ${onDelete ? 'absolute right-2 group-hover:opacity-0 group-has-aria-expanded:opacity-0 group-has-[[aria-haspopup]:focus-visible]:opacity-0' : ''}`}>{count}</span>
      </button>
      {/* Takes the place of the number. */}
      {onDelete && (
        <div className="absolute top-0 right-0 opacity-0 group-hover:opacity-100 has-aria-expanded:opacity-100 has-focus-visible:opacity-100">
          <Menu label={`Actions for ${label}`} items={[{ icon: Trash2, label: 'Delete folder', danger: true, onSelect: onDelete }]} />
        </div>
      )}
    </div>
  )
}

/** What was deleted, to restore it or to delete it for good. */
function Trash() {
  const { folders, files } = useTrash()
  const label = useFolders()
  const { restoreFolder, restoreAsset, emptyTrash } = useStore.getState()
  const empty = folders.length + files.length === 0
  const forGood = async (title: string, text: string, action: string, only?: Parameters<typeof emptyTrash>[0]) => {
    if (await ask({ title, text: `${text} This cannot be undone.`, action, danger: true })) void emptyTrash(only)
  }
  return (
    <>
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 pr-2 pl-4">
        <h2 className="truncate font-medium">Trash</h2>
        {!empty && <button type="button" onClick={() => void forGood('Empty the Trash?', 'Everything in it is deleted for good, and removed from every project that uses it.', 'Empty Trash')} className="h-7 shrink-0 rounded-md border border-neutral-200 px-2 text-red-700 hover:bg-red-50">Empty Trash</button>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {empty && <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-6 text-center text-neutral-500">The Trash is empty. Deleted folders and files come here first.</p>}
        <ul className="-mx-2">
          {folders.map(({ id, label: name, count }) => (
            <TrashRow
              key={id}
              name={name}
              detail={`Folder, ${countOf(count)}`}
              picture={<Folder size={16} className="text-neutral-500" />}
              onRestore={() => void restoreFolder(id)}
              onDelete={() => void forGood(`Delete “${name}” for good?`, 'This deletes the project, its folder and every file in it. The files are also removed from other projects that use them.', 'Delete for good', { folder: id })}
            />
          ))}
          {files.map((asset) => (
            <TrashRow
              key={asset.id}
              name={asset.name}
              detail={`${asset.kind === 'logo' ? 'Logo' : 'Photo'} from ${label.find(({ id }) => id === asset.folder)?.label ?? 'another folder'}`}
              picture={<img src={asset.url} alt="" draggable={false} className={asset.kind === 'logo' ? 'max-h-full max-w-full object-contain p-1' : 'size-full object-cover'} />}
              onRestore={() => void restoreAsset(asset)}
              onDelete={() => void forGood(`Delete “${asset.name}” for good?`, `This deletes the ${asset.kind}.`, 'Delete for good', { asset })}
            />
          ))}
        </ul>
      </div>
    </>
  )
}

function TrashRow({ name, detail, picture, onRestore, onDelete }: { name: string; detail: string; picture: ReactNode; onRestore: () => void; onDelete: () => void }) {
  return (
    <li className="flex items-center gap-2 rounded-md py-1 pl-2 hover:bg-neutral-50">
      <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded bg-neutral-200">{picture}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate" title={name}>{name}</span>
        <span className="block truncate text-xs text-neutral-500">{detail}</span>
      </span>
      <span className="flex">
        <IconButton icon={RotateCcw} label={`Restore ${name}`} onClick={onRestore} />
        <IconButton icon={Trash2} label={`Delete ${name} for good`} className="hover:text-red-700!" onClick={onDelete} />
      </span>
    </li>
  )
}

function Grid() {
  const folder = useStore((s) => s.folder)
  const own = useStore((s) => s.clip.folder === s.folder)
  const folders = useFolders()
  const swapping = useStore((s) => s.swapping)
  const all = useStore((s) => s.assets)
  const assets = inFolder(all, folder)
  const label = folders.find(({ id }) => id === folder)?.label
  const input = useRef<HTMLInputElement>(null)
  if (folder === TRASH) return <Trash />
  return (
    <>
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 pr-2 pl-4">
        {swapping === null ? (
          <>
            <h2 className="truncate font-medium">{label}</h2>
            {/* Uploads always go to the folder of the open project. */}
            {own && (
              <button type="button" onClick={() => input.current?.click()} className="flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-neutral-200 px-2 hover:bg-neutral-50">
                <Upload size={14} /> Upload
              </button>
            )}
          </>
        ) : (
          <>
            <h2 role="status" className="truncate font-medium text-blue-700">Pick a new photo {swapping + 1}</h2>
            <button type="button" onClick={() => useStore.setState({ swapping: null })} className="h-7 shrink-0 rounded-md border border-neutral-200 px-2 hover:bg-neutral-50">Cancel</button>
          </>
        )}
        <FileInput ref={input} />
      </div>
      {/* The space at the top keeps the outlines of the first row from being cut off. */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-4">
        {assets.length === 0 && (
          <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-6 text-center text-neutral-500">
            {own ? 'Upload the customer’s logo as an SVG, and at least four photos. You can also drop them here.' : 'This folder is empty.'}
          </p>
        )}
        <ul className="grid grid-cols-2 gap-2">
          {assets.map((asset) => <li key={asset.id}>{asset.kind === 'sound' ? <SoundTile asset={asset} /> : <Tile asset={asset} />}</li>)}
        </ul>
      </div>
    </>
  )
}

/** Leave out `kind` for both: SVGs are logos then, and other pictures are photos. */
function FileInput({ ref, kind, slot }: { ref: React.Ref<HTMLInputElement>; kind?: 'photo' | 'logo'; slot?: number }) {
  return (
    <input
      ref={ref}
      type="file"
      hidden
      multiple={kind !== 'logo'}
      accept={kind === 'logo' ? LOGO_FILES : kind === 'photo' ? PHOTO_FILES : `${PHOTO_FILES},.svg,image/svg+xml`}
      onChange={(event) => {
        const files = [...(event.target.files ?? [])]
        event.target.value = ''
        void upload(files, kind, slot)
      }}
    />
  )
}

/** One sound plays at a time. */
const useSound = create<{ id: string | null }>()(() => ({ id: null }))

/** Bars around a line in the middle. */
function Waveform({ bars, className }: { bars: number[]; className: string }) {
  return (
    <svg viewBox={`0 0 ${BARS} 32`} preserveAspectRatio="none" aria-hidden className={`size-full ${className}`}>
      {bars.map((bar, i) => {
        // Silence is still a thin line.
        const height = Math.max(1, bar * 32)
        return <rect key={i} x={i + 0.2} y={16 - height / 2} width={0.6} height={height} fill="currentColor" />
      })}
    </svg>
  )
}

function SoundTile({ asset }: { asset: Asset }) {
  const playing = useSound((s) => s.id === asset.id)
  /** The dark waveform on top of the grey one, as far as the sound has played. */
  const played = useRef<HTMLSpanElement>(null)
  const [bars, setBars] = useState<number[] | null>(null)
  useEffect(() => {
    let gone = false
    // Without a waveform the sound can still be played.
    waveformOf(asset).then((made) => !gone && setBars(made), () => {})
    return () => void (gone = true)
  }, [asset])
  useEffect(() => {
    if (!playing) return
    const audio = new Audio(asset.url)
    const [from, to] = asset.part ?? [0, Infinity]
    audio.currentTime = from
    const stop = () => useSound.setState((s) => (s.id === asset.id ? { id: null } : s))
    audio.addEventListener('ended', stop)
    audio.play().catch(stop)
    let request = 0
    const draw = () => {
      const end = Math.min(to, audio.duration || Infinity)
      if (audio.currentTime >= end) return stop()
      if (played.current) played.current.style.clipPath = `inset(0 ${100 - 100 * Math.max(0, (audio.currentTime - from) / (end - from))}% 0 0)`
      request = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(request)
      audio.removeEventListener('ended', stop)
      audio.pause()
      stop()
    }
  }, [playing, asset])
  const Icon = playing ? Square : Play
  return (
    <button type="button" aria-pressed={playing} title={playing ? 'Stop' : `Listen to ${asset.name}`} onClick={() => useSound.setState({ id: playing ? null : asset.id })} className="group block w-full text-left">
      <span className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-md border border-neutral-200 bg-neutral-50 group-hover:border-neutral-400">
        {bars && <span className="absolute inset-x-2.5 top-7 bottom-3"><Waveform bars={bars} className="text-neutral-400" /></span>}
        {bars && playing && <span ref={played} style={{ clipPath: 'inset(0 100% 0 0)' }} className="absolute inset-x-2.5 top-7 bottom-3"><Waveform bars={bars} className="text-neutral-900" /></span>}
        <Icon size={12} className="absolute top-2.5 left-2.5 fill-current text-neutral-600" />
      </span>
      <span className="mt-1 block truncate text-xs text-neutral-600">{asset.name}</span>
    </button>
  )
}

/** What is being dragged. Browsers hide it until the drop. */
let dragged: { photo?: string; slot?: number; to?: number } = {}

function Tile({ asset }: { asset: Asset }) {
  const place = useStore((s) => (asset.kind === 'photo' ? s.clip.photos.indexOf(asset.id) : -1))
  const isLogo = useStore((s) => s.clip.logo === asset.id)
  const used = place >= 0 || isLogo
  const { usePhoto, edit, trashAsset } = useStore.getState()
  const swapping = useStore((s) => s.swapping !== null)
  const use = () => (asset.kind === 'photo' ? usePhoto(asset.id) : void edit({ logo: asset.id }))
  const remove = async () => {
    const sure = await ask({ title: `Delete “${asset.name}”?`, text: `This moves the ${asset.kind} to the Trash, and takes it out of every project that uses it. You can restore it until the Trash is emptied.`, action: `Delete ${asset.kind}`, danger: true })
    if (sure) void trashAsset(asset)
  }
  return (
    <div className="group relative">
      <button
        type="button"
        onClick={use}
        disabled={swapping && asset.kind === 'logo'}
        draggable={asset.kind === 'photo'}
        onDragStart={(event) => {
          dragged = { photo: asset.id }
          event.dataTransfer.setData('text/plain', asset.name)
        }}
        onDragEnd={() => (dragged = {})}
        title={swapping ? `Swap in ${asset.name}` : `Use ${asset.name} in the clip`}
        className="block w-full text-left disabled:opacity-30"
      >
        <span className={`grid aspect-[4/3] place-items-center overflow-hidden rounded-md border bg-neutral-50 ${used ? 'border-blue-500 ring-1 ring-blue-500' : 'border-neutral-200 group-hover:border-neutral-400'}`}>
          {asset.kind === 'photo' && <img src={asset.url} alt="" draggable={false} loading="lazy" className="size-full object-cover" />}
          {/* On grey, so that white logos can be seen too. */}
          {asset.kind === 'logo' && <span className="grid size-full place-items-center bg-neutral-300 p-3"><img src={asset.url} alt="" draggable={false} loading="lazy" className="max-h-full max-w-full object-contain" /></span>}
        </span>
        <span className="mt-1 flex items-center gap-1.5 text-xs text-neutral-600">
          <span className="min-w-0 flex-1 truncate">{asset.name}</span>
          {asset.kind === 'logo' && asset.type && <span className="shrink-0 rounded bg-neutral-200 px-1 text-[10px] leading-4 font-medium text-neutral-600">{asset.type}</span>}
        </span>
      </button>
      {used && <span className="pointer-events-none absolute top-1.5 left-1.5 rounded bg-blue-600 px-1.5 text-[11px] leading-5 font-medium text-white">{isLogo ? 'Logo' : place + 1}</span>}
      {asset.uploaded && (
        <button
          type="button"
          aria-label={`Delete ${asset.name}`}
          title="Delete"
          onClick={() => void remove()}
          className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded bg-white/90 text-neutral-700 opacity-0 shadow-sm group-hover:opacity-100 hover:text-red-600 focus-visible:opacity-100"
        >
          <Trash2 size={13} />
        </button>
      )}
    </div>
  )
}

// The corners follow those of the box around them: its 8 px, less its border of 1 px and the gap of 4 px.
const LOGO_BUTTON = 'flex flex-col items-center justify-center gap-0.5 rounded-[3px] bg-neutral-100 text-xs font-medium text-neutral-900 hover:bg-neutral-200 focus-visible:outline-offset-0'

function InThisClip() {
  const clip = useStore((s) => s.clip)
  const assets = useStore((s) => s.assets)
  const notes = useStore((s) => s.notes)
  const swapping = useStore((s) => s.swapping)
  const logo = assets.find((asset) => asset.id === clip.logo)
  const logoInput = useRef<HTMLInputElement>(null)
  /** While a photo is dragged: where it was, and where it would go. */
  const [move, setMove] = useState<{ from: number; to: number } | null>(null)
  const order = clip.photos.map((_, i) => i)
  if (move) order.splice(move.to, 0, ...order.splice(move.from, 1))

  useEffect(() => {
    if (swapping === null) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && useStore.setState({ swapping: null })
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [swapping])

  return (
    <section aria-label="In this clip" className="shrink-0 border-t border-neutral-200 bg-neutral-50 p-4">
      <h2 className="mb-2 font-medium">In this clip</h2>
      {logo ? (
        <div className="group relative mb-2 grid h-14 place-items-center overflow-hidden rounded-lg border border-neutral-200 bg-white px-4 py-2">
          <img src={logo.url} alt={`Logo: ${logo.name}`} draggable={false} className={`max-h-9 max-w-full object-contain ${notes.includes('shown-in-black') ? 'brightness-0' : ''}`} />
          {/* Together the two buttons cover the logo. The white behind them keeps it from showing in the gaps. */}
          <div className="absolute inset-0 grid grid-cols-2 gap-1 p-1 bg-white opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100 has-focus-visible:opacity-100">
            <button type="button" title="Replace it with a logo from your computer" onClick={() => logoInput.current?.click()} className={LOGO_BUTTON}><Upload size={16} /> Upload logo</button>
            <button type="button" title="Change logo bounds" onClick={() => useStore.setState({ marking: true, playing: false })} className={LOGO_BUTTON}><Scan size={16} /> Change bounds</button>
          </div>
        </div>
      ) : (
        <button type="button" title="Upload a logo" onClick={() => logoInput.current?.click()} className="mb-2 flex h-14 w-full items-center justify-center gap-1.5 rounded-md border border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400"><Upload size={14} /> Upload logo</button>
      )}
      <FileInput ref={logoInput} kind="logo" />
      {notes.map((note) => <p key={note} className="mb-2 text-xs text-amber-800">{NOTES[note]}</p>)}
      {/* The whole row takes the drop, so letting go between two photos works too. */}
      <div
        className="-m-2 grid grid-cols-4 gap-2 p-2"
        onDragEnter={(event) => dragged.slot !== undefined && event.preventDefault()}
        onDragOver={(event) => dragged.slot !== undefined && event.preventDefault()}
        onDrop={(event) => {
          const { slot, to } = dragged
          if (slot === undefined) return
          event.preventDefault()
          if (to !== undefined && to !== slot) useStore.getState().movePhoto(slot, to)
          setMove(null)
        }}
      >
        {clip.photos.map((id, from) => (
          <PhotoSlot
            key={from}
            index={from}
            // Only moved with CSS, because browsers end a drag when its element moves in the page.
            place={order.indexOf(from)}
            photo={assets.find((asset) => asset.id === id)}
            moving={move?.from === from}
            onMove={() => dragged.slot === from && setMove({ from, to: dragged.to ?? from })}
            onOver={() => {
              if (dragged.slot === undefined) return
              dragged.to = order.indexOf(from)
              setMove({ from: dragged.slot, to: dragged.to })
            }}
            onEnd={() => setMove(null)}
          />
        ))}
      </div>
    </section>
  )
}

function PhotoSlot({ index, place, photo, moving, onMove, onOver, onEnd }: { index: number; place: number; photo?: Asset; moving: boolean; onMove: () => void; onOver: () => void; onEnd: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const swapping = useStore((s) => s.swapping)
  const { usePhoto, clearPhoto, clip } = useStore.getState()
  // The second photo grows to cover the canvas. See HAND in layout.ts.
  const title = `Photo ${index + 1}${index === 1 ? ', the large one with the message' : ''}`
  const active = swapping === index
  /** Also opens the project's folder, where its other photos are, or the folder of this photo while that one has none. */
  const toggleSwap = () => {
    const hasPhotos = inFolder(useStore.getState().assets, clip.folder).some((asset) => asset.kind === 'photo')
    useStore.setState(active ? { swapping: null } : { swapping: index, folder: hasPhotos ? clip.folder : (photo?.folder ?? clip.folder) })
  }
  const click = () => {
    if (!photo) input.current?.click()
    // While swapping, another photo of the clip changes places with it.
    else if (swapping !== null && !active) usePhoto(photo.id)
    else toggleSwap()
  }
  const small = 'grid h-5 w-[18px] place-items-center hover:bg-neutral-600'
  return (
    <div
      style={{ order: place }}
      className={`group relative ${moving ? 'opacity-40' : ''}`}
      onDragEnter={(event) => {
        if (dragged.photo) event.preventDefault()
        else if (dragged.slot !== undefined) onOver()
      }}
      onDragOver={(event) => dragged.photo && event.preventDefault()}
      onDrop={(event) => {
        if (!dragged.photo) return
        event.preventDefault()
        usePhoto(dragged.photo, index)
      }}
    >
      <button
        type="button"
        title={photo ? `${title}. Drag to reorder.` : `${title}. Upload it, or pick one above.`}
        aria-label={title}
        aria-pressed={active}
        onClick={click}
        draggable={!!photo}
        onDragStart={(event) => {
          dragged = { slot: index }
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData('text/plain', title)
          // Chrome ends the drag if the page changes right away.
          setTimeout(onMove)
        }}
        onDragEnd={() => {
          dragged = {}
          onEnd()
        }}
        className={`grid aspect-square w-full place-items-center overflow-hidden rounded-md border bg-white ${active ? 'border-blue-500 ring-2 ring-blue-500' : photo ? 'border-neutral-200' : 'border-dashed border-neutral-300'}`}
      >
        {photo ? <img src={photo.url} alt="" draggable={false} className="size-full object-cover" /> : <ImageIcon size={16} className="text-neutral-400" />}
      </button>
      {photo && (
        <div className={`absolute -top-1.5 -right-1.5 flex rounded-full bg-neutral-900 text-white group-hover:opacity-100 has-focus-visible:opacity-100 ${active ? '' : 'opacity-0'}`}>
          <button type="button" aria-label={`Swap photo ${index + 1}`} title="Swap with another photo" aria-pressed={active} onClick={toggleSwap} className={`${small} rounded-l-full pl-0.5 aria-pressed:bg-blue-600`}>
            <ArrowUpDown size={12} />
          </button>
          <button type="button" aria-label={`Remove photo ${index + 1}`} title="Remove" onClick={() => clearPhoto(index)} className={`${small} rounded-r-full pr-0.5`}>
            <X size={12} />
          </button>
        </div>
      )}
      <FileInput ref={input} kind="photo" slot={index} />
    </div>
  )
}

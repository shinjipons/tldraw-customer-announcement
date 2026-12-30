import { Copy, Folder, FolderOpen, Image as ImageIcon, Plus, Trash2, Upload, Volume2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { FOLDERS, type Asset } from '../lib/assets'
import type { LogoNote } from '../lib/customer'
import { useStore } from '../lib/store'
import { IconButton, INPUT } from './ui'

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
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node) && setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        const { folder } = useStore.getState()
        void upload([...event.dataTransfer.files], folder === 'logos' ? 'logo' : undefined)
      }}
    >
      <Announcements />
      <div className="min-h-0 flex-1 overflow-y-auto border-b border-neutral-200 p-2"><Folders /></div>
      <div className="flex min-h-0 flex-[1.4] flex-col"><Grid /></div>
      <InThisClip />
      {dragging && <div className="pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-lg border-2 border-dashed border-blue-500 bg-blue-50/90 font-medium text-blue-700">Drop photos or a logo</div>}
    </aside>
  )
}

/** Adds the files, and puts them straight into the clip. */
async function upload(files: File[], kind?: 'photo' | 'logo', slot?: number) {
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

function Announcements() {
  const clips = useStore((s) => s.clips)
  const clip = useStore((s) => s.clip)
  const { newClip, duplicateClip, openClip, deleteClip } = useStore.getState()
  return (
    <header className="flex h-12 shrink-0 items-center gap-0.5 border-b border-neutral-200 px-2">
      <select aria-label="Announcement" className={`${INPUT} mr-1 min-w-0 font-medium`} value={clip.id} onChange={(event) => openClip(event.target.value)}>
        {clips.map(({ id, name }) => <option key={id} value={id}>{name || 'Untitled'}</option>)}
      </select>
      <IconButton icon={Plus} label="New announcement" onClick={newClip} />
      <IconButton icon={Copy} label="Duplicate announcement" onClick={duplicateClip} />
      <IconButton icon={Trash2} label="Delete announcement" onClick={() => confirm(`Delete the announcement for ${clip.name || 'this customer'}? This cannot be undone.`) && void deleteClip()} />
    </header>
  )
}

function Folders() {
  const assets = useStore((s) => s.assets)
  const folder = useStore((s) => s.folder)
  return FOLDERS.map(({ group, folders }) => (
    <div key={group} className="mb-2">
      <h2 className="px-2 py-1.5 text-xs font-medium text-neutral-500">{group}</h2>
      {folders.map(({ id, label }) => {
        const open = id === folder
        const Icon = open ? FolderOpen : Folder
        return (
          <button
            key={id}
            type="button"
            aria-current={open}
            onClick={() => useStore.setState({ folder: id })}
            className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-neutral-100 aria-current:bg-neutral-100 aria-current:font-medium"
          >
            <Icon size={16} className="text-neutral-500" />
            <span className="flex-1 truncate">{label}</span>
            <span className="text-xs text-neutral-400 tabular-nums">{assets.filter((asset) => asset.folder === id).length}</span>
          </button>
        )
      })}
    </div>
  ))
}

function Grid() {
  const folder = useStore((s) => s.folder)
  const all = useStore((s) => s.assets)
  const assets = all.filter((asset) => asset.folder === folder)
  const label = FOLDERS.flatMap((group) => group.folders).find(({ id }) => id === folder)?.label
  const input = useRef<HTMLInputElement>(null)
  const logos = folder === 'logos' || folder === 'sample-logos'
  return (
    <>
      <div className="flex h-11 shrink-0 items-center justify-between pr-2 pl-4">
        <h2 className="font-medium">{label}</h2>
        <button type="button" onClick={() => input.current?.click()} className="flex h-7 items-center gap-1.5 rounded-md border border-neutral-200 px-2 hover:bg-neutral-50">
          <Upload size={14} /> {logos ? 'Upload logo' : 'Upload photos'}
        </button>
        <FileInput ref={input} kind={logos ? 'logo' : 'photo'} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {assets.length === 0 && (
          <p className="rounded-lg border border-dashed border-neutral-300 px-4 py-6 text-center text-neutral-500">
            {logos ? 'Upload the customer’s logo as an SVG.' : 'Upload at least four photos, or drop them here.'}
          </p>
        )}
        <ul className="grid grid-cols-2 gap-2">
          {assets.map((asset) => <li key={asset.id}><Tile asset={asset} /></li>)}
        </ul>
      </div>
    </>
  )
}

function FileInput({ ref, kind, slot }: { ref: React.Ref<HTMLInputElement>; kind: 'photo' | 'logo'; slot?: number }) {
  return (
    <input
      ref={ref}
      type="file"
      hidden
      multiple={kind === 'photo'}
      accept={kind === 'photo' ? PHOTO_FILES : LOGO_FILES}
      onChange={(event) => {
        const files = [...(event.target.files ?? [])]
        event.target.value = ''
        void upload(files, kind, slot)
      }}
    />
  )
}

let playing: HTMLAudioElement | undefined
function listen(url: string) {
  playing?.pause()
  playing = new Audio(url)
  void playing.play()
}

function Tile({ asset }: { asset: Asset }) {
  const place = useStore((s) => (asset.kind === 'photo' ? s.clip.photos.indexOf(asset.id) : -1))
  const isLogo = useStore((s) => s.clip.logo === asset.id)
  const used = place >= 0 || isLogo
  const { usePhoto, edit, deleteAsset } = useStore.getState()
  const use = () => {
    if (asset.kind === 'photo') usePhoto(asset.id)
    else if (asset.kind === 'logo') edit({ logo: asset.id })
    else listen(asset.url)
  }
  return (
    <div className="group relative">
      <button
        type="button"
        onClick={use}
        draggable={asset.kind === 'photo'}
        onDragStart={(event) => event.dataTransfer.setData('text/asset', asset.id)}
        title={asset.kind === 'sound' ? `Listen to ${asset.name}` : `Use ${asset.name} in the clip`}
        className="block w-full text-left"
      >
        <span className={`grid aspect-[4/3] place-items-center overflow-hidden rounded-md border bg-neutral-50 ${used ? 'border-blue-500 ring-1 ring-blue-500' : 'border-neutral-200 group-hover:border-neutral-400'}`}>
          {asset.kind === 'sound' && <Volume2 size={20} className="text-neutral-500" />}
          {asset.kind === 'photo' && <img src={asset.url} alt="" loading="lazy" className="size-full object-cover" />}
          {/* On grey, so that white logos can be seen too. */}
          {asset.kind === 'logo' && <span className="grid size-full place-items-center bg-neutral-300 p-3"><img src={asset.url} alt="" loading="lazy" className="max-h-full max-w-full object-contain" /></span>}
        </span>
        <span className="mt-1 block truncate text-xs text-neutral-600">{asset.name}</span>
      </button>
      {used && <span className="pointer-events-none absolute top-1.5 left-1.5 rounded bg-blue-600 px-1.5 text-[11px] leading-5 font-medium text-white">{isLogo ? 'Logo' : place + 1}</span>}
      {asset.uploaded && (
        <button
          type="button"
          aria-label={`Delete ${asset.name}`}
          title="Delete"
          onClick={() => confirm(`Delete ${asset.name}? It is also removed from every announcement that uses it.`) && void deleteAsset(asset)}
          className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded bg-white/90 text-neutral-700 opacity-0 shadow-sm group-hover:opacity-100 hover:text-red-600 focus-visible:opacity-100"
        >
          <Trash2 size={13} />
        </button>
      )}
    </div>
  )
}

function InThisClip() {
  const clip = useStore((s) => s.clip)
  const assets = useStore((s) => s.assets)
  const notes = useStore((s) => s.notes)
  const slot = useStore((s) => s.slot)
  const logo = assets.find((asset) => asset.id === clip.logo)
  const logoInput = useRef<HTMLInputElement>(null)
  return (
    <section aria-label="In this clip" className="shrink-0 border-t border-neutral-200 bg-neutral-50 p-4">
      <h2 className="mb-2 font-medium">In this clip</h2>
      <button type="button" title="Upload a logo" onClick={() => logoInput.current?.click()} className="mb-2 grid h-14 w-full place-items-center rounded-md border border-neutral-200 bg-white px-4 py-2 hover:border-neutral-400">
        {logo ? <img src={logo.url} alt={`Logo: ${logo.name}`} className={`max-h-9 max-w-full object-contain ${notes.includes('shown-in-black') ? 'brightness-0' : ''}`} /> : <span className="flex items-center gap-1.5 text-neutral-600"><Upload size={14} /> Upload SVG logo</span>}
      </button>
      <FileInput ref={logoInput} kind="logo" />
      {notes.map((note) => <p key={note} className="mb-2 text-xs text-amber-800">{NOTES[note]}</p>)}
      <div className="grid grid-cols-4 gap-2">
        {clip.photos.map((id, i) => <PhotoSlot key={i} index={i} photo={assets.find((asset) => asset.id === id)} active={slot === i} />)}
      </div>
    </section>
  )
}

function PhotoSlot({ index, photo, active }: { index: number; photo?: Asset; active: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const { usePhoto, clearPhoto } = useStore.getState()
  // The second photo grows to cover the canvas. See HAND in layout.ts.
  const title = `Photo ${index + 1}${index === 1 ? ', the large one with the message' : ''}`
  return (
    <div
      className="group relative"
      onDragOver={(event) => event.dataTransfer.types.includes('text/asset') && event.preventDefault()}
      onDrop={(event) => {
        const id = event.dataTransfer.getData('text/asset')
        if (!id) return
        event.preventDefault()
        event.stopPropagation()
        usePhoto(id, index)
      }}
    >
      <button
        type="button"
        title={photo ? `${title}. Pick another photo above to replace it.` : `${title}. Upload it, or pick one above.`}
        aria-label={title}
        aria-pressed={active}
        onClick={() => (photo ? useStore.setState({ slot: index }) : input.current?.click())}
        className={`grid aspect-square w-full place-items-center overflow-hidden rounded-md border bg-white ${active ? 'border-blue-500 ring-1 ring-blue-500' : photo ? 'border-neutral-200' : 'border-dashed border-neutral-300'}`}
      >
        {photo ? <img src={photo.url} alt="" className="size-full object-cover" /> : <ImageIcon size={16} className="text-neutral-400" />}
      </button>
      {photo && (
        <button type="button" aria-label={`Remove photo ${index + 1}`} title="Remove" onClick={() => clearPhoto(index)} className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-neutral-900 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100">
          <X size={12} />
        </button>
      )}
      <FileInput ref={input} kind="photo" slot={index} />
    </div>
  )
}

import { staticFile } from 'remotion'
import { CUSTOMERS, type Logo } from '../../remotion/customers'
import { prepareLogo, preparePhoto, type LogoNote } from './customer'
import type { StoredFile } from './db'

/** The folder of the example project. It comes with the app. */
export const EXAMPLE = 'walter-p-moore'

export interface Asset {
  id: string
  kind: 'photo' | 'logo' | 'sound'
  folder: string
  name: string
  /** The type of the file, such as "SVG". Empty when it is not known. */
  type: string
  url: string
  /** Uploaded here, so it can be deleted. */
  uploaded: boolean
  /** When it was moved to the Trash on its own. Files in a deleted folder don't have it. */
  deletedAt?: number
  /** Only for long recordings: the seconds that the clip uses. See trimBefore in Reveal.tsx. */
  part?: [number, number]
}

const typeOf = (path: string) => path.slice(path.lastIndexOf('.') + 1).toUpperCase()

const titled = (path: string) => {
  const words = path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, '').replaceAll('-', ' ')
  return words[0].toUpperCase() + words.slice(1)
}

const logoFiles = import.meta.glob<string>('../../sample-logos/*.{svg,png}', { query: '?url', import: 'default', eager: true })
const walter = CUSTOMERS['walter-p-moore']
const SOUNDS = ['pad-lightwaves.mp3', 'pad-warm.mp3', 'pad-glassy.mp3', 'pad-drift.mp3', 'pad-glass.mp3', 'marker-strokes.mp3', 'stack-dial-1.wav', 'stack-key-1.wav', 'click.wav']
const PARTS: Record<string, Asset['part']> = { 'pad-lightwaves.mp3': [44, 52], 'pad-glass.mp3': [0.7, 2.4] }

/** The files that come with the app. */
export const sampleAssets = (): Asset[] => [
  { id: 'walter-p-moore/logo', kind: 'logo', folder: EXAMPLE, name: 'Logo', type: typeOf(walter.logo.src), url: staticFile(walter.logo.src), uploaded: false },
  ...walter.images.map((path): Asset => ({ id: `walter-p-moore/${titled(path)}`, kind: 'photo', folder: EXAMPLE, name: titled(path), type: typeOf(path), url: staticFile(path), uploaded: false })),
  ...Object.entries(logoFiles).map(([path, url]): Asset => ({ id: `sample-logos/${titled(path)}`, kind: 'logo', folder: 'sample-logos', name: titled(path), type: typeOf(path), url, uploaded: false })),
  ...SOUNDS.map((file): Asset => ({ id: `sounds/${titled(file)}`, kind: 'sound', folder: 'sounds', name: titled(file), type: typeOf(file), url: staticFile(`sounds/${file}`), uploaded: false, part: PARTS[file] })),
]

export const uploadedAsset = ({ id, folder, kind, name, blob, deletedAt }: StoredFile): Asset => ({
  id,
  kind,
  folder,
  name,
  // From a type like "image/svg+xml".
  type: blob.type.replace(/^.*\/|\+.*$/g, '').toUpperCase(),
  url: URL.createObjectURL(blob),
  uploaded: true,
  deletedAt,
})

export interface ReadyLogo {
  logo: Logo
  notes: LogoNote[]
}

const logos = new Map<string, Promise<ReadyLogo>>()
const photos = new Map<string, Promise<string>>()

/** Remembers the result, unless it failed. */
function once<T>(cache: Map<string, Promise<T>>, id: string, make: () => Promise<T>): Promise<T> {
  const known = cache.get(id)
  if (known) return known
  const made = make()
  cache.set(id, made)
  made.catch(() => cache.delete(id))
  return made
}

export const fileOf = async ({ url, name }: Asset) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${name} could not be loaded.`)
  return response.blob()
}

export const readyLogo = (asset: Asset) => once(logos, asset.id, async () => prepareLogo(await fileOf(asset)))
/** Sample photos already have the right size. */
export const readyPhoto = (asset: Asset) => once(photos, asset.id, async () => (asset.uploaded ? URL.createObjectURL(await preparePhoto(new File([await fileOf(asset)], asset.name))) : asset.url))

/** Frees the memory of a deleted file. */
export function forget(asset: Asset) {
  URL.revokeObjectURL(asset.url)
  photos.get(asset.id)?.then((url) => URL.revokeObjectURL(url), () => {})
  photos.delete(asset.id)
  logos.delete(asset.id)
}

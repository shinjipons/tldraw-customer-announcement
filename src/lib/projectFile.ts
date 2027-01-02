import { z } from 'zod'
import { MIN_PHOTOS } from './customer'
import type { Clip, StoredFile } from './db'

/** The end of the name of a project file. */
export const PROJECT_FILE = '.announcement'

/** Every project file starts with this, and the number goes up when older apps can no longer read it. */
const MARK = 'tldraw-announcement'
const VERSION = 1
/** The first line says how long the settings are. This is more than it ever needs. */
const LINE = 64

const share = z.number().min(0).max(1)
/** What is in the file before the pictures. `logo` and `photos` are places in the list of files. */
const schema = z.object({
  name: z.string(),
  customer: z.string(),
  logo: z.number().nullable(),
  logoSize: z.number(),
  logoPart: z.object({ x: share, y: share, w: share, h: share }).nullable(),
  logoShiftY: z.number(),
  photos: z.array(z.number().nullable()).length(MIN_PHOTOS),
  // Checked one by one when it is opened, because it may come from an older or newer app.
  options: z.unknown(),
  files: z.array(z.object({ kind: z.enum(['photo', 'logo']), name: z.string(), type: z.string().regex(/^(image\/[\w.+-]+)?$/), size: z.number().int().positive() })),
})

export type PackedFile = Pick<StoredFile, 'id' | 'kind' | 'name' | 'blob'>
type Project = Pick<Clip, 'name' | 'customer' | 'logo' | 'logoSize' | 'logoPart' | 'logoShiftY' | 'photos' | 'options'>

/** Puts a project and its files in one file: a line with the length of the settings, the settings as JSON, and then the pictures as they are. */
export function packProject(project: Project, files: PackedFile[]): Blob {
  const placeOf = (id: string | null) => {
    const place = files.findIndex((file) => file.id === id)
    return place < 0 ? null : place
  }
  const { name, customer, logo, logoSize, logoPart, logoShiftY, photos, options } = project
  const settings: z.infer<typeof schema> = {
    name, customer, logo: placeOf(logo), logoSize, logoPart, logoShiftY, photos: photos.map(placeOf), options,
    files: files.map(({ kind, name, blob }) => ({ kind, name, type: blob.type.startsWith('image/') ? blob.type.split(';')[0] : '', size: blob.size })),
  }
  const json = new Blob([JSON.stringify(settings)])
  return new Blob([`${MARK} ${VERSION} ${json.size}\n`, json, ...files.map(({ blob }) => blob)], { type: 'application/octet-stream' })
}

/** Reads a project file. Its files get new ids, so that the same project can be opened twice. */
export async function unpackProject(opened: File): Promise<{ project: Project; files: PackedFile[] }> {
  // A copy, so the pictures still show after the file on the computer is moved or deleted.
  const file = new File([await opened.arrayBuffer()], opened.name)
  const [line] = (await file.slice(0, LINE).text()).split('\n')
  const [mark, version, length] = line.split(' ')
  if (mark !== MARK) throw new Error(`${file.name} is not a project file. Those end in ${PROJECT_FILE}.`)
  if (Number(version) > VERSION) throw new Error(`${file.name} is from a newer version of this app. Reload the page, and try again.`)
  const damaged = new Error(`${file.name} is damaged or incomplete.`)
  let at = line.length + 1
  const json = await file.slice(at, (at += Number(length))).text()
  let settings: z.infer<typeof schema>
  try {
    settings = schema.parse(JSON.parse(json))
  } catch {
    throw damaged
  }
  const files = settings.files.map(({ kind, name, type, size }) => ({ id: crypto.randomUUID() as string, kind, name, blob: file.slice(at, (at += size), type) }))
  if (at !== file.size) throw damaged
  const idOf = (place: number | null, kind: StoredFile['kind']) => {
    if (place === null) return null
    if (files[place]?.kind !== kind) throw damaged
    return files[place].id
  }
  return { project: { ...settings, logo: idOf(settings.logo, 'logo'), photos: settings.photos.map((place) => idOf(place, 'photo')) }, files }
}

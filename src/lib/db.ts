import { openDB, type DBSchema } from 'idb'
import type { Part } from './customer'

export interface Clip {
  id: string
  /** Only for the list of projects. */
  name: string
  /** Names the project's folder, its exported files, and cursors without a name of their own. */
  customer: string
  /** Where its uploads go. */
  folder: string
  logo: string | null
  /** 1 fills the space that a logo gets. */
  logoSize: number
  /** The part of the logo that the clip centres and sizes it by, or null for all of it. */
  logoPart: Part | null
  /** Moves the logo down where it is beside tldraw, or up when negative, as a share of the height of the tldraw logo. */
  logoShiftY: number
  /** Asset ids, one for each place in the row. */
  photos: (string | null)[]
  options: unknown
  updatedAt: number
  /** When it was moved to the Trash, along with its folder. */
  deletedAt?: number
}

export interface StoredFile {
  id: string
  folder: string
  kind: 'photo' | 'logo'
  name: string
  blob: Blob
  addedAt: number
  /** When it was moved to the Trash on its own. */
  deletedAt?: number
}

interface Schema extends DBSchema {
  clips: { key: string; value: Clip }
  files: { key: string; value: StoredFile }
}

const db = openDB<Schema>('customer-announcements', 1, {
  upgrade(database) {
    database.createObjectStore('clips', { keyPath: 'id' })
    database.createObjectStore('files', { keyPath: 'id' })
  },
})

export const allClips = async () => (await (await db).getAll('clips')).sort((a, b) => b.updatedAt - a.updatedAt)
export const saveClip = async (clip: Clip) => void (await (await db).put('clips', clip))
/** Saves a project with its files: all of it, or nothing when there is no room. */
export async function saveProject(clip: Clip, files: StoredFile[]) {
  const change = (await db).transaction(['clips', 'files'], 'readwrite')
  await Promise.all([change.objectStore('clips').put(clip), ...files.map((file) => change.objectStore('files').put(file)), change.done])
}
export const removeClip = async (id: string) => (await db).delete('clips', id)
export const allFiles = async () => (await (await db).getAll('files')).sort((a, b) => a.addedAt - b.addedAt)
export const saveFile = async (file: StoredFile) => void (await (await db).put('files', file))
/** Moves a file to the Trash, or back when there is no time. */
export async function markFile(id: string, deletedAt?: number) {
  const change = (await db).transaction('files', 'readwrite')
  const file = await change.store.get(id)
  if (file) await change.store.put({ ...file, deletedAt })
  await change.done
}
export const removeFile = async (id: string) => (await db).delete('files', id)

let asked = false
/** Asks the browser not to delete what is saved here when the disk fills up. Firefox shows a question, so this waits until there is work to keep. */
export function keepData() {
  if (asked) return
  asked = true
  // Browsers only have this over HTTPS or on localhost. They may say no, and then everything still works.
  void navigator.storage?.persist?.().catch(() => {})
}

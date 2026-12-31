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
  /** Asset ids, one for each place in the row. */
  photos: (string | null)[]
  options: unknown
  updatedAt: number
}

export interface StoredFile {
  id: string
  folder: string
  kind: 'photo' | 'logo'
  name: string
  blob: Blob
  addedAt: number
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
export const removeClip = async (id: string) => (await db).delete('clips', id)
export const allFiles = async () => (await (await db).getAll('files')).sort((a, b) => a.addedAt - b.addedAt)
export const saveFile = async (file: StoredFile) => void (await (await db).put('files', file))
export const removeFile = async (id: string) => (await db).delete('files', id)

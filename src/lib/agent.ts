import { z } from 'zod'
import { create } from 'zustand'
import { SHAPES, type Shape } from '../../remotion/shots'
import { DURATION } from '../../remotion/timeline'
import { cleanPart, customerFor, SMALLEST_PART } from './customer'
import { FPS, stillOf } from './exportClip'
import { endStep } from './history'
import { pictureOf } from './logoPicture'
import { changeOptions, optionsSchema, settingsFor, type Changes } from './options'
import { clampFrame, LOGO_SHIFT, LOGO_SIZE, missing, notInTrash, useStore } from './store'

/** The MCP server in mcp/server.mjs listens here, on this computer only. */
const ADDRESS = 'ws://127.0.0.1:4177'
const REMEMBER = 'agent-connected'

export const useAgent = create<{ status: 'off' | 'waiting' | 'connected' }>()(() => ({ status: 'off' }))

const id = z.string()
const requests = {
  get_clip: z.object({}),
  list_assets: z.object({ folder: z.string().optional() }),
  add_files: z.object({ files: z.array(z.object({ name: z.string(), type: z.string(), data: z.string() })).min(1).max(12) }),
  set_photos: z.object({ photos: z.array(id.nullable()).length(4) }),
  set_logo: z.object({ logo: id }),
  view_logo: z.object({}),
  set_logo_part: z.object({
    part: z
      .object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), w: z.number().min(SMALLEST_PART).max(1), h: z.number().min(SMALLEST_PART).max(1) })
      .refine(({ x, y, w, h }) => x + w <= 1.001 && y + h <= 1.001, 'The box reaches past the logo: x + w and y + h can be 1 at most.')
      .nullable(),
  }),
  update_clip: z.object({
    projectName: z.string().min(1).max(80).optional(),
    customerName: z.string().max(80).optional(),
    logoSize: z.number().min(LOGO_SIZE.min).max(LOGO_SIZE.max).optional(),
    logoShiftY: z.number().min(LOGO_SHIFT.min).max(LOGO_SHIFT.max).optional(),
    options: z.record(z.string(), z.unknown()).optional(),
  }),
  preview: z.object({ seconds: z.number().min(0).max(DURATION), shape: z.enum(SHAPES).default('16:9') }),
}

const describe = () => {
  const { clip, notes } = useStore.getState()
  const { name, customer, folder, logo, logoSize, logoPart, logoShiftY, photos, options } = clip
  return { projectName: name, customerName: customer, folder, logo, logoNotes: notes, logoSize, logoPart, logoShiftY, photos, options, readyToExport: missing(clip) ?? true }
}

function assetOf(assetId: string, kind: 'photo' | 'logo') {
  const asset = useStore.getState().assets.find((other) => other.id === assetId)
  if (!asset) throw new Error(`There is no asset with the id "${assetId}". Use list_assets to see them.`)
  if (asset.kind !== kind) throw new Error(`"${assetId}" is a ${asset.kind}, not a ${kind}.`)
}

async function base64(file: Blob) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(text)
}

/** Everything an agent can do. It can never delete or export anything. */
const actions: { [K in keyof typeof requests]: (input: z.output<(typeof requests)[K]>) => unknown } = {
  get_clip: () => ({ ...describe(), logoSizeRange: LOGO_SIZE, logoShiftYRange: LOGO_SHIFT, optionsSchema: z.toJSONSchema(optionsSchema) }),
  list_assets: ({ folder }) =>
    notInTrash(useStore.getState()).filter((asset) => asset.kind !== 'sound' && (!folder || asset.folder === folder)).map(({ id: assetId, kind, folder: place, name }) => ({ id: assetId, kind, folder: place, name })),
  add_files: async ({ files }) => {
    const blobs = files.map(({ name, type, data }) => new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type }))
    useStore.setState({ error: null })
    const added = await useStore.getState().addFiles(blobs)
    return { added: added.map(({ id: assetId, kind, name }) => ({ id: assetId, kind, name })), problems: useStore.getState().error }
  },
  set_photos: async ({ photos }) => {
    const used = photos.filter((photo) => photo !== null)
    used.forEach((photo) => assetOf(photo, 'photo'))
    if (new Set(used).size < used.length) throw new Error('Use four different photos.')
    await useStore.getState().edit({ photos })
    return describe()
  },
  set_logo: async ({ logo }) => {
    assetOf(logo, 'logo')
    await useStore.getState().edit({ logo })
    return describe()
  },
  view_logo: async () => {
    const { clip, customer } = useStore.getState()
    if (!clip.logo) throw new Error('The clip has no logo yet. Use set_logo first.')
    return { png: await base64(await pictureOf(customer.logo, clip.logoPart)), part: clip.logoPart }
  },
  set_logo_part: async ({ part }) => {
    if (!useStore.getState().clip.logo) throw new Error('The clip has no logo yet. Use set_logo first.')
    await useStore.getState().edit({ logoPart: part && cleanPart(part) })
    return describe()
  },
  update_clip: ({ projectName, customerName, logoSize, logoShiftY, options }) => {
    const { clip, edit } = useStore.getState()
    // All at once, so it is one step to undo.
    void edit({
      ...(options && { options: changeOptions(clip.options, options as Changes) }),
      ...(projectName !== undefined && { name: projectName }),
      ...(customerName !== undefined && { customer: customerName }),
      ...(logoSize !== undefined && { logoSize }),
      ...(logoShiftY !== undefined && { logoShiftY }),
    })
    return describe()
  },
  preview: async ({ seconds, shape }) => {
    const { clip, customer } = useStore.getState()
    const frame = clampFrame(seconds * FPS)
    useStore.setState({ playing: false, frame })
    const settings = { ...settingsFor(clip.options, shape as Shape), motionBlur: { ...clip.options.motionBlur, enabled: false } }
    const png = await stillOf(settings, customerFor(customer, clip), frame, 0.5)
    return { png: await base64(png) }
  },
}

async function answer(message: string): Promise<string> {
  let number: unknown = null
  try {
    const { id: asked, method, params } = JSON.parse(message)
    number = asked
    if (!Object.hasOwn(requests, method)) throw new Error(`Unknown request "${method}".`)
    const key = method as keyof typeof requests
    const input = requests[key].safeParse(params ?? {})
    if (!input.success) throw new Error(z.prettifyError(input.error))
    endStep()
    return JSON.stringify({ id: number, result: await (actions[key] as (input: unknown) => unknown)(input.data) })
  } catch (error) {
    return JSON.stringify({ id: number, error: error instanceof Error ? error.message : String(error) })
  }
}

let socket: WebSocket | null = null
let retry: ReturnType<typeof setTimeout> | undefined

function open() {
  const current = new WebSocket(ADDRESS)
  socket = current
  current.onopen = () => useAgent.setState({ status: 'connected' })
  current.onmessage = async ({ data }) => {
    const reply = await answer(String(data))
    if (current.readyState === WebSocket.OPEN) current.send(reply)
  }
  current.onclose = () => {
    if (socket !== current) return
    useAgent.setState({ status: 'waiting' })
    retry = setTimeout(open, 3000)
  }
}

export function connectAgent() {
  if (socket) return
  localStorage.setItem(REMEMBER, 'yes')
  useAgent.setState({ status: 'waiting' })
  open()
}

export function disconnectAgent() {
  localStorage.removeItem(REMEMBER)
  clearTimeout(retry)
  const closing = socket
  socket = null
  closing?.close()
  useAgent.setState({ status: 'off' })
}

if (localStorage.getItem(REMEMBER)) connectAgent()

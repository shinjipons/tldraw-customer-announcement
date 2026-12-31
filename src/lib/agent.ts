import { z } from 'zod'
import { create } from 'zustand'
import { SHAPES, type Shape } from '../../remotion/shots'
import { DURATION } from '../../remotion/timeline'
import { alignTo, sideBySide } from './alignLogo'
import { readyPhoto } from './assets'
import { cleanPart, customerFor, SMALLEST_PART } from './customer'
import { FPS, stillOf } from './exportClip'
import { endStep } from './history'
import { newEllipses } from './newEllipse'
import { pictureOf } from './logoPicture'
import { pictureOfShapes, shapesOf } from './logoShapes'
import { changeOptions, optionsSchema, settingsFor, type Changes } from './options'
import { sheetOf } from './photoSheet'
import { clampFrame, LOGO_SHIFT, LOGO_SIZE, missing, notInTrash, useStore } from './store'

/** Keeps the connection of this tab when it is reloaded. A new tab, or a copy of this one, starts without. */
const KEPT = 'agent-tab'
const WORKED = 'agent-worked'
/** Turns itself off when nothing was asked for this long. */
const IDLE = 30 * 60_000
/** Under what the server takes. */
const MOST_CHARACTERS = 3_900_000

interface AgentState {
  status: 'off' | 'starting' | 'waiting' | 'connected'
  /** What the user gives to the agent. It works once. */
  code: string | null
  /** Why it is off. */
  notice: string | null
}
const OFF: AgentState = { status: 'off', code: null, notice: null }

export const useAgent = create<AgentState>()(() => OFF)

/** Whether an agent was ever connected, so it does not have to be set up again. */
export const wasSetUp = () => localStorage.getItem(WORKED) !== null

const id = z.string()
const requests = {
  get_clip: z.object({}),
  start_project: z.object({ company: z.string().trim().min(1).max(80) }),
  new_ellipse: z.object({}),
  list_assets: z.object({ folder: z.string().optional() }),
  add_files: z.object({ kind: z.enum(['photo', 'logo']).optional(), files: z.array(z.object({ name: z.string(), type: z.string(), data: z.string() })).min(1).max(12) }),
  view_photos: z.object({ photos: z.array(id).min(1).max(12) }),
  set_photos: z.object({ photos: z.array(id.nullable()).length(4) }),
  set_logo: z.object({ logo: id }),
  view_logo: z.object({}),
  measure_logo: z.object({}),
  align_logo: z.object({ top: z.number().int().min(1), bottom: z.number().int().min(1).optional(), lowLettersOnly: z.boolean().default(false) }),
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

/** An ellipse that fills the frame, unlike the one it has now and those of the other projects. */
function giveNewEllipse() {
  const { clips, setOptions } = useStore.getState()
  setOptions({ ellipses: newEllipses(clips.map(({ options }) => options.ellipses)) })
}

/** How the logo sits next to tldraw now. */
function aligned() {
  const { clip, customer } = useStore.getState()
  const { logoPart, logoSize, logoShiftY } = clip
  return { logoPart, logoSize, logoShiftY, sideBySide: sideBySide(customer, clip) }
}

function assetOf(assetId: string, kind: 'photo' | 'logo') {
  const asset = useStore.getState().assets.find((other) => other.id === assetId)
  if (!asset) throw new Error(`There is no asset with the id "${assetId}". Use list_assets to see them.`)
  if (asset.kind !== kind) throw new Error(`"${assetId}" is a ${asset.kind}, not a ${kind}.`)
}

/** The logo of the clip, once there is one. */
function clipLogo() {
  const { clip, customer } = useStore.getState()
  if (!clip.logo) throw new Error('The clip has no logo yet. Use set_logo first.')
  return customer.logo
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
  start_project: ({ company }) => {
    const { clip, newClip } = useStore.getState()
    // Asked twice, for example because the first answer got lost.
    const started = clip.customer === company && !clip.logo && clip.photos.every((photo) => photo === null)
    if (!started) {
      newClip(company)
      giveNewEllipse()
    }
    return describe()
  },
  new_ellipse: () => {
    giveNewEllipse()
    return { ellipses: useStore.getState().clip.options.ellipses }
  },
  list_assets: ({ folder }) =>
    notInTrash(useStore.getState()).filter((asset) => asset.kind !== 'sound' && (!folder || asset.folder === folder)).map(({ id: assetId, kind, folder: place, name }) => ({ id: assetId, kind, folder: place, name })),
  add_files: async ({ files, kind }) => {
    const blobs = files.map(({ name, type, data }) => new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name, { type }))
    useStore.setState({ error: null })
    const added = await useStore.getState().addFiles(blobs, kind)
    return { added: added.map((asset) => ({ id: asset.id, kind: asset.kind, name: asset.name })), problems: useStore.getState().error }
  },
  view_photos: async ({ photos }) => {
    photos.forEach((photo) => assetOf(photo, 'photo'))
    const { assets } = useStore.getState()
    const chosen = photos.map((photo) => assets.find((asset) => asset.id === photo)!)
    return { image: await base64(await sheetOf(await Promise.all(chosen.map(readyPhoto)))), type: 'image/jpeg', photos: chosen.map(({ id: assetId, name }, i) => ({ number: i + 1, id: assetId, name })) }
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
    const logo = clipLogo()
    const { logoPart } = useStore.getState().clip
    return { image: await base64(await pictureOf(logo, logoPart)), type: 'image/png', part: logoPart }
  },
  measure_logo: async () => {
    const logo = clipLogo()
    const { shapes } = await shapesOf(logo)
    const round = (n: number) => Math.round(n * 1000) / 1000
    const [left, top] = [Math.min(...shapes.map(({ x }) => x)), Math.min(...shapes.map(({ y }) => y))]
    const [right, bottom] = [Math.max(...shapes.map(({ x, w }) => x + w)), Math.max(...shapes.map(({ y, h }) => y + h))]
    // The artwork ends where its last shape does, unless that shape is too light to find.
    const warning = right - left < 0.95 || bottom - top < 0.95 ? 'Part of this logo is white, so it cannot be seen on the white background of the clip. This is probably the version for dark backgrounds. Use the version for light backgrounds.' : undefined
    return { warning, image: await base64(await pictureOfShapes(logo, shapes)), type: 'image/png', shapes: shapes.map(({ x, y, w, h }, i) => ({ number: i + 1, left: round(x), top: round(y), right: round(x + w), bottom: round(y + h) })) }
  },
  align_logo: async ({ top, bottom = top, lowLettersOnly }) => {
    const logo = clipLogo()
    const { shapes } = await shapesOf(logo)
    const [first, last] = [shapes[top - 1], shapes[bottom - 1]]
    if (!first || !last) throw new Error(`The logo has shapes 1 to ${shapes.length}. Use measure_logo to see them.`)
    if (last.y + last.h - first.y < SMALLEST_PART) throw new Error('The bottom letter has to end below the top of the top letter.')
    await useStore.getState().edit(alignTo(logo, first, last, lowLettersOnly, LOGO_SIZE))
    return aligned()
  },
  set_logo_part: async ({ part }) => {
    clipLogo()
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
    return { image: await base64(await stillOf(settings, customerFor(customer, clip), frame, 0.5, 'jpeg')), type: 'image/jpeg' }
  },
}

async function answer({ method, params }: { method: string; params?: unknown }): Promise<{ result: unknown } | { error: string }> {
  try {
    if (!Object.hasOwn(requests, method)) throw new Error(`Unknown request "${method}".`)
    const key = method as keyof typeof requests
    const input = requests[key].safeParse(params ?? {})
    if (!input.success) throw new Error(z.prettifyError(input.error))
    endStep()
    const result = await (actions[key] as (input: unknown) => unknown)(input.data)
    if (JSON.stringify(result).length > MOST_CHARACTERS) throw new Error('The answer is too large to send.')
    return { result }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

/** The server cannot be used, as opposed to a connection that fails for a moment. */
class Refused extends Error {}

/** Asks the server next to the app, in server/relay.js, which passes messages between this tab and the agent. */
async function send(action: string, input: object = {}, signal?: AbortSignal) {
  const response = await fetch(new URL('api/tab', document.baseURI), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...input }), signal })
  const isJson = response.headers.get('Content-Type')?.includes('application/json')
  if (!isJson || response.status === 404) throw new Refused('Claude cannot connect where this app is hosted.')
  const answered = await response.json()
  if (response.ok) return answered
  throw response.status === 500 ? new Error(answered.error) : new Refused(answered.error)
}

const pause = (time: number) => new Promise((resolve) => setTimeout(resolve, time))

/** The connection of this tab. The key is a secret between this tab and the server. */
let current: { tab: string; stop: AbortController; got?: string } | null = null

function turnOff(notice: string | null = null) {
  current?.stop.abort()
  current = null
  useAgent.setState({ ...OFF, notice })
}

/** Waits for requests, one after another, until it is turned off. */
async function listen(tab: string, codeUntil: number, got?: string) {
  const mine: NonNullable<typeof current> = { tab, stop: new AbortController(), got }
  current?.stop.abort()
  current = mine
  const { signal } = mine.stop
  const listener = crypto.randomUUID()
  let fresh = true
  let active = Date.now()
  while (current === mine) {
    try {
      if (Date.now() - active > IDLE) {
        void send('stop', { tab }).catch(() => {})
        return turnOff('Turned off, because nothing was asked for 30 minutes.')
      }
      if (useAgent.getState().status === 'waiting' && Date.now() > codeUntil) return void begin('code', tab)
      const message = await send('poll', { tab, got: mine.got, listener, fresh }, signal)
      fresh = false
      if (current !== mine) return
      // The computer slept, or was offline for a while.
      if (message.gone) return void begin('start')
      if (!message.id || message.id === mine.got) continue
      mine.got = message.id
      active = Date.now()
      if (message.paired) {
        localStorage.setItem(WORKED, 'yes')
        useAgent.setState({ status: 'connected', code: null })
        continue
      }
      // Asks for the next one meanwhile, which also tells the server that this one arrived.
      void answer(message)
        .then((reply) => send('reply', { tab, id: message.id, ...reply }))
        .catch(() => {})
    } catch (error) {
      if (current !== mine) return
      if (error instanceof Refused) return turnOff(error.message)
      await pause(3000)
    }
  }
}

async function begin(action: 'start' | 'code', before?: string) {
  useAgent.setState({ status: 'starting', code: null, notice: null })
  try {
    const { tab, code, seconds } = await send(action, { tab: before })
    // It was turned off meanwhile.
    if (useAgent.getState().status !== 'starting') return void send('stop', { tab }).catch(() => {})
    useAgent.setState({ status: 'waiting', code })
    void listen(tab, Date.now() + (seconds - 30) * 1000)
  } catch (error) {
    if (useAgent.getState().status === 'starting') turnOff(error instanceof Refused ? error.message : 'The server could not be reached. Check your internet connection.')
  }
}

export const connectAgent = () => void begin('start')

/** For another chat. The one that was connected no longer is. */
export const showNewCode = () => begin('code', current?.tab)

export function disconnectAgent() {
  if (current) void send('stop', { tab: current.tab }).catch(() => {})
  turnOff()
}

window.addEventListener('pagehide', () => {
  const { status } = useAgent.getState()
  if (current) sessionStorage.setItem(KEPT, JSON.stringify({ tab: current.tab, got: current.got, connected: status === 'connected' }))
})

const kept = sessionStorage.getItem(KEPT)
sessionStorage.removeItem(KEPT)
if (kept) {
  const { tab, got, connected } = JSON.parse(kept)
  if (connected) {
    useAgent.setState({ status: 'connected' })
    void listen(tab, 0, got)
  } else void begin('code', tab)
}

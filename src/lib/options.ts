import { z } from 'zod'
import { Root } from '../../remotion/Root'
import { revealSchema } from '../../remotion/Reveal'
import type { Shape } from '../../remotion/shots'
import { ellipseFor, ellipseSchema, type Ellipse, type MainShape } from './ellipse'
import type { ClipSettings } from './exportClip'

/** The settings saved in Remotion Studio are where every new announcement starts. */
export const DEFAULTS = Root().props.defaultProps as ClipSettings

/** What people and AI agents can change. Everything else stays as it was designed in Studio. */
export const optionsSchema = revealSchema.pick({
  showFrameCursors: true,
  swipePhotos: true,
  turnTogether: true,
  gridRipple: true,
  showInkAndPen: true,
  buildLogo: true,
  username1: true,
  username2: true,
  welcomeText: true,
  imageRounding: true,
  blurBehindLargeImage: true,
  flipRate: true,
  ink: true,
  grid: true,
  hands: true,
  guides: true,
  markerFilter: true,
  stackClicks: true,
  pad: true,
  motionBlur: true,
  posesPerSecond: true,
}).extend({
  /** Every main shape has its own ellipse, all with the same depth. The other shapes blend between them: see ellipse.ts. */
  ellipses: z.object({ '16:9': ellipseSchema, '1:1': ellipseSchema, '9:16': ellipseSchema }),
})
export type Options = z.infer<typeof optionsSchema>

const sameFor = (ellipse: unknown) => ({ '16:9': ellipse, '1:1': ellipse, '9:16': ellipse })

export const DEFAULT_OPTIONS: Options = optionsSchema.parse({ ...DEFAULTS, ellipses: sameFor(DEFAULTS.ellipseProperties) })

/** What the clip needs to know to draw one shape. */
export function settingsFor({ ellipses, ...options }: Options, shape: Shape): ClipSettings {
  return { ...DEFAULTS, ...options, shape, ellipseProperties: { ...DEFAULTS.ellipseProperties, ...ellipseFor(ellipses, shape), ellipseHandles: false } }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Copies the changes over the current options, however deep they are. Names that don't exist are an error. */
function merge(current: Record<string, unknown>, changes: Record<string, unknown>, path = ''): Record<string, unknown> {
  const next = { ...current }
  for (const [key, value] of Object.entries(changes)) {
    if (!Object.hasOwn(current, key)) throw new Error(`There is no option called "${path}${key}".`)
    const before = current[key]
    next[key] = isObject(before) && isObject(value) ? merge(before, value, `${path}${key}.`) : value
  }
  return next
}

export type Changes = { [K in Exclude<keyof Options, 'ellipses'>]?: Options[K] extends object ? Partial<Options[K]> : Options[K] } & {
  ellipses?: { [S in MainShape]?: Partial<Ellipse> }
}

/** Changing the depth of one ellipse changes it for all of them. */
function withOneDepth(ellipses: Options['ellipses'], changes: Changes['ellipses']): Options['ellipses'] {
  const depths = new Set(Object.values(changes ?? {}).map((ellipse) => ellipse.depth).filter((depth) => depth !== undefined))
  if (depths.size === 0) return ellipses
  if (depths.size > 1) throw new Error('The depth of the ellipse has to be the same for every shape.')
  const [depth] = depths
  return { '16:9': { ...ellipses['16:9'], depth }, '1:1': { ...ellipses['1:1'], depth }, '9:16': { ...ellipses['9:16'], depth } }
}

export function changeOptions(current: Options, changes: Changes): Options {
  const result = optionsSchema.safeParse(merge(current, changes))
  if (!result.success) throw new Error(z.prettifyError(result.error))
  return { ...result.data, ellipses: withOneDepth(result.data.ellipses, changes.ellipses) }
}

/** Saved options may be from before a setting was added or removed. */
export function restoreOptions(saved: unknown): Options {
  if (!isObject(saved)) return DEFAULT_OPTIONS
  // There used to be one ellipse for all shapes.
  const { ellipseProperties, ...rest } = saved
  if (isObject(ellipseProperties) && !rest.ellipses) rest.ellipses = sameFor(ellipseProperties)
  // Ellipses used to have more settings: a centre and a speed.
  if (isObject(rest.ellipses)) {
    rest.ellipses = Object.fromEntries(Object.entries(rest.ellipses).map(([shape, ellipse]) => [shape, isObject(ellipse) ? Object.fromEntries(Object.entries(ellipse).filter(([key]) => Object.hasOwn(ellipseSchema.shape, key))) : ellipse]))
  }
  // Every shape used to have its own depth. Keeps the first one that was changed.
  if (isObject(rest.ellipses)) {
    const ellipses = Object.entries(rest.ellipses).filter((entry): entry is [string, Record<string, unknown>] => isObject(entry[1]))
    const depths = ellipses.map(([, ellipse]) => ellipse.depth).filter((depth) => depth !== undefined)
    const depth = depths.find((other) => other !== DEFAULT_OPTIONS.ellipses['16:9'].depth) ?? depths[0]
    if (depth !== undefined) rest.ellipses = Object.fromEntries(ellipses.map(([shape, ellipse]) => [shape, { ...ellipse, depth }]))
  }
  let options = DEFAULT_OPTIONS
  for (const [key, value] of Object.entries(rest)) {
    try {
      options = changeOptions(options, { [key]: value })
    } catch {
      // Keeps the default for this one.
    }
  }
  return options
}

import { z } from 'zod'
import { revealSchema } from '../../remotion/Reveal'
import { SHOTS, type Shape } from '../../remotion/shots'

/** The shapes with an ellipse of their own, from tall to wide. All the others blend between the two they are closest to. */
export const MAIN_SHAPES = ['9:16', '1:1', '16:9'] as const satisfies readonly Shape[]
export type MainShape = (typeof MAIN_SHAPES)[number]
export const isMain = (shape: Shape): shape is MainShape => (MAIN_SHAPES as readonly Shape[]).includes(shape)

/** What people and AI agents can change. The centre and the speed stay as they were designed in Studio. */
export const ellipseSchema = revealSchema.shape.ellipseProperties.omit({ ellipseHandles: true, centerX: true, centerY: true, degreesPerSecond: true })
export type Ellipse = z.infer<typeof ellipseSchema>
export type Ellipses = Record<MainShape, Ellipse>

/** On a logarithmic scale, so that 16:9 and 9:16 are equally far from 1:1. */
const wideness = (shape: Shape) => Math.log(SHOTS[shape].w / SHOTS[shape].h)

/** The two main shapes around a shape, and how far it is from the first to the second. Both are the same when it is a main shape, or wider or taller than all of them. */
export function blendOf(shape: Shape): { from: MainShape; to: MainShape; amount: number } {
  if (isMain(shape)) return { from: shape, to: shape, amount: 0 }
  const wide = wideness(shape)
  const next = MAIN_SHAPES.findIndex((main) => wideness(main) > wide)
  if (next === 0) return { from: MAIN_SHAPES[0], to: MAIN_SHAPES[0], amount: 0 }
  if (next < 0) return { from: MAIN_SHAPES[MAIN_SHAPES.length - 1], to: MAIN_SHAPES[MAIN_SHAPES.length - 1], amount: 0 }
  const [from, to] = [MAIN_SHAPES[next - 1], MAIN_SHAPES[next]]
  return { from, to, amount: (wide - wideness(from)) / (wideness(to) - wideness(from)) }
}

export function ellipseFor(ellipses: Ellipses, shape: Shape): Ellipse {
  const { from, to, amount } = blendOf(shape)
  const [a, b] = [ellipses[from], ellipses[to]]
  return Object.fromEntries(Object.entries(a).map(([key, value]) => [key, value + (b[key as keyof Ellipse] - value) * amount])) as Ellipse
}

/** For people: where the ellipse of a blended shape comes from. */
export function blendText(shape: Shape) {
  const { from, to } = blendOf(shape)
  return from === to ? `Ellipse follows ${from}` : `Ellipse interpolated from ${to} and ${from}`
}

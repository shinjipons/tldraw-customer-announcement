import { Thumbnail } from '@remotion/player'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Grid } from '../../remotion/Grid'
import { Reveal } from '../../remotion/Reveal'
import { SHOTS, type Shape } from '../../remotion/shots'
import { fileUrl } from '../../remotion/customers'
import { cleanPart, customerFor, SMALLEST_PART, WHOLE, type Part } from '../lib/customer'
import { FPS, FRAMES } from '../lib/exportClip'
import { settingsFor } from '../lib/options'
import { useStore } from '../lib/store'
import { LogoShift, LogoSize } from './LogoSliders'

/** The two ways that the clip puts the logos together. Each shows in the open shape when that has it, and otherwise in this one. */
const LOCKUPS: { label: string; stacked: boolean; shape: Shape }[] = [{ label: 'Next to tldraw', stacked: false, shape: '16:9' }, { label: 'Below tldraw', stacked: true, shape: '1:1' }]
/** When both logos are in place. */
const TOGETHER = 420
/** Between the logo and the previews, and between the two previews. */
const GAP = 24
/** Free space around the logo, so that its handles are easy to reach. */
const AROUND = 32

/** Sizes in pixels, as large as the window has space for. The two previews are above each other, and the logo is as tall as both. */
function sizesFor(window: { w: number; h: number }) {
  // Less the space around the dialog and inside it, its title and its buttons.
  const height = window.h - 48 - 192
  const width = window.w - 48 - 48 - GAP
  const w = Math.round(Math.max(200, Math.min(600, width * 0.45, ((height - GAP) / 2) * (16 / 9))))
  const preview = { w, h: Math.round((w * 9) / 16) }
  return { preview, logo: { w: Math.min(720, width - w), h: 2 * preview.h + GAP } }
}

function useWindowSize() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight })
  const [size, setSize] = useState(read)
  useEffect(() => {
    const onResize = () => setSize(read())
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return size
}

/** For each handle, the edges that it moves: -1 is left or top, and 1 is right or bottom. */
const HANDLES = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const
const CURSORS = ['nwse-resize', 'ns-resize', 'nesw-resize', 'ew-resize', 'ew-resize', 'nesw-resize', 'ns-resize', 'nwse-resize']

/** A quiet checkerboard, which sets the white of the logo apart from the space around it. */
const CHECKERBOARD = { background: 'repeating-conic-gradient(#e5e5e5 0 25%, #f5f5f5 0 50%) 50% / 16px 16px' }

/** As large as fits inside the border of a preview. */
function fitted(w: number, h: number, space: { w: number; h: number }) {
  const scale = Math.min((space.w - 2) / w, (space.h - 2) / h)
  return { width: w * scale, height: h * scale }
}

/** Shapes that are less wide or less tall sit in the middle of a preview. This continues their dotted grid to its edges: both spread out from the same centre, so the dots line up. */
function Backdrop({ zoom, ripple, scale, space }: { zoom: number; ripple: boolean; scale: number; space: { w: number; h: number } }) {
  // With the ripple on, the clip draws its dots in another way, which looks a little lighter when small. At 0 the ripple has yet to begin.
  const props = useMemo(() => ({ zoom, ripple: ripple ? 0 : undefined }), [zoom, ripple])
  const [w, h] = [Math.ceil(space.w / scale), Math.ceil(space.h / scale)]
  return (
    <div className="absolute top-1/2 left-1/2 -translate-1/2">
      <Thumbnail component={Grid} inputProps={props} compositionWidth={w} compositionHeight={h} durationInFrames={1} fps={FPS} frameToDisplay={0} style={{ width: w * scale, height: h * scale }} />
    </div>
  )
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
/** Moves one side of the box, or both ends when the side is 0. Sizes stay large enough to hold on to. */
function moveEdge(start: number, size: number, side: -1 | 0 | 1, by: number): [number, number] {
  if (side === 0) return [start, size]
  if (side === 1) return [start, clamp(size + by, SMALLEST_PART, 1 - start)]
  const from = clamp(start + by, 0, start + size - SMALLEST_PART)
  return [from, start + size - from]
}

/** A dialog to draw a box around the main part of the logo, which the clip then centres and sizes it by. */
export function MarkLogo() {
  const open = useStore((s) => s.marking && s.clip.logo !== null)
  const key = useStore((s) => `${s.clip.id} ${s.clip.logo}`)
  return open && <Dialog key={key} />
}

const close = () => useStore.setState({ marking: false })

function Dialog() {
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const clip = useStore((s) => s.clip)
  const customer = useStore((s) => s.customer)
  const solo = useStore((s) => s.solo)
  const [part, setPart] = useState<Part>(clip.logoPart ?? WHOLE)
  const [before] = useState({ logoSize: clip.logoSize, logoShiftY: clip.logoShiftY })
  const { logo } = customer
  const { art } = logo
  const isWhole = cleanPart(part) === null
  const sizes = sizesFor(useWindowSize())

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    // Not the sliders, which come first. The arrow keys move the box.
    box.current!.focus()
    return () => element.close()
  }, [])

  /** The sliders change the clip right away, like those in the Options panel, so this puts them back. */
  const cancel = () => {
    if (clip.logoSize !== before.logoSize || clip.logoShiftY !== before.logoShiftY) void useStore.getState().edit(before)
    close()
  }

  /** Follows the pointer until it lets go. The change is measured from where it went down, in shares of the artwork. */
  const drag = (event: PointerEvent<HTMLElement>, change: (dx: number, dy: number, x: number, y: number) => Part | null) => {
    if (event.button !== 0) return
    event.stopPropagation()
    const target = event.currentTarget
    const { left, top, width, height } = stage.current!.getBoundingClientRect()
    const x = (event.clientX - left) / width
    const y = (event.clientY - top) / height
    target.setPointerCapture(event.pointerId)
    const move = (now: globalThis.PointerEvent) => {
      const next = change((now.clientX - event.clientX) / width, (now.clientY - event.clientY) / height, x, y)
      if (next) setPart(next)
    }
    const stop = () => {
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', stop)
      target.removeEventListener('pointercancel', stop)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', stop)
    target.addEventListener('pointercancel', stop)
  }

  const draw = (event: PointerEvent<HTMLElement>) =>
    drag(event, (dx, dy, x, y) => {
      // It can start and end outside the logo, which makes it easy to reach the edges.
      const [left, right] = [x, x + dx].map((n) => clamp(n, 0, 1)).sort((a, b) => a - b)
      const [top, bottom] = [y, y + dy].map((n) => clamp(n, 0, 1)).sort((a, b) => a - b)
      const next = { x: left, y: top, w: right - left, h: bottom - top }
      // A click by accident, or a line, is no box.
      return next.w >= SMALLEST_PART && next.h >= SMALLEST_PART ? next : null
    })
  const shift = (from: Part, dx: number, dy: number): Part => ({ ...from, x: clamp(from.x + dx, 0, 1 - from.w), y: clamp(from.y + dy, 0, 1 - from.h) })
  const resize = (from: Part, across: -1 | 0 | 1, down: -1 | 0 | 1, dx: number, dy: number): Part => {
    const [x, w] = moveEdge(from.x, from.w, across, dx)
    const [y, h] = moveEdge(from.y, from.h, down, dy)
    return { x, y, w, h }
  }

  const onKey = (event: KeyboardEvent) => {
    const step = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[event.key]
    if (!step) return
    event.preventDefault()
    setPart((now) => (event.shiftKey ? resize(now, 1, 1, step[0], step[1]) : shift(now, step[0], step[1])))
  }

  const scale = Math.min((sizes.logo.w - 2 * AROUND) / art.w, (sizes.logo.h - 2 * AROUND) / art.h)
  const place = { left: `${part.x * 100}%`, top: `${part.y * 100}%`, width: `${part.w * 100}%`, height: `${part.h * 100}%` }
  const previews = useMemo(() => {
    const uploaded = customerFor(customer, { logoSize: clip.logoSize, logoPart: cleanPart(part), logoShiftY: clip.logoShiftY })
    return LOCKUPS.map(({ label, stacked, shape: usual }) => {
      const shape = solo && SHOTS[solo].lockup.stacked === stacked ? solo : usual
      const settings = settingsFor(clip.options, shape)
      const { w, h } = SHOTS[shape]
      const props = {
        ...settings,
        motionBlur: { ...settings.motionBlur, enabled: false },
        guides: { ...settings.guides, enabled: false },
        ellipseProperties: { ...settings.ellipseProperties, ellipseHandles: false },
        preview: true,
        uploaded,
      }
      return { label, props, w, h }
    })
  }, [clip.options, clip.logoSize, clip.logoShiftY, customer, solo, part])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="mark-logo"
      onCancel={(event) => {
        event.preventDefault()
        cancel()
      }}
      className="m-auto max-w-none rounded-xl bg-white text-neutral-900 shadow-2xl backdrop:bg-black/30"
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-end justify-between" style={{ gap: GAP }}>
          <div className="flex flex-col gap-1" style={{ width: sizes.logo.w }}>
            <h2 id="mark-logo" className="text-base font-semibold">Mark the main part of the logo</h2>
            <p className="text-neutral-600">Draw a box around the part to centre and size the logo by, such as the name without its tagline.</p>
          </div>
          <div className="grid shrink-0 grid-cols-2 gap-4" style={{ width: sizes.preview.w }}>
            <LogoSize />
            <LogoShift />
          </div>
        </div>
        <div className="flex" style={{ gap: GAP }}>
          <div onPointerDown={draw} className="grid cursor-crosshair touch-none place-items-center rounded-lg border border-neutral-200 select-none" style={{ ...CHECKERBOARD, width: sizes.logo.w, height: sizes.logo.h }}>
            <div ref={stage} className="relative bg-white" style={{ width: art.w * scale, height: art.h * scale }}>
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <img
                  src={fileUrl(logo.src)}
                  alt=""
                  draggable={false}
                  className="absolute max-w-none"
                  style={{ left: -art.x * scale, top: -art.y * scale, width: logo.w * scale, height: logo.h * scale, filter: logo.inBlack ? 'brightness(0)' : undefined }}
                />
                {/* Its shadow dims everything outside the box. */}
                <div className="absolute" style={{ ...place, boxShadow: '0 0 0 9999px rgb(255 255 255 / 0.65)' }} />
              </div>
              <div
                ref={box}
                role="group"
                tabIndex={0}
                aria-label="Box around the main part. The arrow keys move it, and with Shift they resize it."
                onKeyDown={onKey}
                // While it covers the whole logo there is nowhere to move it, so a drag draws a new one.
                onPointerDown={(event) => (isWhole ? draw(event) : drag(event, (dx, dy) => shift(part, dx, dy)))}
                className={`absolute outline-2 outline-blue-600 focus-visible:ring-4 focus-visible:ring-blue-200 ${isWhole ? 'cursor-crosshair' : 'cursor-move'}`}
                style={place}
              >
                {HANDLES.map(([across, down], i) => (
                  <div
                    key={i}
                    data-handle={`${across},${down}`}
                    onPointerDown={(event) => drag(event, (dx, dy) => resize(part, across, down, dx, dy))}
                    className="absolute size-3 -translate-1/2 rounded-sm border-2 border-blue-600 bg-white after:absolute after:-inset-1.5"
                    style={{ left: `${(across + 1) * 50}%`, top: `${(down + 1) * 50}%`, cursor: CURSORS[i] }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-col" style={{ gap: GAP }}>
            {previews.map(({ label, props, w, h }) => (
              <figure key={label} aria-label={label} className="relative grid place-items-center overflow-hidden rounded-lg border border-neutral-200 bg-white" style={{ width: sizes.preview.w, height: sizes.preview.h }}>
                {props.grid.enabled && <Backdrop zoom={props.grid.zoom} ripple={props.gridRipple} scale={fitted(w, h, sizes.preview).width / w} space={sizes.preview} />}
                <Thumbnail component={Reveal} className="relative" inputProps={props} compositionWidth={w} compositionHeight={h} durationInFrames={FRAMES} fps={FPS} frameToDisplay={TOGETHER} style={fitted(w, h, sizes.preview)} />
              </figure>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={isWhole} onClick={() => setPart(WHOLE)} className="mr-auto h-9 rounded-md border border-neutral-200 px-3.5 font-medium hover:bg-neutral-50 disabled:opacity-40">Reset</button>
          <button type="button" onClick={cancel} className="h-9 rounded-md border border-neutral-200 px-3.5 font-medium hover:bg-neutral-50">Cancel</button>
          <button
            type="button"
            onClick={() => {
              void useStore.getState().edit({ logoPart: cleanPart(part) })
              close()
            }}
            className="h-9 rounded-md bg-neutral-900 px-3.5 font-medium text-white hover:bg-neutral-700"
          >
            Done
          </button>
        </div>
      </div>
    </dialog>
  )
}

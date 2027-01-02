import { Player, Thumbnail, type PlayerRef } from '@remotion/player'
import { Blend, ChevronDown, ChevronLeft, ChevronRight, Maximize2, Minimize2, Pause, Play, Repeat, SkipBack, Volume2, VolumeX } from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Reveal, Sounds } from '../../remotion/Reveal'
import { SHAPES, SHOTS, type Shape } from '../../remotion/shots'
import { DURATION } from '../../remotion/timeline'
import { customerFor } from '../lib/customer'
import { timesOf } from '../lib/effects'
import { FPS, FRAMES, type ClipSettings } from '../lib/exportClip'
import { blendText, isMain, type Ellipse } from '../lib/ellipse'
import { settingsFor, type Options } from '../lib/options'
import { clampFrame, show, useStore } from '../lib/store'
import { IconButton, INPUT, Segments } from './ui'

const LABELS: Record<Shape, string> = { '16:9': 'Landscape', '1.91:1': 'Link post', '4:3': 'Classic', '1:1': 'Square', '4:5': 'Portrait', '9:16': 'Mobile' }
/** Shown together. The others can be shown one at a time. */
const TOGETHER: Shape[] = ['16:9', '1:1', '9:16']
const option = (shape: Shape) => ({ value: shape as Shape | null, label: shape, title: `Show only ${shape}, ${LABELS[shape].toLowerCase()}${isMain(shape) ? '' : `. ${blendText(shape)}.`}` })
const GAP = 24
const PADDING = 32
/** Height of the line with the name of a shape, and the space below it. */
const LABEL = 32
/** Between 16:9 and the line with the name of 1:1 below it. */
const STACK_GAP = 8
/** How much of the height that 16:9 and 1:1 share goes to 16:9. */
const LANDSCAPE_SHARE = 347 / 715

/** The scale of each shape when they show together: 16:9 above 1:1, and next to them 9:16, exactly as tall as both. */
function scalesTogether(width: number, height: number) {
  const between = STACK_GAP + LABEL
  /** Width of 16:9 for every pixel of height that it shares with 1:1. */
  const landscape = (LANDSCAPE_SHARE * SHOTS['16:9'].w) / SHOTS['16:9'].h
  const tall = Math.max(0, Math.min(height - LABEL, (width - GAP + landscape * between) / (landscape + SHOTS['9:16'].w / SHOTS['9:16'].h)))
  const shared = Math.max(0, tall - between)
  return { '16:9': (shared * LANDSCAPE_SHARE) / SHOTS['16:9'].h, '1:1': (shared * (1 - LANDSCAPE_SHARE)) / SHOTS['1:1'].h, '9:16': tall / SHOTS['9:16'].h }
}

/** The scale at which a shape is as large as its video. Only 1.91:1 is exported at another size than it is arranged in. */
const fullScale = (shape: Shape) => (shape === '1.91:1' ? 1200 / SHOTS[shape].w : 1)

/** How far this tab was scrolled before a reload, as "left,top". */
const SCROLL = 'scroll'

/** Takes the focus off a menu, so that the keys for playing work again. Not right away, because its list gives the focus back as it closes. */
const leave = (menu: HTMLSelectElement) => void setTimeout(() => menu.blur())

/** Chooses the shape to show. The three with an ellipse of their own are always there, and the others are in a menu next to them. */
function ShapeBar() {
  const solo = useStore((s) => s.solo)
  const other = solo && !isMain(solo) ? solo : ''
  return (
    // The first group stays in the middle when the menu shows a shape, as long as there is room. In a narrow window they stack.
    <div className="@container mt-4">
      <div className="flex flex-col items-center gap-3 px-4 @min-[34rem]:grid @min-[34rem]:grid-cols-[1fr_auto_1fr]">
        <span className="hidden @min-[34rem]:block" />
        <Segments
          label="Shapes to show"
          value={solo}
          options={[{ value: null, label: 'All', title: 'Show 16:9, 1:1 and 9:16' }, ...TOGETHER.map(option)]}
          onChange={show}
        />
        <div className="relative justify-self-center text-neutral-400 hover:text-white has-[option:checked:not([value=''])]:text-white @min-[34rem]:justify-self-start">
          <Blend size={14} className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2" />
          <select
            aria-label="Other shapes"
            title="Other shapes. They have no ellipse of their own: theirs is interpolated from 16:9, 1:1 and 9:16."
            className="h-8 min-w-13 rounded-lg bg-transparent bg-none! pr-7! pl-7 font-medium tabular-nums hover:bg-white/10 has-[option:checked:not([value=''])]:bg-blue-600"
            value={other}
            onChange={(event) => {
              show(event.target.value as Shape)
              leave(event.target)
            }}
          >
            {/* What the menu shows while none of its shapes is chosen. */}
            <option value="" hidden />
            {SHAPES.filter((shape) => !isMain(shape)).map((shape) => <option key={shape} value={shape} title={option(shape).title}>{shape}</option>)}
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2" />
        </div>
      </div>
    </div>
  )
}

export function Canvas() {
  const area = useRef<HTMLDivElement>(null)
  const [saved] = useState(() => sessionStorage.getItem(SCROLL)?.split(',').map(Number))
  const scrollTo = useRef(saved)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const solo = useStore((s) => s.solo)
  const full = useStore((s) => s.zoom === 'full' && s.solo !== null)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }))
    observer.observe(area.current!)
    return () => observer.disconnect()
  }, [])

  const space = { w: size.w - 2 * PADDING, h: size.h - 2 * PADDING }
  const together = scalesTogether(space.w, space.h)
  const fit = solo ? Math.max(0, Math.min(space.w / SHOTS[solo].w, (space.h - LABEL) / SHOTS[solo].h)) : together['16:9']

  // Nothing shows until the space is measured.
  const shown = fit > 0
  // Starts in the middle when it is larger than the space for it, or after a reload where it was.
  useLayoutEffect(() => {
    const { current } = area
    if (!shown || !current) return
    const [left, top] = scrollTo.current ?? [(current.scrollWidth - current.clientWidth) / 2, (current.scrollHeight - current.clientHeight) / 2]
    scrollTo.current = undefined
    if (full) current.scrollTo(left, top)
  }, [full, solo, shown])
  useEffect(() => {
    const keep = () => {
      const { current } = area
      // While it still loads, what was kept before is still right.
      if (!shown || !current) return
      if (full) sessionStorage.setItem(SCROLL, `${current.scrollLeft},${current.scrollTop}`)
      else sessionStorage.removeItem(SCROLL)
    }
    window.addEventListener('pagehide', keep)
    return () => window.removeEventListener('pagehide', keep)
  }, [full, shown])

  return (
    // 80% black. A grey without any colour, so it does not change how the colours of the clip look.
    <main aria-label="Canvas" className="flex min-h-0 min-w-0 flex-col bg-[#333]">
      <ShapeBar />
      <div ref={area} className={`mb-4 flex min-h-0 flex-1 ${full ? 'overflow-auto [scrollbar-color:var(--color-neutral-500)_transparent]' : 'overflow-hidden'}`}>
        {/* Automatic margins centre it, and unlike centring they keep every edge within reach when it scrolls. */}
        <div className="m-auto flex items-start" style={{ gap: GAP, padding: full ? `0 ${PADDING}px` : 0 }}>
          {shown && solo && <Preview key={solo} shape={solo} scale={full ? fullScale(solo) : fit} />}
          {shown && !solo && (
            <>
              <div className="flex flex-col" style={{ gap: STACK_GAP }}>
                <Preview shape="16:9" scale={together['16:9']} />
                <Preview shape="1:1" scale={together['1:1']} />
              </div>
              <Preview shape="9:16" scale={together['9:16']} />
            </>
          )}
        </div>
      </div>
      <Transport fit={solo ? fit / fullScale(solo) : null} />
    </main>
  )
}

const withRing = (guides: Options['guides']): Options['guides'] => (guides.enabled ? { ...guides, ring: true } : { enabled: true, ring: true, centre: false, thirds: false, margins: false, crops: false, instagram: false })

function Preview({ shape, scale }: { shape: Shape; scale: number }) {
  const { w, h } = SHOTS[shape]
  const options = useStore((s) => s.clip.options)
  const logoSize = useStore((s) => s.clip.logoSize)
  const logoPart = useStore((s) => s.clip.logoPart)
  const logoShiftY = useStore((s) => s.clip.logoShiftY)
  const customer = useStore((s) => s.customer)
  const solo = useStore((s) => s.solo === shape)
  // Only on a still picture, so they never cover the clip while it plays.
  const handles = useStore((s) => s.handles && !s.playing)
  const settings = useMemo(() => settingsFor(options, shape), [options, shape])
  const props = useMemo(
    () => ({
      ...settings,
      // Far too slow to play. It is only in the export.
      motionBlur: { ...settings.motionBlur, enabled: false },
      ellipseProperties: { ...settings.ellipseProperties, ellipseHandles: handles && isMain(shape) },
      // An interpolated ellipse shows as a dashed line without handles. No other shape has that line, also when an older project had it on.
      guides: handles && !isMain(shape) ? withRing(settings.guides) : { ...settings.guides, ring: false },
      preview: true,
      onEllipse: (ellipse: Partial<Ellipse>) => {
        if (!isMain(shape)) return
        useStore.getState().setOptions({ ellipses: { [shape]: ellipse } })
      },
      uploaded: customerFor(customer, { logoSize, logoPart, logoShiftY }),
    }),
    [settings, logoSize, logoPart, logoShiftY, customer, shape, handles],
  )
  return (
    <figure className="shrink-0" style={{ width: w * scale }}>
      <figcaption className="flex items-center justify-between text-neutral-400" style={{ height: LABEL }}>
        <span className="truncate"><span className="font-medium text-neutral-100">{shape}</span> {LABELS[shape]}</span>
        {!isMain(shape) && <span className="ml-auto flex items-center gap-1.5 pr-2 text-xs"><Blend size={14} /> {blendText(shape)}</span>}
        <IconButton icon={solo ? Minimize2 : Maximize2} label={solo ? 'Show all shapes' : `Show only ${shape}`} className="-mr-1 text-neutral-300! hover:bg-white/10! hover:text-white!" onClick={() => show(solo ? null : shape)} />
      </figcaption>
      <div className="overflow-hidden bg-white shadow-md" style={{ height: h * scale }}>
        <Picture props={props} w={w} h={h} scale={scale} />
      </div>
    </figure>
  )
}

/** The only part of a preview that changes with every frame. */
function Picture({ props, w, h, scale }: { props: ClipSettings; w: number; h: number; scale: number }) {
  const frame = useStore((s) => s.frame)
  return <Thumbnail component={Reveal} inputProps={props} compositionWidth={w} compositionHeight={h} durationInFrames={FRAMES} fps={FPS} frameToDisplay={frame} style={{ width: w * scale, height: h * scale }} />
}

const typing = (target: EventTarget | null) => target instanceof HTMLElement && target.matches('input:not([type=checkbox]):not([type=range]), textarea, select, option')

/** Moves the playhead by this many frames, and stops there. */
const step = (frames: number) => useStore.setState(({ frame }) => ({ playing: false, frame: clampFrame(frame + frames) }))

/** Plays or pauses. Pressing the button for the other way turns around. */
const play = (backwards: boolean) => useStore.setState((state) => ({ playing: !state.playing || state.backwards !== backwards, backwards }))

/** Moves the playhead back in real time, without sound, until this is called again. */
function playBackwards() {
  const length = 1000 / FPS
  let last = performance.now()
  let request = requestAnimationFrame(function tick(now) {
    request = requestAnimationFrame(tick)
    // Carries on from where it was after the tab was hidden.
    if (now - last > 250) last = now - length
    const frames = Math.round((now - last) / length)
    if (frames < 1) return
    last += frames * length
    const { frame, loop } = useStore.getState()
    if (frame - frames >= 0) useStore.setState({ frame: frame - frames })
    else if (loop) useStore.setState({ frame: frame - frames + FRAMES })
    else useStore.setState({ frame: 0, playing: false })
  })
  return () => cancelAnimationFrame(request)
}

/** Darkens a button and its icon for a moment, also when its key was pressed instead. From here it fades to how the button looks already. */
const blink = (button: HTMLButtonElement | null) => button?.animate([{ color: '#000', backgroundColor: 'rgb(0 0 0 / 0.3)' }, {}], { duration: 350, easing: 'ease-out' })

/** Ctrl or Cmd with Z, Shift Z or Y. Says whether it was one of those. */
function undoWith(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return false
  const key = event.key.toLowerCase()
  if (key !== 'z' && key !== 'y') return false
  // Text fields have the browser's own undo.
  const inText = typing(event.target) && !(event.target instanceof HTMLSelectElement)
  if (inText || document.querySelector('dialog[open]')) return true
  event.preventDefault()
  if (key === 'y' || event.shiftKey) useStore.getState().redo()
  else useStore.getState().undo()
  return true
}

/** Fits the canvas in the window, or shows one shape at the size of its video. Shapes that show together each have their own scale, so then `fit` is null. */
function Zoom({ fit }: { fit: number | null }) {
  const solo = useStore((s) => s.solo)
  const zoom = useStore((s) => s.zoom)
  return (
    <select
      aria-label="Zoom"
      title="Zoom"
      className={`${INPUT} w-auto! justify-self-start tabular-nums`}
      value={zoom}
      onChange={(event) => {
        useStore.setState({ zoom: event.target.value as typeof zoom })
        leave(event.target)
      }}
    >
      <option value="fit">{fit === null ? 'Fit' : `Fit (${Math.round(fit * 100)}%)`}</option>
      {solo && <option value="full">100%</option>}
    </select>
  )
}

function Transport({ fit }: { fit: number | null }) {
  const player = useRef<PlayerRef>(null)
  /** Not 0 after a reload, which keeps the playhead where it was. */
  const [start] = useState(() => useStore.getState().frame)
  const previous = useRef<HTMLButtonElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const goBack = () => (step(-1), blink(previous.current))
  const goOn = () => (step(1), blink(next.current))
  const forwards = useStore((s) => s.playing && !s.backwards)
  const backwards = useStore((s) => s.playing && s.backwards)
  const loop = useStore((s) => s.loop)
  const muted = useStore((s) => s.muted)
  const { markerFilter, stackClicks, pad } = useStore((s) => s.clip.options)
  const shape = useStore((s) => s.solo ?? '16:9')
  const sounds = useMemo(() => ({ markerFilter, stackClicks, pad, shape }), [markerFilter, stackClicks, pad, shape])

  // An invisible player with only the sounds keeps the time for every preview. It cannot play backwards, so then it waits.
  useEffect(() => {
    const current = player.current!
    const waits = ({ playing, backwards } = useStore.getState()) => playing && backwards
    const onFrame = ({ detail }: { detail: { frame: number } }) => !waits() && useStore.setState({ frame: detail.frame })
    const onPlay = () => useStore.setState({ playing: true })
    const onPause = () => !waits() && useStore.setState({ playing: false })
    current.addEventListener('frameupdate', onFrame)
    current.addEventListener('play', onPlay)
    current.addEventListener('pause', onPause)
    current.addEventListener('ended', onPause)
    // Other parts of the app move the playhead through the store.
    const stop = useStore.subscribe((state, before) => {
      // Pauses first: a player that is moved while it plays carries on afterwards.
      const on = state.playing && !state.backwards
      const wasOn = before.playing && !before.backwards
      if (!on && wasOn && current.isPlaying()) current.pause()
      if (waits(state)) return
      if ((state.frame !== before.frame || waits(before)) && state.frame !== current.getCurrentFrame()) current.seekTo(state.frame)
      if (on && !wasOn && !current.isPlaying()) current.play()
    })
    return () => {
      stop()
      current.removeEventListener('frameupdate', onFrame)
      current.removeEventListener('play', onPlay)
      current.removeEventListener('pause', onPause)
      current.removeEventListener('ended', onPause)
    }
  }, [])

  useEffect(() => {
    if (!backwards) return
    // Like playing from the end, which starts over.
    if (useStore.getState().frame === 0) useStore.setState({ frame: FRAMES - 1 })
    return playBackwards()
  }, [backwards])

  useEffect(() => {
    if (muted) player.current?.mute()
    else player.current?.unmute()
  }, [muted])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (undoWith(event)) return
      if (event.ctrlKey || event.metaKey || event.altKey || typing(event.target) || document.querySelector('dialog[open]')) return
      const { playing: on, muted: mutedNow, loop: loopNow, handles, clip, setOptions } = useStore.getState()
      const key = event.repeat ? '' : event.key.toLowerCase()
      // The arrows keep moving a slider that has the focus.
      const slider = event.target instanceof HTMLInputElement && event.target.type === 'range'
      const onControl = event.target instanceof HTMLElement && event.target.closest('button, summary, input')
      if (event.key === ' ' && !onControl) play(on && useStore.getState().backwards)
      else if (key === 'a' || (event.key === 'Home' && !slider)) useStore.setState({ frame: 0 })
      else if (key === 'm') useStore.setState({ muted: !mutedNow })
      else if (key === 'l') useStore.setState({ loop: !loopNow })
      else if (key === 'g') setOptions({ guides: { enabled: !clip.options.guides.enabled } })
      else if (key === 'e') useStore.setState({ handles: !handles })
      else if (event.key === 'ArrowLeft' && !slider) goBack()
      else if (event.key === 'ArrowRight' && !slider) goOn()
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="mx-auto mb-4 w-[calc(100%-2rem)] max-w-3xl rounded-xl border border-neutral-200 bg-white px-4 pt-2 pb-3 shadow-sm">
      <div aria-hidden className="pointer-events-none fixed size-px opacity-0">
        <Player ref={player} component={Sounds} inputProps={sounds} compositionWidth={16} compositionHeight={16} durationInFrames={FRAMES} fps={FPS} initialFrame={start} loop={loop} acknowledgeRemotionLicense style={{ width: 1, height: 1 }} />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center">
        <Zoom fit={fit} />
        <div
          className="flex items-center gap-1"
          // A click leaves the focus off the buttons, so the keys for playing work and show no outline around the last one.
          onMouseDown={(event) => {
            event.preventDefault()
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
          }}
        >
          <IconButton icon={SkipBack} label="Jump to the first frame (A)" onClick={() => useStore.setState({ frame: 0 })} />
          {/* Lucide has no such icon, so it is the one for playing, mirrored. */}
          <IconButton icon={backwards ? Pause : Play} label={backwards ? 'Pause (Space)' : 'Play in reverse, without sound'} className="[&>svg]:-scale-x-100" onClick={() => play(true)} />
          <IconButton ref={previous} icon={ChevronLeft} label="Previous frame (Left arrow)" onClick={goBack} />
          <IconButton icon={forwards ? Pause : Play} label={forwards ? 'Pause (Space)' : backwards ? 'Play' : 'Play (Space)'} className="bg-neutral-900 text-white hover:bg-neutral-700 hover:text-white" onClick={() => play(false)} />
          <IconButton ref={next} icon={ChevronRight} label="Next frame (Right arrow)" onClick={goOn} />
          <IconButton icon={Repeat} label="Loop (L)" pressed={loop} onClick={() => useStore.setState({ loop: !loop })} />
          <IconButton icon={muted ? VolumeX : Volume2} label={muted ? 'Turn sound on (M)' : 'Mute (M)'} pressed={muted} onClick={() => useStore.setState({ muted: !muted })} />
        </div>
        <Time />
      </div>
      <Timeline />
    </div>
  )
}

function Time() {
  const frame = useStore((s) => s.frame)
  return (
    <span className="justify-self-end text-neutral-500 tabular-nums">
      <span className="text-neutral-900">{(frame / FPS).toFixed(2)}</span> / {DURATION.toFixed(2)} s
    </span>
  )
}

/** The seconds below the playhead. They never change. */
const Ticks = memo(() => (
  <>
    {Array.from({ length: DURATION * 4 + 1 }, (_, i) => (
      <div key={i} className="absolute bottom-0" style={{ left: `${(i / (DURATION * 4)) * 100}%` }}>
        {/* Blends in, so that it also shows on the orange of an effect. */}
        <div className={`w-px mix-blend-multiply ${i % 4 === 0 ? 'h-5 bg-neutral-400' : 'h-2 bg-neutral-300'}`} />
        {i % 4 === 0 && <span className={`absolute bottom-5.5 text-[11px] leading-4 text-neutral-500 ${i === 0 ? 'left-0' : i === DURATION * 4 ? 'right-0' : '-translate-x-1/2'}`}>{i / 4}s</span>}
      </div>
    ))}
  </>
))

/** Lights up when the option that is pointed at shows in the clip. */
function Moments() {
  const effect = useStore((s) => s.pointed)
  const options = useStore((s) => s.clip.options)
  // The one that is heard.
  const shape = useStore((s) => s.solo ?? '16:9')
  return effect && timesOf(effect, options, shape).map(([from, to]) => (
    <div key={`${effect} ${from}`} className="absolute bottom-0 h-5 rounded-[3px] bg-[#fcb24a] transition-opacity duration-150 starting:opacity-0 forced-colors:bg-[Highlight]" style={{ left: `${(from / DURATION) * 100}%`, width: `${((to - from) / DURATION) * 100}%` }}>
      {/* Above the ticks. */}
      <div className="absolute inset-y-0.5 left-0.5 z-1 w-0.5 rounded-full bg-white" />
      <div className="absolute inset-y-0.5 right-0.5 z-1 w-0.5 rounded-full bg-white" />
    </div>
  ))
}

function Timeline() {
  const frame = useStore((s) => s.frame)
  const track = useRef<HTMLDivElement>(null)
  const wasPlaying = useRef(false)
  const scrub = (event: PointerEvent) => {
    const { left, width } = track.current!.getBoundingClientRect()
    useStore.setState({ frame: clampFrame(((event.clientX - left) / width) * FRAMES) })
  }
  const release = () => {
    if (wasPlaying.current) useStore.setState({ playing: true })
    wasPlaying.current = false
  }
  return (
    <div
      ref={track}
      role="slider"
      tabIndex={0}
      aria-label="Playhead"
      aria-valuemin={0}
      aria-valuemax={DURATION}
      aria-valuenow={Number((frame / FPS).toFixed(2))}
      aria-valuetext={`${(frame / FPS).toFixed(2)} seconds`}
      // The playhead shows the focus, instead of an outline around everything.
      className="group/track relative mt-2 h-10 cursor-ew-resize touch-none outline-none select-none"
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        wasPlaying.current = useStore.getState().playing
        useStore.setState({ playing: false })
        scrub(event)
      }}
      onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && scrub(event)}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div className="absolute inset-x-0 bottom-0 h-5 rounded bg-neutral-100" />
      <Moments />
      <Ticks />
      <div className="absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-red-500" style={{ left: `${(frame / FRAMES) * 100}%` }}>
        <div className="absolute top-0 left-1/2 size-3 -translate-x-1/2 rounded-full bg-red-500 group-focus-visible/track:ring-3 group-focus-visible/track:ring-red-500/25" />
      </div>
    </div>
  )
}

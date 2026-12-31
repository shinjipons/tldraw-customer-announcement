import { Bot, Download, ListRestart, Redo2, Scan, Undo2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { SHOTS, type Shape } from '../../remotion/shots'
import { connectAgent, disconnectAgent, useAgent } from '../lib/agent'
import { customerFor } from '../lib/customer'
import { exportClip } from '../lib/exportClip'
import { MAIN_SHAPES, type Ellipse } from '../lib/ellipse'
import { settingsFor, type Changes, type Options } from '../lib/options'
import { missing, show, useStore } from '../lib/store'
import { ask } from './Ask'
import { LogoShift, LogoSize } from './LogoSliders'
import { Check, IconButton, Section, Segments, Select, Slider, TextField } from './ui'

export function OptionsPanel() {
  return (
    <aside aria-label="Options" className="flex min-h-0 flex-col border-l border-neutral-200 bg-white">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-neutral-200 pr-2 pl-4">
        <h1 className="font-medium">Options</h1>
        <div className="flex">
          <UndoRedo />
          <IconButton icon={ListRestart} label="Reset all options" onClick={async () => {
            const sure = await ask({ title: 'Reset all options?', text: 'Every option of this project goes back to how it started. The customer, logo and photos stay.', action: 'Reset options', danger: true })
            if (sure) useStore.getState().resetOptions()
          }} />
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"><Fields /></div>
      <Export />
    </aside>
  )
}

const KEY = navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl+'

function UndoRedo() {
  const history = useStore((s) => s.history[s.clip.id])
  const { undo, redo } = useStore.getState()
  return (
    <>
      <IconButton icon={Undo2} label={`Undo (${KEY}Z)`} disabled={!history?.past.length} onClick={undo} />
      <IconButton icon={Redo2} label={`Redo (${KEY}Shift+Z)`} disabled={!history?.future.length} onClick={redo} />
    </>
  )
}

function Fields() {
  const clip = useStore((s) => s.clip)
  const handles = useStore((s) => s.handles)
  const { edit, setOptions } = useStore.getState()
  const o = clip.options
  const ellipseShape = useStore((s) => s.ellipseShape)
  const ellipse = o.ellipses[ellipseShape]
  const { ink } = o
  /** Whether a shape on the canvas has the two logos side by side. */
  const beside = useStore((s) => !s.solo || !SHOTS[s.solo].lockup.stacked)
  type Key = keyof Options
  const check = (key: { [K in Key]: Options[K] extends boolean ? K : never }[Key], label: string, hint?: string) => (
    <Check label={label} hint={hint} checked={o[key]} onChange={(checked) => setOptions({ [key]: checked } as Changes)} />
  )
  const ring = (key: keyof Ellipse, label: string, min: number, max: number, step: number, unit?: string) => (
    <Slider label={label} value={ellipse[key]} min={min} max={max} step={step} unit={unit} onChange={(value) => setOptions({ ellipses: { [ellipseShape]: { [key]: value } } })} />
  )
  const guide = (key: 'centre' | 'thirds' | 'margins' | 'ring', label: string) => (
    <Check label={label} disabled={!o.guides.enabled} checked={o.guides[key]} onChange={(checked) => setOptions({ guides: { [key]: checked } })} />
  )
  return (
    <>
      <Section title="Customer" open>
        <TextField label="Customer name" value={clip.customer} onChange={(customer) => edit({ customer })} />
        <TextField label="Message on the large photo" value={o.welcomeText} placeholder="No message" onChange={(welcomeText) => setOptions({ welcomeText })} />
        <TextField label="Name on the green cursor" value={o.username1} placeholder={clip.customer} onChange={(username1) => setOptions({ username1 })} />
        <TextField label="Name on the purple cursor" value={o.username2} placeholder={clip.customer} onChange={(username2) => setOptions({ username2 })} />
        <LogoSize />
        {beside && <LogoShift />}
        <button type="button" disabled={!clip.logo} onClick={() => useStore.setState({ marking: true, playing: false })} className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-neutral-200 font-medium hover:bg-neutral-50 disabled:opacity-40"><Scan size={14} /> {clip.logoPart ? 'Change the main part of the logo' : 'Mark the main part of the logo'}</button>
      </Section>
      <Section title="Animation" open>
        {check('showFrameCursors', 'Show frame cursors')}
        {check('turnTogether', 'Turn photos together')}
        {check('gridRipple', 'Grid ripple')}
        {check('showInkAndPen', 'Show ink and pen')}
        {check('buildLogo', 'Build the tldraw logo')}
        <Check label="Dotted grid" checked={o.grid.enabled} onChange={(enabled) => setOptions({ grid: { enabled } })} />
        <Check label="Hand throws the photo" checked={o.hands.throwImages} onChange={(throwImages) => setOptions({ hands: { throwImages } })} />
      </Section>
      <Section title="Ellipse" toggle={{ label: 'Show handles on the canvas', checked: handles, onChange: (on) => useStore.setState({ handles: on }) }}>
        <Segments label="Shape of the ellipse" wide value={ellipseShape} options={[...MAIN_SHAPES].reverse().map((shape) => ({ value: shape, label: shape }))} onChange={(shape) => (useStore.getState().solo ? show(shape) : useStore.setState({ ellipseShape: shape }))} />
        <p className="text-neutral-500">Each of these has its own ellipse. Drag its orange handles, or use the sliders. 1.91:1, 4:3 and 4:5 blend between them.</p>
        {ring('radiusX', 'Width', 0.1, 0.6, 0.005)}
        {ring('radiusY', 'Height', 0.1, 0.6, 0.005)}
        {ring('centerX', 'Centre, across', 0, 1, 0.005)}
        {ring('centerY', 'Centre, down', 0, 1, 0.005)}
        {ring('rotation', 'Rotation', -45, 45, 1, '°')}
        {ring('speedWhileDrawn', 'Speed while drawn', 0, 100, 5, '°/s')}
        {ring('depth', 'Perspective', 0, 1, 0.05)}
        <button type="button" onClick={() => setOptions({ ellipses: Object.fromEntries(MAIN_SHAPES.map((shape) => [shape, ellipse])) })} className="h-8 rounded-md border border-neutral-200 font-medium hover:bg-neutral-50">Copy {ellipseShape} to the other two</button>
      </Section>
      <Section title="Photos and ink">
        <Slider label="Rounded corners" value={o.imageRounding} min={0} max={2} step={0.05} onChange={(imageRounding) => setOptions({ imageRounding })} />
        <Slider label="Blur behind the large photo" value={o.blurBehindLargeImage} min={0} max={40} step={1} unit=" px" onChange={(blurBehindLargeImage) => setOptions({ blurBehindLargeImage })} />
        <Slider label="Photo changes per second" value={o.flipRate} min={0} max={12} step={1} onChange={(flipRate) => setOptions({ flipRate })} />
        <Slider label="Grid zoom" value={o.grid.zoom} min={0.1} max={8} step={0.05} unit="×" onChange={(zoom) => setOptions({ grid: { zoom } })} />
        <Slider label="Thinnest ink" value={ink.minWidth} min={1} max={40} step={0.5} unit=" px" onChange={(minWidth) => setOptions({ ink: { minWidth } })} />
        <Slider label="Thickest ink" value={ink.maxWidth} min={1} max={40} step={0.5} unit=" px" onChange={(maxWidth) => setOptions({ ink: { maxWidth } })} />
      </Section>
      <Section title="Sounds">
        <Select label="Marker" value={o.markerFilter} options={[{ value: 'off', label: 'Unfiltered' }, { value: '7 kHz', label: 'Bright' }, { value: '4 kHz', label: 'Soft' }, { value: '2.5 kHz', label: 'Muffled' }]} onChange={(markerFilter) => setOptions({ markerFilter })} />
        <Select label="Photos landing" value={o.stackClicks} options={[{ value: 'vault dial', label: 'Vault dial' }, { value: 'soft keys', label: 'Soft keys' }]} onChange={(stackClicks) => setOptions({ stackClicks })} />
      </Section>
      <Section title="Guides" toggle={{ label: 'Show guides', checked: o.guides.enabled, onChange: (enabled) => setOptions({ guides: { enabled } }) }}>
        {guide('centre', 'Centre')}
        {guide('thirds', 'Thirds')}
        {guide('margins', 'Margins')}
        {guide('ring', 'Path of the photos')}
        <p className="text-xs text-neutral-500">Only on this canvas, never in the export.</p>
      </Section>
      <Section title="AI agent"><Agent /></Section>
      <Section title="Danger zone" danger open>
        <Check label="Motion blur" hint="Only in the export, which becomes many times slower." checked={o.motionBlur.enabled} onChange={(enabled) => setOptions({ motionBlur: { enabled } })} />
      </Section>
    </>
  )
}

function Agent() {
  const status = useAgent((s) => s.status)
  return (
    <>
      <Check label="Let an AI agent edit" hint="Claude, or any app that supports MCP, on this computer." checked={status !== 'off'} onChange={(on) => (on ? connectAgent() : disconnectAgent())} />
      {status !== 'off' && (
        <p role="status" className="flex items-start gap-2 text-neutral-600">
          <Bot size={16} className={`shrink-0 ${status === 'connected' ? 'text-green-600' : 'text-neutral-400'}`} />
          {status === 'connected' ? 'An agent is connected.' : 'Waiting for an agent. The README explains how to set one up.'}
        </p>
      )}
    </>
  )
}

/** The sizes of the original prototype. */
const EXPORTS: { id: string; shape: Shape; width: number; height: number; use: string }[] = [
  { id: '16x9', shape: '16:9', width: 1920, height: 1080, use: 'YouTube, X, LinkedIn' },
  { id: '16x9-small', shape: '16:9', width: 1280, height: 720, use: 'Smaller file for sharing' },
  { id: '1.91x1', shape: '1.91:1', width: 1200, height: 628, use: 'LinkedIn, Facebook' },
  { id: '4x3', shape: '4:3', width: 1440, height: 1080, use: 'Slides, web pages' },
  { id: '1x1', shape: '1:1', width: 1080, height: 1080, use: 'Instagram, LinkedIn, X' },
  { id: '4x5', shape: '4:5', width: 1080, height: 1350, use: 'Instagram, LinkedIn' },
  { id: '9x16', shape: '9:16', width: 1080, height: 1920, use: 'Reels, TikTok, Shorts' },
]

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

const fileName = (name: string) => name.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-') || 'announcement'

function Export() {
  const [chosen, setChosen] = useState(['16x9', '1x1', '9x16'])
  const [sound, setSound] = useState(true)
  const [busy, setBusy] = useState<{ name: string; progress: number } | null>(null)
  const stop = useRef<AbortController>(null)
  const problem = useStore((s) => missing(s.clip))
  const supported = 'VideoEncoder' in window

  const run = async () => {
    const { clip, customer } = useStore.getState()
    useStore.setState({ playing: false, error: null })
    const { signal } = (stop.current = new AbortController())
    try {
      for (const { id, shape, width, height } of EXPORTS.filter((item) => chosen.includes(item.id))) {
        const name = `${shape}, ${width} × ${height}`
        setBusy({ name, progress: 0 })
        const settings = settingsFor(clip.options, shape)
        const blob = await exportClip({ settings, customer: customerFor(customer, clip), scale: width / SHOTS[shape].w, sound, signal, onProgress: (progress) => setBusy({ name, progress }) })
        save(blob, `tldraw-${fileName(clip.customer || clip.name)}-${id}.mp4`)
      }
    } catch (error) {
      if (!signal.aborted) useStore.setState({ error: `The export stopped. ${error instanceof Error ? error.message : error}` })
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label="Export" className="shrink-0 border-t border-neutral-200">
      <Section title="Export" open>
        <fieldset aria-label="Sizes to export" disabled={!!busy} className="flex min-w-0 flex-col">
          {EXPORTS.map(({ id, shape, width, height, use }) => {
            const on = chosen.includes(id)
            const long = Math.max(width, height)
            return (
              <label key={id} title={`${width} × ${height}`} className="-mx-2 flex h-7 cursor-pointer items-center gap-2 rounded-md pr-2 pl-7 hover:bg-neutral-50">
                <input type="checkbox" checked={on} onChange={() => setChosen(on ? chosen.filter((other) => other !== id) : [...chosen, id])} />
                <span aria-hidden className="grid size-5 shrink-0 place-items-center"><span className="rounded-[2px] border-[1.5px] border-neutral-500" style={{ width: (width / long) * 18, height: (height / long) * 18 }} /></span>
                <span className="w-11 font-medium tabular-nums">{shape}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-neutral-500">{use}</span>
              </label>
            )
          })}
          <div className="mt-1 border-t border-neutral-100 pt-2"><Check label="Keep audio" checked={sound} onChange={setSound} /></div>
        </fieldset>
      </Section>
      {/* Stays in sight while the list is closed. */}
      <div className="p-4">
        {busy ? (
          <div role="status">
            <div className="mb-2 flex justify-between">
              <span>Exporting {busy.name}</span>
              <span className="tabular-nums">{Math.round(busy.progress * 100)}%</span>
            </div>
            <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-neutral-200"><div className="h-full bg-blue-600" style={{ width: `${busy.progress * 100}%` }} /></div>
            <button type="button" onClick={() => stop.current?.abort()} className="h-9 w-full rounded-md border border-neutral-200 font-medium hover:bg-neutral-50">Cancel</button>
          </div>
        ) : (
          <>
            <button type="button" disabled={!!problem || !chosen.length || !supported} onClick={() => void run()} className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-blue-600 font-medium text-white hover:bg-blue-700 disabled:bg-neutral-200 disabled:text-neutral-500">
              <Download size={16} /> {chosen.length > 1 ? `Export ${chosen.length} videos` : 'Export video'}
            </button>
            {(problem || !supported) && <p className="mt-2 text-xs text-neutral-600">{supported ? problem : 'This browser cannot make videos. Use a recent Chrome, Edge or Safari.'}</p>}
          </>
        )}
      </div>
    </section>
  )
}

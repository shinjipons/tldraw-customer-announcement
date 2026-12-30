import { Bot, Download, RotateCcw } from 'lucide-react'
import { useRef, useState } from 'react'
import { SHOTS, type Shape } from '../../remotion/shots'
import { connectAgent, disconnectAgent, useAgent } from '../lib/agent'
import { exportClip } from '../lib/exportClip'
import { DEFAULTS, type Changes, type Options } from '../lib/options'
import { LOGO_SIZE, missing, useStore } from '../lib/store'
import { Check, IconButton, Section, Select, Slider, TextField } from './ui'

export function OptionsPanel() {
  return (
    <aside aria-label="Options" className="flex min-h-0 flex-col border-l border-neutral-200 bg-white">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-neutral-200 pr-2 pl-4">
        <h1 className="font-medium">Options</h1>
        <IconButton icon={RotateCcw} label="Reset all options" onClick={() => confirm('Reset every option of this announcement? The customer, logo and photos stay.') && useStore.getState().resetOptions()} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto"><Fields /></div>
      <Export />
    </aside>
  )
}

function Fields() {
  const clip = useStore((s) => s.clip)
  const { edit, setOptions } = useStore.getState()
  const o = clip.options
  const { ellipseProperties: ellipse, ink } = o
  type Key = keyof Options
  const check = (key: { [K in Key]: Options[K] extends boolean ? K : never }[Key], label: string, hint?: string) => (
    <Check label={label} hint={hint} checked={o[key]} onChange={(checked) => setOptions({ [key]: checked } as Changes)} />
  )
  const ring = (key: 'centerX' | 'centerY' | 'radiusX' | 'radiusY' | 'rotation' | 'degreesPerSecond' | 'speedWhileDrawn' | 'depth', label: string, min: number, max: number, step: number, unit?: string) => (
    <Slider label={label} value={ellipse[key]} min={min} max={max} step={step} unit={unit} onChange={(value) => setOptions({ ellipseProperties: { [key]: value } })} />
  )
  const guide = (key: 'centre' | 'thirds' | 'margins' | 'ring', label: string) => (
    <Check label={label} checked={o.guides[key]} onChange={(checked) => setOptions({ guides: { [key]: checked } })} />
  )
  return (
    <>
      <Section title="Customer" open>
        <TextField label="Customer name" value={clip.name} onChange={(name) => edit({ name })} />
        <TextField label="Message on the large photo" value={o.welcomeText} placeholder="No message" onChange={(welcomeText) => setOptions({ welcomeText })} />
        <TextField label="Name on the green cursor" value={o.username1} placeholder={clip.name} onChange={(username1) => setOptions({ username1 })} />
        <TextField label="Name on the purple cursor" value={o.username2} placeholder={clip.name} onChange={(username2) => setOptions({ username2 })} />
        <Slider label="Logo size" value={clip.logoSize * 100} min={LOGO_SIZE.min * 100} max={LOGO_SIZE.max * 100} step={LOGO_SIZE.step * 100} unit="%" onChange={(size) => edit({ logoSize: size / 100 })} />
      </Section>
      <Section title="Animation" open>
        {check('showFrameCursors', 'Show frame cursors')}
        {check('turnTogether', 'Turn photos together')}
        {check('gridRipple', 'Grid ripple')}
        {check('showInkAndPen', 'Show ink and pen')}
        {check('buildLogo', 'Build the tldraw logo')}
        <Check label="Dotted grid" checked={o.grid.enabled} onChange={(enabled) => setOptions({ grid: { enabled } })} />
        <Check label="Hand throws the photo" checked={o.hands.throwImages} onChange={(throwImages) => setOptions({ hands: { throwImages } })} />
        <Check label="Motion blur" hint="Only in the export, which becomes many times slower." checked={o.motionBlur.enabled} onChange={(enabled) => setOptions({ motionBlur: { enabled } })} />
      </Section>
      <Section title="Ellipse">
        {ring('radiusX', 'Width', 0.1, 0.6, 0.005)}
        {ring('radiusY', 'Height', 0.1, 0.6, 0.005)}
        {ring('centerX', 'Centre, across', 0, 1, 0.005)}
        {ring('centerY', 'Centre, down', 0, 1, 0.005)}
        {ring('rotation', 'Rotation', -45, 45, 1, '°')}
        {ring('degreesPerSecond', 'Speed', 60, 300, 5, '°/s')}
        {ring('speedWhileDrawn', 'Speed while drawn', 0, 100, 5, '°/s')}
        {ring('depth', 'Perspective', 0, 1, 0.05)}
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
      <Section title="Guides">
        <Check label="Show guides" hint="Only on this canvas, never in the export." checked={o.guides.enabled} onChange={(enabled) => setOptions({ guides: { enabled } })} />
        {o.guides.enabled && (
          <div className="flex flex-col gap-3 pl-6">
            {guide('centre', 'Centre')}
            {guide('thirds', 'Thirds')}
            {guide('margins', 'Margins')}
            {guide('ring', 'Path of the photos')}
          </div>
        )}
      </Section>
      <Section title="AI agent"><Agent /></Section>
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

const EXPORTS: { shape: Shape; use: string }[] = [
  { shape: '16:9', use: 'YouTube, X, LinkedIn' },
  { shape: '1:1', use: 'Instagram and LinkedIn feed' },
  { shape: '9:16', use: 'Reels, TikTok, Shorts, Stories' },
  { shape: '4:3', use: 'Slides, web pages' },
]

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

const fileName = (name: string) => name.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-') || 'announcement'

function Export() {
  const [shapes, setShapes] = useState<Shape[]>(['16:9', '1:1', '9:16'])
  const [sound, setSound] = useState(true)
  const [busy, setBusy] = useState<{ shape: Shape; progress: number } | null>(null)
  const stop = useRef<AbortController>(null)
  const problem = useStore((s) => missing(s.clip))
  const supported = 'VideoEncoder' in window

  const run = async () => {
    const { clip, customer } = useStore.getState()
    useStore.setState({ playing: false, error: null })
    const { signal } = (stop.current = new AbortController())
    try {
      for (const { shape } of EXPORTS.filter((item) => shapes.includes(item.shape))) {
        setBusy({ shape, progress: 0 })
        const settings = { ...DEFAULTS, ...clip.options, shape }
        const blob = await exportClip({ settings, customer: { ...customer, logo: { ...customer.logo, size: clip.logoSize } }, sound, signal, onProgress: (progress) => setBusy({ shape, progress }) })
        save(blob, `tldraw-${fileName(clip.name)}-${shape.replace(':', 'x')}.mp4`)
      }
    } catch (error) {
      if (!signal.aborted) useStore.setState({ error: `The export stopped. ${error instanceof Error ? error.message : error}` })
    } finally {
      setBusy(null)
    }
  }

  return (
    <section aria-label="Export" className="shrink-0 border-t border-neutral-200 p-4">
      <fieldset disabled={!!busy} className="mb-3 flex flex-col gap-1">
        <legend className="mb-2 font-medium">Export</legend>
        {EXPORTS.map(({ shape, use }) => {
          const { w, h } = SHOTS[shape]
          const on = shapes.includes(shape)
          return (
            <label key={shape} className="-mx-2 flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1 hover:bg-neutral-50">
              <input type="checkbox" checked={on} onChange={() => setShapes(on ? shapes.filter((other) => other !== shape) : [...shapes, shape])} />
              <span aria-hidden className="grid size-6 shrink-0 place-items-center"><span className="rounded-[2px] border-[1.5px] border-neutral-500" style={{ width: (w / Math.max(w, h)) * 22, height: (h / Math.max(w, h)) * 22 }} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex justify-between"><span className="font-medium">{shape}</span><span className="text-xs text-neutral-400 tabular-nums">{w} × {h}</span></span>
                <span className="block text-xs text-neutral-500">{use}</span>
              </span>
            </label>
          )
        })}
        <div className="mt-1 border-t border-neutral-100 pt-2"><Check label="Include sound" checked={sound} onChange={setSound} /></div>
      </fieldset>
      {busy ? (
        <div role="status">
          <div className="mb-2 flex justify-between">
            <span>Exporting {busy.shape}</span>
            <span className="tabular-nums">{Math.round(busy.progress * 100)}%</span>
          </div>
          <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-neutral-200"><div className="h-full bg-neutral-900" style={{ width: `${busy.progress * 100}%` }} /></div>
          <button type="button" onClick={() => stop.current?.abort()} className="h-9 w-full rounded-md border border-neutral-200 font-medium hover:bg-neutral-50">Cancel</button>
        </div>
      ) : (
        <>
          <button type="button" disabled={!!problem || !shapes.length || !supported} onClick={() => void run()} className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-neutral-900 font-medium text-white hover:bg-neutral-700 disabled:bg-neutral-200 disabled:text-neutral-500">
            <Download size={16} /> {shapes.length > 1 ? `Export ${shapes.length} videos` : 'Export video'}
          </button>
          {(problem || !supported) && <p className="mt-2 text-xs text-neutral-600">{supported ? problem : 'This browser cannot make videos. Use a recent Chrome, Edge or Safari.'}</p>}
        </>
      )}
    </section>
  )
}

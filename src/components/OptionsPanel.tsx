import { Dices, Download, ListRestart, Redo2, Scan, Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SHOTS } from '../../remotion/shots'
import { exportAll, SIZES, useExport } from '../lib/exportAll'
import { prepareEllipses, randomizeEllipse } from '../lib/newEllipse'
import { DEFAULTS, type Changes, type Options } from '../lib/options'
import { missing, useStore } from '../lib/store'
import { tryClicks, tryMarker, tryPad } from '../lib/trySound'
import { AgentPanel, AgentStatus } from './AgentPanel'
import { ask } from './Ask'
import { ClipCheck } from './ClipCheck'
import { LogoShift, LogoSize } from './LogoSliders'
import { Slider } from './Slider'
import { Check, IconButton, Section, TextField } from './ui'
import { useSweep } from './useSweep'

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

/** From the least to the most muffled. */
const MARKERS = [
  { filter: 'off', name: 'Unfiltered' },
  { filter: '7 kHz', name: 'Bright' },
  { filter: '4 kHz', name: 'Soft' },
  { filter: '2.5 kHz', name: 'Muffled' },
] as const

/** The sounds of the photos as they land in the row. */
const LANDINGS = [
  { clicks: 'vault dial', name: 'Vault dial' },
  { clicks: 'soft keys', name: 'Soft keys' },
] as const

/** The chord in the background. */
const PADS = [
  { pad: 'light waves', name: 'Light waves' },
  { pad: 'warm', name: 'Warm' },
  { pad: 'glassy', name: 'Glassy' },
  { pad: 'drift', name: 'Drift' },
] as const

/** Poses per second with the 12 fps look on. */
const CHOPPY = 12

function Fields() {
  const clip = useStore((s) => s.clip)
  const handles = useStore((s) => s.handles)
  useEffect(prepareEllipses, [])
  const { edit, setOptions } = useStore.getState()
  const o = clip.options
  const { ink } = o
  /** Whether a shape on the canvas has the two logos side by side. */
  const beside = useStore((s) => !s.solo || !SHOTS[s.solo].lockup.stacked)
  type Key = keyof Options
  const check = (key: { [K in Key]: Options[K] extends boolean ? K : never }[Key], label: string, needs?: string) => (
    <ClipCheck label={label} clip={key} needs={needs} checked={o[key]} onChange={(checked) => setOptions({ [key]: checked } as Changes)} />
  )
  const guide = (key: 'centre' | 'thirds' | 'margins' | 'instagram', label: string, hint?: string) => (
    <Check label={label} hint={hint} disabled={!o.guides.enabled} checked={o.guides[key]} onChange={(checked) => setOptions({ guides: { [key]: checked } })} />
  )
  return (
    <>
      <Section title="Customer">
        <TextField label="Customer name" value={clip.customer} onChange={(customer) => edit({ customer })} />
        <TextField label="Message on the large photo" value={o.welcomeText} placeholder="No message" onChange={(welcomeText) => setOptions({ welcomeText })} />
        <TextField label="Name on the green cursor" value={o.username1} placeholder={clip.customer} onChange={(username1) => setOptions({ username1 })} />
        <TextField label="Name on the purple cursor" value={o.username2} placeholder={clip.customer} onChange={(username2) => setOptions({ username2 })} />
        <LogoSize />
        {beside && <LogoShift />}
        <button type="button" disabled={!clip.logo} onClick={() => useStore.setState({ marking: true, playing: false })} className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-neutral-200 font-medium hover:bg-neutral-50 disabled:opacity-40"><Scan size={14} /> Change logo bounds</button>
      </Section>
      <Section title="Effects">
        <div className="grid grid-cols-2 gap-x-2 gap-y-3">
          {check('showFrameCursors', 'Show frame cursors')}
          {check('swipePhotos', 'Swipe photos')}
          {check('turnTogether', 'Reveal logo at once')}
          <ClipCheck label="Dotted grid" clip="grid" checked={o.grid.enabled} onChange={(enabled) => setOptions({ grid: { enabled } })} />
          {check('gridRipple', 'Grid ripple', o.grid.enabled ? undefined : 'Turn on the dotted grid first')}
          {check('showInkAndPen', 'Show ink')}
          {check('buildLogo', 'Build tldraw logo')}
          <ClipCheck label="Hand over photo" clip="hands" checked={o.hands.throwImages} onChange={(throwImages) => setOptions({ hands: { throwImages } })} />
        </div>
      </Section>
      <Section title="Ellipse controls" toggle={{ label: 'Show the ellipse and its handles', shortcut: 'E', checked: handles, onChange: (on) => useStore.setState({ handles: on }) }}>
        {/* Shows the ellipse too, because on many frames nothing else of it is in sight. */}
        <button type="button" onClick={() => {
          randomizeEllipse()
          useStore.setState({ handles: true })
        }} className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-neutral-200 font-medium hover:bg-neutral-50"><Dices size={14} /> Randomize ellipse</button>
      </Section>
      <Section title="Photos">
        <Slider label="Border radius" effect="imageRounding" value={o.imageRounding} min={0} max={2} step={0.05} onChange={(imageRounding) => setOptions({ imageRounding })} />
        <Slider label="Blur radius" effect="blurBehindLargeImage" value={o.blurBehindLargeImage} min={0} max={40} step={1} unit=" px" onChange={(blurBehindLargeImage) => setOptions({ blurBehindLargeImage })} />
      </Section>
      <Section title="Ink" needs={o.showInkAndPen ? undefined : 'Turn on “Show ink” under Effects first.'}>
        <Slider label="Thinnest ink" effect="ink" disabled={!o.showInkAndPen} value={ink.minWidth} min={1} max={40} step={0.5} unit=" px" onChange={(minWidth) => setOptions({ ink: { minWidth } })} />
        <Slider label="Thickest ink" effect="ink" disabled={!o.showInkAndPen} value={ink.maxWidth} min={1} max={40} step={0.5} unit=" px" onChange={(maxWidth) => setOptions({ ink: { maxWidth } })} />
      </Section>
      <Section title="Sounds">
        <Slider label="Background pad" effect="pad" names={PADS.map(({ name }) => name)} value={PADS.findIndex(({ pad }) => pad === o.pad)} min={0} max={PADS.length - 1} step={1} onChange={(place) => {
          setOptions({ pad: PADS[place].pad })
          void tryPad(PADS[place].pad)
        }} />
        <Slider label="Marker muffliness" effect="markerFilter" names={MARKERS.map(({ name }) => name)} value={MARKERS.findIndex(({ filter }) => filter === o.markerFilter)} min={0} max={MARKERS.length - 1} step={1} onChange={(place) => {
          setOptions({ markerFilter: MARKERS[place].filter })
          void tryMarker(MARKERS[place].filter)
        }} />
        <Slider label="Photos landing" effect="stackClicks" names={LANDINGS.map(({ name }) => name)} value={LANDINGS.findIndex(({ clicks }) => clicks === o.stackClicks)} min={0} max={LANDINGS.length - 1} step={1} onChange={(place) => {
          setOptions({ stackClicks: LANDINGS[place].clicks })
          void tryClicks(LANDINGS[place].clicks)
        }} />
      </Section>
      <Section title="Guides" toggle={{ label: 'Show guides', shortcut: 'G', checked: o.guides.enabled, onChange: (enabled) => setOptions({ guides: { enabled } }) }}>
        {guide('centre', 'Centre')}
        {guide('thirds', 'Thirds')}
        {guide('margins', 'Margins')}
        {guide('instagram', 'Instagram safe zones', 'Only shows on 9:16.')}
        <p className="text-xs text-neutral-500">Only on this canvas, never in the export.</p>
      </Section>
      <Section title="Edit with Claude" status={<AgentStatus />}><AgentPanel /></Section>
      <Section title="Danger zone" danger>
        <Check label="Motion blur" hint="18x longer to export" checked={o.motionBlur.enabled} onChange={(enabled) => setOptions({ motionBlur: { enabled } })} />
        <Check label="12 fps look" hint="Moves in steps, like stop motion." checked={o.posesPerSecond === CHOPPY} onChange={(on) => setOptions({ posesPerSecond: on ? CHOPPY : DEFAULTS.posesPerSecond })} />
        <Slider label="Photo changes per second" hint="Fast flashing can trigger seizures." value={o.flipRate} min={0} max={12} step={1} onChange={(flipRate) => setOptions({ flipRate })} />
      </Section>
    </>
  )
}

function Export() {
  const [chosen, setChosen] = useState(['16x9', '1x1', '9x16'])
  const [sound, setSound] = useState(true)
  const busy = useExport((s) => s.open && s.status === 'busy')
  const problem = useStore((s) => missing(s.clip))
  const supported = 'VideoEncoder' in window
  const choose = (id: string, on: boolean) => setChosen((now) => (on ? [...now.filter((other) => other !== id), id] : now.filter((other) => other !== id)))
  // The sizes, and then the audio.
  const sweep = useSweep((place, on) => (SIZES[place] ? choose(SIZES[place].id, on) : setSound(on)))

  return (
    <section aria-label="Export" className="shrink-0 border-t border-neutral-200">
      <Section title="Export" open>
        <fieldset aria-label="Sizes to export" disabled={busy} className="flex min-w-0 flex-col" {...sweep}>
          {SIZES.map(({ id, shape, width, height, use }) => {
            const on = chosen.includes(id)
            const long = Math.max(width, height)
            return (
              <label key={id} title={`${width} × ${height}`} className="-mx-2 flex h-7 cursor-pointer items-center gap-2 rounded-md pr-2 pl-7 hover:bg-neutral-50">
                <input type="checkbox" checked={on} onChange={(event) => choose(id, event.target.checked)} />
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
        <button type="button" disabled={busy || !!problem || !chosen.length || !supported} onClick={() => void exportAll(SIZES.filter(({ id }) => chosen.includes(id)), sound)} className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-blue-600 font-medium text-white hover:bg-blue-700 disabled:bg-neutral-200 disabled:text-neutral-500">
          <Download size={16} /> {busy ? 'Exporting…' : chosen.length > 1 ? `Export ${chosen.length} videos` : 'Export video'}
        </button>
        {(problem || !supported) && <p className="mt-2 text-xs text-neutral-600">{supported ? problem : 'This browser cannot make videos. Use a recent Chrome, Edge or Safari.'}</p>}
      </div>
    </section>
  )
}

import { Check } from 'lucide-react'
import { closeExport, useExport } from '../lib/exportAll'
import { ask } from './Ask'

const TITLES = { busy: 'Exporting…', done: 'Downloaded', failed: 'The export stopped' }

async function cancel() {
  const sure = await ask({ title: 'Cancel the export?', text: 'Nothing will be downloaded.', action: 'Cancel export', keep: 'Keep exporting', danger: true })
  // It can finish while the question is open. Then the tray stays, to say that it was downloaded.
  if (sure && useExport.getState().status === 'busy') closeExport()
}

/** Slides down from the top of the window during an export, and stays until it is closed. */
export function ExportTray() {
  const { open, status, rows, error } = useExport()
  return (
    <section
      aria-label="Export progress"
      className={`fixed top-0 left-1/2 z-40 w-88 -translate-x-1/2 rounded-b-xl bg-neutral-900 p-4 text-neutral-100 shadow-2xl transition-[translate,visibility] duration-300 ease-out motion-reduce:transition-none ${open ? '' : 'invisible -translate-y-full'}`}
    >
      <div className="flex flex-col gap-1">
        {rows.map(({ size: { id, shape }, progress }) => {
          const percent = Math.round(progress * 100)
          const label = <div className="flex h-full items-center justify-between px-2.5"><span>{shape}</span>{progress === 1 ? <Check size={16} /> : <span>{percent}%</span>}</div>
          const going = status === 'busy' && progress > 0
          return (
            <div key={id} role="progressbar" aria-label={shape} aria-valuenow={percent} className={`relative h-8 overflow-hidden rounded-md bg-neutral-700 font-medium tabular-nums ${going ? 'text-blue-300' : 'text-white'}`}>
              {label}
              {/* The same again in dark text on the colour, and only as much of it as is done. So the text changes right at the edge, and can be read on both. */}
              <div aria-hidden className={`absolute inset-0 transition-colors ${progress === 1 ? 'bg-green-300 text-green-800' : status === 'failed' ? 'bg-red-300 text-neutral-900' : 'bg-blue-300 text-blue-800'}`} style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}>{label}</div>
            </div>
          )
        })}
      </div>
      {status === 'failed' && (
        <div role="alert" className="mt-3">
          <p className="text-red-400">{error}</p>
          <p className="text-neutral-400">Nothing was downloaded.</p>
        </div>
      )}
      <footer className="mt-3 flex h-8 items-center justify-between">
        <h2 role="status" className="font-medium">{TITLES[status]}</h2>
        <button type="button" onClick={status === 'busy' ? cancel : closeExport} className={`h-8 rounded-md px-3 font-medium text-black ${status === 'busy' ? 'bg-red-500 hover:bg-red-600' : 'bg-yellow-300 hover:bg-yellow-400'}`}>{status === 'busy' ? 'Cancel' : 'Close'}</button>
      </footer>
    </section>
  )
}

import { closeExport, useExport } from '../lib/exportAll'

const TITLES = { busy: 'Exporting…', done: 'Downloaded', failed: 'The export stopped' }

/** Slides down from the top of the window during an export, and stays until it is closed. */
export function ExportTray() {
  const { open, status, rows, error } = useExport()
  return (
    <section
      aria-label="Export progress"
      className={`fixed top-0 left-1/2 z-40 w-88 -translate-x-1/2 rounded-b-xl bg-white p-4 shadow-2xl transition-[translate,visibility] duration-300 ease-out motion-reduce:transition-none ${open ? '' : 'invisible -translate-y-full'}`}
    >
      <header className="mb-3 flex h-8 items-center justify-between">
        <h2 role="status" className="font-medium">{TITLES[status]}</h2>
        <button type="button" onClick={closeExport} className="h-8 rounded-md border border-neutral-200 px-3 font-medium hover:bg-neutral-50">{status === 'busy' ? 'Cancel' : 'Close'}</button>
      </header>
      <ul className="flex flex-col gap-3">
        {rows.map(({ size: { id, shape }, progress }) => {
          const percent = Math.round(progress * 100)
          return (
            <li key={id} className="flex items-center gap-3 tabular-nums">
              <span className="w-11 font-medium">{shape}</span>
              <div role="progressbar" aria-label={shape} aria-valuenow={percent} className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200">
                <div className={`h-full rounded-full transition-colors ${progress === 1 ? 'bg-green-600' : 'bg-blue-600'}`} style={{ width: `${percent}%` }} />
              </div>
              <span className="w-9 text-right text-neutral-500">{percent}%</span>
            </li>
          )
        })}
      </ul>
      {status === 'failed' && (
        <div role="alert" className="mt-3">
          <p className="text-red-700">{error}</p>
          <p className="text-neutral-500">Nothing was downloaded.</p>
        </div>
      )}
    </section>
  )
}

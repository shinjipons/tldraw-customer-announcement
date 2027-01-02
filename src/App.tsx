import { useEffect } from 'react'
import { AssetsPanel } from './components/AssetsPanel'
import { Ask } from './components/Ask'
import { Canvas } from './components/Canvas'
import { ExportTray } from './components/ExportTray'
import { MarkLogo } from './components/MarkLogo'
import { OptionsPanel } from './components/OptionsPanel'
import { useStore } from './lib/store'

export function App() {
  const ready = useStore((s) => s.ready)
  const error = useStore((s) => s.error)
  useEffect(() => void useStore.getState().load(), [])

  if (!ready) return <p className="p-6 text-neutral-500">{error ?? 'Loading…'}</p>
  return (
    <div className="grid h-full min-w-[960px] grid-cols-[288px_minmax(0,1fr)_288px]">
      <AssetsPanel />
      <Canvas />
      <OptionsPanel />
      <Ask />
      <MarkLogo />
      <ExportTray />
      {error && (
        <div role="alert" className="fixed top-4 left-1/2 z-50 flex max-w-lg -translate-x-1/2 items-start gap-3 rounded-lg bg-neutral-900 px-4 py-3 text-white shadow-lg">
          <span className="whitespace-pre-line">{error}</span>
          <button className="font-medium underline" onClick={() => useStore.setState({ error: null })}>Close</button>
        </div>
      )}
    </div>
  )
}

import { useEffect, useRef } from 'react'
import { staticFile } from 'remotion'
import type { Effect } from '../lib/effects'
import { useStore } from '../lib/store'

const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

/**
 * A checkbox with a small looping clip that shows what it does. The clips are made by remotion/optionClips.tsx.
 * Pointing at it shows on the timeline when it happens.
 * `needs` says what has to be on first. Until then it cannot be used, but it keeps its tick.
 */
export function ClipCheck({ label, clip, checked, needs, onChange }: { label: string; clip: Effect; checked: boolean; needs?: string; onChange: (checked: boolean) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  // The announcement gets all the computer's attention while it plays.
  const playing = useStore((s) => s.playing)

  useEffect(() => {
    const { current } = video
    if (!current) return
    const cell = current.closest('label')!
    let seen = false
    let pointed = false
    const update = () => {
      if (seen && !playing && !needs && (pointed || !calm.matches)) current.play().catch(() => {})
      else current.pause()
    }
    // Also stops it in a closed section.
    const watcher = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting
      update()
    })
    const point = (event: Event) => {
      pointed = event.type === 'pointerenter' || event.type === 'focusin'
      update()
    }
    const events = ['pointerenter', 'pointerleave', 'focusin', 'focusout']
    watcher.observe(current)
    for (const name of events) cell.addEventListener(name, point)
    calm.addEventListener('change', update)
    return () => {
      watcher.disconnect()
      for (const name of events) cell.removeEventListener(name, point)
      calm.removeEventListener('change', update)
    }
  }, [playing, needs])

  const on = checked && !needs
  const lightUp = () => useStore.setState({ pointed: clip })
  const leave = () => useStore.setState({ pointed: null })

  return (
    <label
      title={needs}
      onPointerEnter={lightUp}
      onPointerLeave={leave}
      // A click also gives it the focus, but should not keep the timeline lit up.
      onFocus={(event) => event.target.matches(':focus-visible') && lightUp()}
      onBlur={leave}
      className={`group/clip relative block ${needs ? 'opacity-50' : 'cursor-pointer'}`}
    >
      <span className={`block aspect-[4/3] overflow-hidden rounded-md border bg-neutral-50 ${on ? 'border-blue-500 ring-1 ring-blue-500' : `border-neutral-200 ${needs ? '' : 'group-hover/clip:border-neutral-400'}`}`}>
        <video
          ref={video}
          src={staticFile(`options/${clip}.mp4`)}
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden
          // Without movement, it shows the middle of the clip, where most of them say the most.
          onLoadedMetadata={({ currentTarget }) => calm.matches && (currentTarget.currentTime = currentTarget.duration / 2)}
          className={`size-full object-cover transition-[opacity,filter] ${on ? '' : `opacity-50 grayscale ${needs ? '' : 'group-hover/clip:opacity-80'}`}`}
        />
      </span>
      <input type="checkbox" className="absolute top-1.5 left-1.5" checked={checked} disabled={!!needs} onChange={(event) => onChange(event.target.checked)} />
      <span className={`mt-1 block text-xs ${on ? 'text-neutral-900' : 'text-neutral-600'}`}>{label}</span>
    </label>
  )
}

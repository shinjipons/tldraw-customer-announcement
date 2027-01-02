import { useRef, type MouseEvent, type PointerEvent } from 'react'

/**
 * For a list of checkboxes with labels. Press one and drag over others, and they all get the value that the first one
 * changes to. `set` gets the place of a checkbox in the list. A press without dragging is still a normal click.
 * Not for touch, where dragging scrolls.
 */
export function useSweep(set: (place: number, checked: boolean) => void) {
  const sweep = useRef<{ first: number; last: number | null; value: boolean; moved: boolean } | null>(null)
  const find = (event: PointerEvent<HTMLElement>) => {
    const labels = [...event.currentTarget.querySelectorAll('label')]
    const place = labels.findIndex((label) => label.contains(event.target as Node))
    return { place, box: labels[place]?.querySelector('input') }
  }
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      sweep.current = null
      if (event.button !== 0 || event.pointerType === 'touch') return
      const { place, box } = find(event)
      if (box && !box.matches(':disabled')) sweep.current = { first: place, last: place, value: !box.checked, moved: false }
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const now = sweep.current
      // It may have been let go outside the list.
      if (!now || !(event.buttons & 1)) return
      const { place } = find(event)
      if (place < 0 || place === now.last || (!now.moved && place === now.first)) return
      if (!now.moved) set(now.first, now.value)
      now.moved = true
      // A fast pointer skips some, so this includes the ones in between.
      const from = now.last ?? place
      for (let i = Math.min(from, place); i <= Math.max(from, place); i++) set(i, now.value)
      now.last = place
    },
    onPointerLeave: () => {
      if (sweep.current) sweep.current.last = null
    },
    // Letting go on the first one again is also a click, which would change it back. Clicks from the keyboard have no detail.
    onClickCapture: (event: MouseEvent) => {
      if (sweep.current?.moved && event.detail > 0) event.preventDefault()
    },
  }
}

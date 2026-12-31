import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Effect } from '../lib/effects'
import { endStep } from '../lib/history'
import { lightsUp } from './lightsUp'

/** A pointer that moves less than this many pixels clicks, and doesn't drag. */
const CLICK = 3

/**
 * A bar with its name and value inside, like the ones in Blender and DialKit. Drag it from anywhere, with Shift for
 * small changes, or click it to type a number. Below it is a real range input, for the keyboard and
 * screen readers. Pointing at one with an `effect` shows on the timeline when it happens.
 * With `names`, its values are the places in that list. It shows a mark for each, and a click goes to the closest one.
 */
export function Slider({ label, hint, effect, disabled, value, min, max, step, unit = '', names, onChange }: { label: string; hint?: string; effect?: Effect; disabled?: boolean; value: number; min: number; max: number; step: number; unit?: string; names?: readonly string[]; onChange: (value: number) => void }) {
  const range = useRef<HTMLInputElement>(null)
  const hintId = useId()
  const drag = useRef<{ x: number; raw: number; sent: number; moved: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [typing, setTyping] = useState(false)
  const cancelled = useRef(false)
  /** The pointer gave it the focus, so it needs no ring until a key is used. */
  const [pointed, setPointed] = useState(false)

  const shown = Number(value.toFixed(3))
  const text = names?.[shown] ?? `${shown}${unit}`
  const clamp = (n: number) => Math.min(max, Math.max(min, n))
  /** The closest value that the slider can have. */
  const snap = (n: number) => Number(clamp(Math.round(n / step) * step).toFixed(4))
  const place = (n: number) => ((clamp(n) - min) / (max - min)) * 100
  // Values that go both ways fill the bar from zero.
  const [from, at] = [place(Math.max(min, 0)), place(value)]

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || typing || disabled) return
    event.currentTarget.setPointerCapture(event.pointerId)
    range.current!.focus()
    setPointed(true)
    drag.current = { x: event.clientX, raw: value, sent: value, moved: false }
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const now = drag.current
    if (!now) return
    const by = event.clientX - now.x
    if (!now.moved) {
      if (Math.abs(by) < CLICK) return
      now.moved = true
      setDragging(true)
    }
    now.x = event.clientX
    now.raw = clamp(now.raw + (by / event.currentTarget.offsetWidth) * (max - min) * (event.shiftKey ? 0.1 : 1))
    const next = snap(now.raw)
    if (next === now.sent) return
    now.sent = next
    onChange(next)
  }
  const stop = (click?: PointerEvent<HTMLDivElement>) => {
    if (click && drag.current && !drag.current.moved) {
      if (names) {
        const { left, width } = click.currentTarget.getBoundingClientRect()
        const next = snap(min + ((click.clientX - left) / width) * (max - min))
        if (next !== value) onChange(next)
      } else startTyping()
    }
    drag.current = null
    setDragging(false)
  }

  const startTyping = () => {
    cancelled.current = false
    setTyping(true)
  }
  const finish = (text: string) => {
    const typed = parseFloat(text.replace(',', '.'))
    if (!cancelled.current && Number.isFinite(typed) && snap(typed) !== shown) {
      onChange(snap(typed))
      // Pressing something else ends the typing, and what that changes is another step to undo.
      endStep()
    }
    setTyping(false)
  }
  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' && event.key !== 'Escape') return
    // Escape would also close the dialog around it.
    event.preventDefault()
    cancelled.current = event.key === 'Escape'
    range.current!.focus()
  }

  const bar = (
    <div
      {...(effect && lightsUp(effect))}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={() => stop()}
      // Keeps the focus on the range input.
      onMouseDown={(event) => !typing && event.preventDefault()}
      title={typing || disabled ? undefined : names ? 'Drag, or click a step.' : 'Drag, or click to type. Shift for small changes.'}
      className={`slider group/slider relative flex h-8 touch-pan-y items-center justify-between gap-2 overflow-hidden rounded-md px-2.5 outline-offset-1 outline-blue-500 forced-colors:border [details_.slider+&]:-mt-1.5 ${pointed ? '' : 'has-[[type=range]:focus-visible]:outline-2'} ${typing ? 'bg-white ring-1 ring-blue-500 ring-inset' : disabled ? 'bg-neutral-100' : `cursor-ew-resize ${dragging ? 'bg-neutral-200' : 'bg-neutral-100 hover:bg-neutral-200/70'}`}`}
    >
      <input
        ref={range}
        type="range"
        disabled={disabled}
        aria-label={label}
        aria-describedby={hint && hintId}
        aria-valuetext={text}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        onBlur={() => setPointed(false)}
        onKeyDown={(event) => {
          setPointed(false)
          if (event.key !== 'Enter' || names) return
          event.preventDefault()
          startTyping()
        }}
        className="pointer-events-none absolute inset-0 opacity-0"
      />
      {!typing && (
        <>
          <span aria-hidden className={`absolute inset-y-0 forced-colors:bg-[Highlight] ${dragging ? 'bg-neutral-400/70' : `bg-neutral-300/70 ${disabled ? '' : 'group-hover/slider:bg-neutral-300'}`}`} style={{ left: `${Math.min(from, at)}%`, width: `${Math.abs(at - from)}%` }} />
          {names?.slice(1, -1).map((name, i) => <span key={name} aria-hidden className="absolute inset-y-2.5 w-px bg-neutral-400/60" style={{ left: `${place(i + 1)}%` }} />)}
          {/* The end that moves, kept inside the bar. */}
          {!disabled && <span aria-hidden className={`absolute inset-y-1.5 w-0.5 rounded-full bg-neutral-900 transition-opacity duration-150 ease-out ${dragging ? '' : 'opacity-0 group-hover/slider:opacity-50 group-has-[[type=range]:focus-visible]/slider:opacity-50'}`} style={{ left: `clamp(3px, calc(${at}% - 1px), calc(100% - 5px))` }} />}
        </>
      )}
      <span aria-hidden className="pointer-events-none relative truncate text-neutral-600">{label}</span>
      {typing ? (
        <input
          autoFocus
          inputMode="decimal"
          aria-label={`${label}${unit && `, in ${unit.trim()}`}`}
          defaultValue={shown}
          onFocus={(event) => event.target.select()}
          onBlur={(event) => finish(event.target.value)}
          onKeyDown={onKey}
          className="relative w-14 bg-transparent text-right tabular-nums outline-none"
        />
      ) : (
        <span aria-hidden className="pointer-events-none relative shrink-0 tabular-nums">{text}</span>
      )}
    </div>
  )
  if (!hint) return bar
  return (
    <div>
      {bar}
      <p id={hintId} className="mt-1 px-2.5 text-xs text-neutral-500">{hint}</p>
    </div>
  )
}

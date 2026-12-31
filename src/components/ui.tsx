import { ChevronRight, Ellipsis, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'

export const INPUT = 'h-8 w-full rounded-md border border-neutral-200 bg-white px-2 text-neutral-900 hover:border-neutral-300'

export function IconButton({ icon: Icon, label, pressed, className = '', ...props }: { icon: LucideIcon; label: string; pressed?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={`grid size-8 shrink-0 place-items-center rounded-md text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-40 aria-pressed:bg-neutral-200 aria-pressed:text-neutral-900 ${className}`}
      {...props}
    >
      <Icon size={16} />
    </button>
  )
}

/** A button with three dots that opens a list of actions below it. */
export function Menu({ label, items }: { label: string; items: { icon: LucideIcon; label: string; danger?: boolean; onSelect: () => void }[] }) {
  /** Where the list goes in the window. Lists inside something that scrolls would be cut off otherwise. */
  const [place, setPlace] = useState<CSSProperties | null>(null)
  const open = place !== null
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    list.current?.querySelector('button')?.focus()
    const shut = () => setPlace(null)
    const onPress = (event: PointerEvent) => !box.current?.contains(event.target as Node) && shut()
    window.addEventListener('pointerdown', onPress, true)
    window.addEventListener('scroll', shut, true)
    window.addEventListener('resize', shut)
    return () => {
      window.removeEventListener('pointerdown', onPress, true)
      window.removeEventListener('scroll', shut, true)
      window.removeEventListener('resize', shut)
    }
  }, [open])
  const toggle = () => {
    if (open) return setPlace(null)
    const { top, bottom, right } = box.current!.getBoundingClientRect()
    // Above the button when there is no space below it. The rows are 32 px, and the border and padding 10 px.
    const below = bottom + 4 + items.length * 32 + 10 < window.innerHeight
    setPlace({ right: document.documentElement.clientWidth - right, ...(below ? { top: bottom + 4 } : { bottom: window.innerHeight - top + 4 }) })
  }
  const close = () => {
    setPlace(null)
    box.current?.querySelector('button')?.focus()
  }
  const onKey = (event: KeyboardEvent) => {
    if (!open) return
    if (event.key === 'Escape') close()
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const buttons = [...list.current!.querySelectorAll('button')]
    const now = buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons.at((now + (event.key === 'ArrowDown' ? 1 : -1)) % buttons.length)?.focus()
  }
  return (
    <div ref={box} className="relative" onKeyDown={onKey} onBlur={(event) => event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) && setPlace(null)}>
      <IconButton icon={Ellipsis} label={label} aria-haspopup="menu" aria-expanded={open} onClick={toggle} className="aria-expanded:bg-neutral-100 aria-expanded:text-neutral-900" />
      {open && (
        <div ref={list} role="menu" aria-label={label} style={place} className="fixed z-20 w-48 rounded-lg border border-neutral-200 bg-white p-1 shadow-lg">
          {items.map(({ icon: Icon, label: name, danger, onSelect }) => (
            <button
              key={name}
              type="button"
              role="menuitem"
              onClick={() => {
                close()
                onSelect()
              }}
              className={`flex h-8 w-full items-center gap-2 rounded-md px-2 text-left outline-none ${danger ? 'text-red-700 hover:bg-red-50 focus-visible:bg-red-50' : 'hover:bg-neutral-100 focus-visible:bg-neutral-100'}`}
            >
              <Icon size={16} className={danger ? '' : 'text-neutral-500'} /> {name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Section({ title, open = false, danger = false, toggle, children }: {
  title: string
  open?: boolean
  danger?: boolean
  /** A checkbox on the right of the title, which works without opening the section. */
  toggle?: { label: string; checked: boolean; onChange: (checked: boolean) => void }
  children: ReactNode
}) {
  return (
    <details open={open} className="group border-b border-neutral-200">
      <summary className="flex h-10 list-none items-center gap-1.5 px-4 font-medium hover:bg-neutral-50">
        <ChevronRight size={14} className="text-neutral-400 transition-transform group-open:rotate-90" />
        <span className={danger ? 'text-red-700' : ''}>{title}</span>
        {toggle && <input type="checkbox" className="ml-auto" aria-label={toggle.label} title={toggle.label} checked={toggle.checked} onChange={(event) => toggle.onChange(event.target.checked)} />}
      </summary>
      <div className="flex flex-col gap-3 px-4 pt-1 pb-4">{children}</div>
    </details>
  )
}

/** A row of buttons of which one is on. */
export function Segments<T extends string | null>({ label, value, options, wide, onChange }: { label: string; value: T; options: readonly { value: T; label: string; title?: string }[]; wide?: boolean; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex gap-0.5 rounded-lg bg-neutral-200 p-0.5">
      {options.map((option) => (
        <button key={option.value} type="button" title={option.title} aria-pressed={option.value === value} onClick={() => onChange(option.value)} className={`h-7 rounded-md px-2.5 text-neutral-600 tabular-nums hover:text-neutral-900 aria-pressed:bg-white aria-pressed:text-neutral-900 aria-pressed:shadow-xs ${wide ? 'flex-1' : ''}`}>
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function TextField({ label, value, placeholder, onChange }: { label: string; value: string; placeholder?: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-neutral-600">{label}</span>
      <input className={INPUT} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

/** Indented below the title above it. */
export function Check({ label, hint, checked, disabled, onChange }: { label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className={`flex items-start gap-2 pl-5 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>
        {label}
        {hint && <span className="block text-xs text-neutral-500">{hint}</span>}
      </span>
    </label>
  )
}

export function Slider({ label, value, min, max, step, unit = '', onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (value: number) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="flex justify-between text-neutral-600">
        {label}
        <span className="text-neutral-900 tabular-nums">{Number(value.toFixed(3))}{unit}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  )
}

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-neutral-600">{label}</span>
      <select className={INPUT} value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  )
}

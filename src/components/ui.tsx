import { ChevronRight, Ellipsis, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { Effect } from '../lib/effects'
import { lightsUp } from './lightsUp'

export const INPUT = 'h-8 w-full rounded-md border border-neutral-200 bg-white px-2 text-neutral-900 hover:border-neutral-300'

export function IconButton({ icon: Icon, label, pressed, className = '', ...props }: { icon: LucideIcon; label: string; pressed?: boolean } & ComponentProps<'button'>) {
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

/** Shows which key does the same. Screen readers hear it from `aria-keyshortcuts` on the control instead. */
export function Kbd({ children }: { children: string }) {
  return <kbd aria-hidden className="grid h-5 min-w-5 place-items-center rounded border border-neutral-200 bg-neutral-50 px-1 font-sans text-[11px] font-medium text-neutral-500">{children}</kbd>
}

/** Opens and closes. The browser remembers which, by its title. */
export function Section({ title, open = false, danger = false, needs, toggle, children }: {
  title: string
  /** Whether it is open on the first visit. */
  open?: boolean
  danger?: boolean
  /** Says what has to be on for this section to change anything. Until then it is faded, and what is in it should be disabled. */
  needs?: string
  /** A checkbox on the right of the title, which works without opening the section. */
  toggle?: { label: string; shortcut: string; checked: boolean; onChange: (checked: boolean) => void }
  children: ReactNode
}) {
  const key = `section-${title}`
  const [openAtFirst] = useState(() => (localStorage.getItem(key) ?? (open ? 'open' : 'closed')) === 'open')
  return (
    <details open={openAtFirst} onToggle={(event) => localStorage.setItem(key, event.currentTarget.open ? 'open' : 'closed')} className="group border-b border-neutral-200">
      <summary className="flex h-10 list-none items-center gap-1.5 px-4 font-medium hover:bg-neutral-50">
        <ChevronRight size={14} className="text-neutral-400 transition-transform group-open:rotate-90" />
        <span className={`transition-opacity ${danger ? 'text-red-700' : ''} ${needs ? 'opacity-50' : ''}`}>{title}</span>
        {toggle && (
          <span className="ml-auto flex items-center gap-2">
            <Kbd>{toggle.shortcut}</Kbd>
            <input type="checkbox" aria-label={toggle.label} title={toggle.label} aria-keyshortcuts={toggle.shortcut} checked={toggle.checked} onChange={(event) => toggle.onChange(event.target.checked)} />
          </span>
        )}
      </summary>
      <div className="flex flex-col gap-3 px-4 pt-1 pb-4">
        {needs && <p className="px-2.5 text-xs text-neutral-500">{needs}</p>}
        <div className={`flex flex-col gap-3 transition-opacity ${needs ? 'opacity-50' : ''}`}>{children}</div>
      </div>
    </details>
  )
}

/** A row of buttons of which one is on. */
export function Segments<T extends string | null>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string; title?: string }[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex gap-0.5 rounded-lg bg-neutral-200 p-0.5">
      {options.map((option) => (
        <button key={option.value} type="button" title={option.title} aria-pressed={option.value === value} onClick={() => onChange(option.value)} className="h-7 rounded-md px-2.5 text-neutral-600 tabular-nums hover:text-neutral-900 aria-pressed:bg-blue-600 aria-pressed:text-white">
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

/** For something that starts or stops, rather than a setting of the clip. Indented below the title above it. */
export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer flex-col gap-1 pl-5">
      <span className="flex items-center justify-between gap-2 font-medium">
        {label}
        <span className="relative h-5 w-9 shrink-0">
          <input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0" />
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full bg-neutral-300 transition-colors peer-checked:bg-green-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-600 motion-reduce:transition-none" />
          <span aria-hidden className="pointer-events-none absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-4 motion-reduce:transition-none" />
        </span>
      </span>
      {hint && <span className="text-xs text-neutral-500">{hint}</span>}
    </label>
  )
}

export function Select<T extends string>({ label, effect, value, options, onChange }: { label: string; effect?: Effect; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <label {...(effect && lightsUp(effect))} className="flex flex-col gap-1">
      <span className="text-neutral-600">{label}</span>
      <select className={INPUT} value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  )
}

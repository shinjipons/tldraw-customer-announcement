import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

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

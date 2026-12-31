import { LOGO_SHIFT, LOGO_SIZE, useStore } from '../lib/store'
import { Slider } from './Slider'

// The Options panel and the dialog to mark the main part of the logo share these.

/** The size of the customer logo. */
export function LogoSize() {
  const size = useStore((s) => s.clip.logoSize)
  return <Slider label="Logo size" value={size * 100} min={LOGO_SIZE.min * 100} max={LOGO_SIZE.max * 100} step={LOGO_SIZE.step * 100} unit="%" onChange={(next) => void useStore.getState().edit({ logoSize: next / 100 })} />
}

/** Moves the customer logo down, or up, where it is beside tldraw. */
export function LogoShift() {
  const shift = useStore((s) => s.clip.logoShiftY)
  return <Slider label="Shift Y" value={shift * 100} min={LOGO_SHIFT.min * 100} max={LOGO_SHIFT.max * 100} step={LOGO_SHIFT.step * 100} unit="%" onChange={(next) => void useStore.getState().edit({ logoShiftY: next / 100 })} />
}

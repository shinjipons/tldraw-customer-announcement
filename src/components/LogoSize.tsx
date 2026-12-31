import { LOGO_SIZE, useStore } from '../lib/store'
import { Slider } from './ui'

/** The size of the customer logo, which the Options panel and the dialog to mark its main part share. */
export function LogoSize() {
  const size = useStore((s) => s.clip.logoSize)
  return <Slider label="Logo size" value={size * 100} min={LOGO_SIZE.min * 100} max={LOGO_SIZE.max * 100} step={LOGO_SIZE.step * 100} unit="%" onChange={(next) => void useStore.getState().edit({ logoSize: next / 100 })} />
}

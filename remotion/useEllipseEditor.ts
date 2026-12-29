import { useState } from 'react'
import { getRemotionEnvironment } from 'remotion'
import type { EllipseValues } from './EllipseHandles'

/** The ellipse while it is being dragged in Studio, and saving it to Root.tsx afterwards. Outside Studio it changes nothing. */
export function useEllipseEditor<Props extends { ellipseProperties: EllipseValues }>(compositionId: string, props: Props) {
  const saved = props.ellipseProperties
  const [draft, setDraft] = useState<{ basedOn: string; values: Partial<EllipseValues> } | null>(null)
  const basedOn = JSON.stringify(saved)
  // Once the settings change, whether saved from here or edited in the panel, they win over the draft.
  const values = draft?.basedOn === basedOn ? draft.values : null

  const drag = (next: Partial<EllipseValues>) => setDraft({ basedOn, values: { ...values, ...next } })

  const drop = async (dropped: Partial<EllipseValues>) => {
    if (!getRemotionEnvironment().isStudio) return
    if (Object.entries(dropped).every(([key, value]) => saved[key as keyof EllipseValues] === value)) return setDraft(null)
    try {
      const { saveDefaultProps } = await import('@remotion/studio')
      await saveDefaultProps({
        compositionId,
        // Not the settings Studio passes in here: those can be from before the last save, and would undo it.
        defaultProps: () => ({ ...props, ellipseProperties: { ...saved, ...dropped } }),
      })
    } catch (error) {
      console.error('The ellipse could not be saved to Root.tsx.', error)
      setDraft(null)
    }
  }

  return { values, drag, drop }
}

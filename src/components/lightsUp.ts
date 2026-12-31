import type { FocusEvent } from 'react'
import type { Effect } from '../lib/effects'
import { useStore } from '../lib/store'

/** For the element of an option: pointing at it, or moving to it with the keyboard, shows on the timeline when the effect happens. */
export function lightsUp(effect: Effect) {
  const lightUp = () => useStore.setState({ pointed: effect })
  // Another one may have lit up already.
  const leave = () => useStore.getState().pointed === effect && useStore.setState({ pointed: null })
  return {
    onPointerEnter: lightUp,
    onPointerLeave: leave,
    // A click also gives it the focus, but should not keep the timeline lit up.
    onFocus: (event: FocusEvent) => event.target.matches(':focus-visible') && lightUp(),
    onBlur: leave,
  }
}

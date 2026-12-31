import type { CSSProperties, ReactNode } from 'react'
import { AbsoluteFill, useCurrentScale } from 'remotion'

/** What Instagram covers of a 9:16 video, in pixels of 1080 x 1920. Text and logos are safe inside SAFE. */
const SAFE = { left: 65, top: 269, width: 950, height: 979 }
/** Measured in the app, so they can move when Instagram changes its design. */
const BUTTONS = { left: 881, top: 971, width: 88, height: 698 }
const PROGRESS = { left: 131, top: 1701, width: 818, height: 10 }
const TABS = { left: 161, top: 1741, width: 758, height: 128 }

const COVERED = 'rgb(229 72 66 / 0.12)'
const BLUE = '#2f80ff'

/** The clip stays visible through all of it. */
export function InstagramZones() {
  /** One pixel on screen, in pixels of the video. */
  const pixel = 1 / useCurrentScale()
  const line = 2 * pixel
  // Equally large on screen in every preview, until the names would no longer fit.
  const fontSize = Math.min(11 * pixel, 38)
  const measured = (box: CSSProperties): CSSProperties => ({ position: 'absolute', ...box, backgroundColor: 'rgb(229 72 66 / 0.14)', outline: `${line}px dashed #e54842`, outlineOffset: -line })
  const name = (place: CSSProperties, color: string, children: ReactNode) => (
    <div style={{ position: 'absolute', padding: '0.25em 0.6em', ...place, borderRadius: '1em', backgroundColor: color, color: '#fff', whiteSpace: 'nowrap' }}>{children}</div>
  )
  const gap = fontSize * 0.45
  const right = 1080 - SAFE.left - SAFE.width
  const bottom = 1920 - SAFE.top - SAFE.height
  return (
    <AbsoluteFill style={{ fontFamily: "Inter, 'Segoe UI', system-ui, sans-serif", fontSize, fontWeight: 600, lineHeight: 1.2 }}>
      <div style={{ position: 'absolute', inset: 0, borderStyle: 'solid', borderColor: COVERED, borderWidth: `${SAFE.top}px ${right}px ${bottom}px ${SAFE.left}px` }} />
      <div style={{ position: 'absolute', ...SAFE, backgroundColor: 'rgb(47 128 255 / 0.08)' }} />
      <div style={measured(BUTTONS)} />
      <div style={measured(PROGRESS)} />
      <div style={measured(TABS)} />
      <div style={{ position: 'absolute', ...SAFE, outline: `${line}px solid ${BLUE}`, outlineOffset: -line / 2 }} />
      {name({ left: gap, top: gap }, '#a62b26', 'Top bar')}
      {name({ left: SAFE.left + gap, top: SAFE.top + gap }, '#1d5fd6', 'Safe area for text')}
      {name({ left: gap, top: SAFE.top + SAFE.height + gap }, '#a62b26', 'Profile, caption & call to action')}
      {name({ left: BUTTONS.left + BUTTONS.width / 2, bottom: 1920 - BUTTONS.top - BUTTONS.height + gap, writingMode: 'vertical-rl', transform: 'translateX(-50%) rotate(180deg)', padding: '0.6em 0.25em' }, '#8a2824', 'Buttons (measured)')}
      {name({ left: PROGRESS.left + gap, bottom: 1920 - PROGRESS.top + gap }, '#8a2824', 'Progress bar (measured)')}
      {name({ left: TABS.left + gap, top: TABS.top + gap }, '#8a2824', 'Tab bar (measured)')}
    </AbsoluteFill>
  )
}

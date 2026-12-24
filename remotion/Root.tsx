import { Composition } from 'remotion'
import { Reveal, revealSchema } from './Reveal'
import { DURATION } from './timeline'

const FPS = 60

export function Root() {
  return (
    <Composition
      id="Reveal"
      component={Reveal}
      schema={revealSchema}
      width={1920}
      height={1080}
      fps={60}
      durationInFrames={DURATION * FPS}
      defaultProps={{
        customerName: 'The Onion',
        stage: 'lockup',
        posesPerSecond: 12,
        flipRate: 2,
        orbit: { centerX: 0.5, centerY: 0.495, radiusX: 0.345, radiusY: 0.31, degreesPerSecond: 150 },
        showOrbitPath: false,
        showFrameCursors: false,
      }}
    />
  )
}

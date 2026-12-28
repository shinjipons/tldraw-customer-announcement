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
        customer: 'walter-p-moore' as const,
        customerName: 'Steve Ruiz',
        secondCustomerName: 'Andreas Aslaksen',
        welcomeText: 'welcomes',
        buildLogo: false,
        stage: 'customer' as const,
        imageCount: 4,
        imageRounding: 0.45,
        posesPerSecond: 60,
        flipRate: 0,
        orbit: {
          centerX: 0.5,
          centerY: 0.5,
          radiusX: 0.405,
          radiusY: 0.25,
          rotation: -8,
          degreesPerSecond: 150,
          depth: 1,
        },
        ink: {
          minWidth: 9,
          maxWidth: 40,
          curve: {
            x1: 1,
            y1: 0,
            x2: 0.65,
            y2: 0.8,
          },
        },
        motionBlur: {
          enabled: true,
          shutterAngle: 90,
          samples: 24,
        },
        boxes: {
          cameraDistance: 20000,
        },
        grid: {
          enabled: true,
          zoom: 4,
        },
        hands: {
          throwImages: true,
          shadow: 0.4,
        },
        guides: {
          enabled: false,
          centre: false,
          thirds: false,
          margins: false,
          crops: false,
          ring: false,
          ellipseHandles: true,
        },
        showFrameCursors: true,
      }}
    />
  )
}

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
        customerName: '',
        welcomeText: 'welcomes',
        buildLogo: true,
        stage: 'customer' as const,
        imageCount: 4,
        imageRounding: 0.45,
        posesPerSecond: 60,
        flipRate: 0,
        orbit: {
          centerX: 0.5,
          centerY: 0.5,
          radiusX: 0.345,
          radiusY: 0.31,
          degreesPerSecond: 150,
          depth: 1,
        },
        ink: {
          minWidth: 6,
          maxWidth: 27,
          curve: {
            x1: 1,
            y1: 0.35,
            x2: 1,
            y2: 1,
          },
        },
        echo: {
          enabled: false,
          count: 1,
          delay: 0.08,
          scaleStart: 1,
          scaleEnd: 0.8,
          fade: 0.55,
          originX: 0.495,
          originY: 0.72,
        },
        motionBlur: {
          enabled: false,
          shutterAngle: 40,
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
          shadow: 0.3,
        },
        guides: {
          enabled: true,
          centre: true,
          thirds: false,
          margins: true,
          crops: false,
          ring: false,
          ellipseHandles: true,
        },
        showFrameCursors: true,
      }}
    />
  )
}

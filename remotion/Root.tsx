import { Composition } from 'remotion'
import { Reveal, revealSchema } from './Reveal'
import { SHOTS } from './shots'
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
      calculateMetadata={({ props }) => ({ width: SHOTS[props.shape].w, height: SHOTS[props.shape].h })}
      defaultProps={{
        showFrameCursors: true,
        swipePhotos: true,
        turnTogether: true,
        gridRipple: true,
        showInkAndPen: false,
        buildLogo: false,
        shape: '16:9' as const,
        customerLogo: 'walter-p-moore' as const,
        username1: 'Steve Ruiz',
        username2: 'Andreas Aslaksen',
        welcomeText: 'welcomes',
        imageCount: 4,
        imageRounding: 0.45,
        blurBehindLargeImage: 16,
        posesPerSecond: 60,
        flipRate: 0,
        ellipseProperties: {
          centerX: 0.5,
          centerY: 0.5,
          radiusX: 0.405,
          radiusY: 0.25,
          rotation: -8,
          degreesPerSecond: 150,
          speedWhileDrawn: 40,
          depth: 1,
          ellipseHandles: false,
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
        logoFlip: {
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
          margins: true,
          crops: false,
          ring: false,
          instagram: true,
        },
        markerFilter: '4 kHz' as const,
        stackClicks: 'vault dial' as const,
        pad: 'light waves' as const,
        motionBlur: {
          enabled: false,
          samples: 24,
        },
      }}
    />
  )
}

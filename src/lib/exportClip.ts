import { renderMediaOnWeb, renderStillOnWeb } from '@remotion/web-renderer'
import { Quality } from 'mediabunny'
import type { ComponentProps, ComponentType } from 'react'
import type { Customer } from '../../remotion/customers'
import { Reveal } from '../../remotion/Reveal'
import { SHOTS } from '../../remotion/shots'
import { fontsReady } from '../../remotion/fonts'
import { DURATION } from '../../remotion/timeline'
import { MIN_PHOTOS } from './customer'

export const FPS = 60
export const FRAMES = DURATION * FPS

/** Remotion counts exports: it sends the app's address, and nothing from the clip, to remotion.pro. Offline, that is skipped. */
const LICENCE = { licenseKey: import.meta.env.VITE_REMOTION_LICENSE_KEY || null, isProduction: import.meta.env.PROD }

export type ClipSettings = Omit<ComponentProps<typeof Reveal>, 'uploaded' | 'preview' | 'onEllipse'>

/**
 * The same quality in every frame, so that the still parts take almost no space. Lower is better and larger: at 27, the video
 * looks the same as an almost lossless one, at half the size of Remotion's best preset. Around 29, plain areas start to show patches.
 * Browsers without this way of encoding use a bitrate instead, in bits per second for 1920 × 1080.
 */
const QUANTIZER = 27
const BITRATE = 5_000_000
const qualityFor = (width: number, height: number) => new Quality({ quantizer: QUANTIZER, bitrate: Math.round((BITRATE * width * height) / (1920 * 1080)) })

/** The clip for an uploaded customer, in the shape that Remotion's exporter needs. The guides and handles are only for the preview. */
const clip = (settings: ClipSettings, customer: Customer) => ({
  id: 'Reveal',
  component: Reveal as unknown as ComponentType<Record<string, unknown>>,
  width: SHOTS[settings.shape].w,
  height: SHOTS[settings.shape].h,
  fps: FPS,
  durationInFrames: FRAMES,
  defaultProps: { ...settings, guides: { ...settings.guides, enabled: false }, ellipseProperties: { ...settings.ellipseProperties, ellipseHandles: false }, uploaded: customer } as Record<string, unknown>,
})

/** Makes the MP4 inside the browser. Refuses customers with too few photos. Needs WebCodecs, so a recent Chrome, Edge or Safari. */
export async function exportClip({ settings, customer, scale = 1, sound = true, onProgress, signal }: {
  settings: ClipSettings
  customer: Customer
  /** Size of the video, compared with SHOTS. */
  scale?: number
  sound?: boolean
  /** From 0 to 1. */
  onProgress?: (progress: number) => void
  signal?: AbortSignal
}): Promise<Blob> {
  if (customer.images.filter(Boolean).length < MIN_PHOTOS) throw new Error(`Add at least ${MIN_PHOTOS} photos to export the video.`)
  const composition = clip(settings, customer)
  await fontsReady
  const restore = smoothPhotos()
  try {
    const { getBlob } = await renderMediaOnWeb({
      composition,
      inputProps: composition.defaultProps,
      container: 'mp4',
      videoCodec: 'h264',
      videoBitrate: qualityFor(composition.width * scale, composition.height * scale),
      scale,
      signal: signal ?? null,
      onProgress: ({ progress }) => onProgress?.(progress),
      muted: !sound,
      ...LICENCE,
    })
    return await getBlob()
  } finally {
    restore()
  }
}

/** One frame of the clip as a PNG, at a fraction of its size. */
export async function stillOf(settings: ClipSettings, customer: Customer, frame: number, scale: number, format: 'png' | 'jpeg' = 'png'): Promise<Blob> {
  const composition = clip(settings, customer)
  await fontsReady
  const restore = smoothPhotos()
  try {
    const still = await renderStillOnWeb({ composition, inputProps: composition.defaultProps, frame, scale, ...LICENCE })
    return await still.blob({ format })
  } finally {
    restore()
  }
}

/**
 * Photos are drawn much smaller than their files. A canvas does that roughly by default, which makes fine detail
 * shimmer as they move, and Remotion has no setting for it. This makes every new canvas do it well during the export.
 */
function smoothPhotos() {
  const undo = [HTMLCanvasElement.prototype, OffscreenCanvas.prototype].map((prototype) => {
    const original = prototype.getContext
    prototype.getContext = function (this: HTMLCanvasElement & OffscreenCanvas, ...args: Parameters<typeof original>) {
      const context = (original as (...args: unknown[]) => unknown).apply(this, args)
      if (args[0] === '2d' && context) (context as CanvasRenderingContext2D).imageSmoothingQuality = 'high'
      return context
    } as never
    return () => void (prototype.getContext = original as never)
  })
  return () => undo.forEach((restore) => restore())
}

import { renderMediaOnWeb } from '@remotion/web-renderer'
import type { ComponentProps, ComponentType } from 'react'
import type { Customer } from '../../remotion/customers'
import { Reveal } from '../../remotion/Reveal'
import { SHOTS } from '../../remotion/shots'
import { DURATION } from '../../remotion/timeline'
import { MIN_PHOTOS } from './customer'

const FPS = 60

export type ClipSettings = Omit<ComponentProps<typeof Reveal>, 'uploaded'>

/** The clip for an uploaded customer, in the shape that Remotion's player and exporter need. */
export const clip = (settings: ClipSettings, customer: Customer) => ({
  id: 'Reveal',
  component: Reveal as unknown as ComponentType<Record<string, unknown>>,
  width: SHOTS[settings.shape].w,
  height: SHOTS[settings.shape].h,
  fps: FPS,
  durationInFrames: DURATION * FPS,
  defaultProps: { ...settings, uploaded: customer } as Record<string, unknown>,
})

/** Makes the MP4 inside the browser. Refuses customers with too few photos. Needs WebCodecs, so a recent Chrome, Edge or Safari. */
export async function exportClip({ settings, customer, onProgress, signal, isProduction = true }: {
  settings: ClipSettings
  customer: Customer
  /** From 0 to 1. */
  onProgress?: (progress: number) => void
  signal?: AbortSignal
  isProduction?: boolean
}): Promise<Blob> {
  if (customer.images.length < MIN_PHOTOS) throw new Error(`Add at least ${MIN_PHOTOS} photos to export the video.`)
  const composition = clip(settings, customer)
  const restore = smoothPhotos()
  try {
    const { getBlob } = await renderMediaOnWeb({
      composition,
      inputProps: composition.defaultProps,
      container: 'mp4',
      videoCodec: 'h264',
      videoBitrate: 'very-high',
      signal: signal ?? null,
      onProgress: ({ progress }) => onProgress?.(progress),
      isProduction,
    })
    return await getBlob()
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

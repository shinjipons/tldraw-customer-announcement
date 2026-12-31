import { memo } from 'react'
import { Img } from 'remotion'
import { fileUrl } from './customers'
import { PLACEHOLDER_COUNT, Placeholder } from './Placeholder'

/** How many different pictures there are to flip through. */
export const pictureCount = (images: string[]) => images.length || PLACEHOLDER_COUNT

/** One of the customer's images, cropped to cover its frame, or a placeholder while there are none. */
export function CustomerImage({ images, index }: { images: string[]; index: number }) {
  if (!images[index]) return <Placeholder index={index} />
  return <Img src={fileUrl(images[index])} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />
}

/** Keeps every image loaded but out of sight, so none of them flashes white the first time it shows in Studio. */
export const PreloadImages = memo(({ images }: { images: string[] }) =>
  images.filter(Boolean).map((src) => <Img key={src} src={fileUrl(src)} style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />),
)

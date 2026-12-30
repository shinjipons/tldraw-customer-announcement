import type { Customer, Logo } from '../../remotion/customers'
import { contrastRatio, saturation, type RGB } from './color'
import { isSvg, loadImage, makeCanvas, normalizeSvg } from './logo'

/** Longest side of a photo in the clip. The largest frame is about 1300 pixels wide. */
const MAX_PHOTO = 1600
/** Longest side of a logo that is not an SVG. */
const MAX_LOGO = 2048
const WHITE: RGB = [255, 255, 255]

export const PHOTO_TYPES = 'image/jpeg,image/png,image/webp'

/** The row that turns into the customer logo has four photos, and with fewer the same one would show twice. */
export const MIN_PHOTOS = 4

/** Things about a logo that the person should know, because the clip cannot fix them by itself. */
export type LogoNote =
  /** It was white, so it is shown in black. */
  | 'shown-in-black'
  /** Parts of it are too light to see well on the white canvas. */
  | 'partly-faint'
  /** It comes on a solid box in a colour, which stays visible. */
  | 'coloured-box'

export interface PreparedCustomer {
  customer: Customer
  notes: LogoNote[]
  /** Frees the uploaded files. Call it once the clip no longer shows them. */
  dispose: () => void
}

/** Turns uploaded files into a customer that the clip can show. Until there are photos, the preview shows stand-ins. */
export async function prepareCustomer({ name, logo, photos }: { name: string; logo: Blob; photos: Blob[] }): Promise<PreparedCustomer> {
  const urls: string[] = []
  const keep = (blob: Blob) => {
    const url = URL.createObjectURL(blob)
    urls.push(url)
    return url
  }
  const dispose = () => urls.splice(0).forEach((url) => URL.revokeObjectURL(url))
  try {
    const prepared = await prepareClipLogo(logo, keep)
    const images: string[] = []
    // One at a time: decoding many large photos at once can use up the memory.
    for (const photo of photos) images.push(keep(await preparePhoto(photo)))
    return { customer: { name, logo: prepared.logo, images }, notes: prepared.notes, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

async function prepareClipLogo(file: Blob, keep: (blob: Blob) => string): Promise<{ logo: Logo; notes: LogoNote[] }> {
  const vector = await isSvg(file)
  const source = vector ? await normalizeSvg(file) : file
  const image = await loadImage(source)
  const scale = Math.min(1, MAX_LOGO / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = makeCanvas(image.naturalWidth * scale, image.naturalHeight * scale)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, canvas.width, canvas.height)

  const { art, notes, inBlack } = measure(context.getImageData(0, 0, canvas.width, canvas.height))
  // An SVG stays an SVG, so it is sharp at every size. As a data address, the browser export also recognises it as one.
  const src = vector ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await source.text())}` : keep(await toBlob(canvas, 'image/png'))
  return { logo: { src, w: canvas.width, h: canvas.height, art, inBlack }, notes }
}

/** Finds the artwork inside the file, leaving out empty or white space around it, and checks that it shows on white. */
function measure({ data, width, height }: ImageData): { art: Logo['art']; notes: LogoNote[]; inBlack: boolean } {
  const pixel = (x: number, y: number) => (y * width + x) * 4
  const corners = [pixel(0, 0), pixel(width - 1, 0), pixel(0, height - 1), pixel(width - 1, height - 1)]
  const isWhite = (i: number) => data[i] > 247 && data[i + 1] > 247 && data[i + 2] > 247
  const boxed = corners.every((i) => data[i + 3] > 250)
  // The clip multiplies the logo with the canvas, so a white box around it disappears.
  const whiteBox = boxed && corners.every(isWhite)

  let [left, top, right, bottom] = [width, height, -1, -1]
  let ink = 0
  let white = 0
  let faint = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = pixel(x, y)
      if (data[i + 3] <= 8 || (whiteBox && isWhite(i))) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      // The colours of a sample are enough.
      if (data[i + 3] < 128 || (x + y * 3) % 7 !== 0) continue
      const color: RGB = [data[i], data[i + 1], data[i + 2]]
      ink++
      if (contrastRatio(color, WHITE) >= 1.6) continue
      faint++
      if (saturation(color) < 0.25) white++
    }
  }
  if (right < 0) throw new Error('This logo appears to be empty.')

  const share = (count: number) => (ink ? count / ink : 0)
  const inBlack = !boxed && share(white) > 0.85
  const notes: LogoNote[] = []
  if (inBlack) notes.push('shown-in-black')
  else if (share(faint) > 0.15) notes.push('partly-faint')
  if (boxed && !whiteBox) notes.push('coloured-box')
  return { art: { x: left, y: top, w: right - left + 1, h: bottom - top + 1 }, notes, inBlack }
}

/** Shrinks a photo to the size that the clip needs, and turns it upright if the camera was held sideways. */
async function preparePhoto(file: Blob): Promise<Blob> {
  const name = file instanceof File ? file.name : 'This photo'
  const image = await loadImage(file).catch(() => {
    throw new Error(`${name} could not be opened. Use a JPG, PNG or WebP photo.`)
  })
  const scale = Math.min(1, MAX_PHOTO / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = makeCanvas(image.naturalWidth * scale, image.naturalHeight * scale)
  const context = canvas.getContext('2d')!
  // JPG has no transparency, and would turn it black.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return toBlob(canvas, 'image/jpeg')
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('This image could not be prepared.'))), type, 0.92)
  })
}

import type { Customer, Logo } from '../../remotion/customers'
import { contrastRatio, saturation, type RGB } from './color'
import { isSvg, loadImage, makeCanvas, normalizeSvg } from './logo'

/** Longest side of a photo in the clip. The largest frame is about 1300 pixels wide. */
const MAX_PHOTO = 1600
/** Longest side of a logo that is not an SVG. */
const MAX_LOGO = 2048
const WHITE: RGB = [255, 255, 255]

/** The row that turns into the customer logo has four photos, and with fewer the same one would show twice. */
export const MIN_PHOTOS = 4

/** The main part of a logo, from 0 to 1 across and down its artwork. The empty space around the artwork doesn't count. */
export interface Part {
  x: number
  y: number
  w: number
  h: number
}
export const WHOLE: Part = { x: 0, y: 0, w: 1, h: 1 }
/** The shortest side of a part. */
export const SMALLEST_PART = 0.03

/** Rounds a part, and gives null when it is all of the logo. */
export function cleanPart(part: Part): Part | null {
  const round = (n: number) => Math.round(n * 1000) / 1000
  const { x, y, w, h } = { x: round(part.x), y: round(part.y), w: round(part.w), h: round(part.h) }
  return w > 0.995 && h > 0.995 ? null : { x, y, w, h }
}

/** The customer as a project shows it. */
export function customerFor(customer: Customer, { logoSize, logoPart, logoShiftY }: { logoSize: number; logoPart: Part | null; logoShiftY: number }): Customer {
  const { art } = customer.logo
  const part = logoPart ? { x: art.x + logoPart.x * art.w, y: art.y + logoPart.y * art.h, w: logoPart.w * art.w, h: logoPart.h * art.h } : undefined
  return { ...customer, logo: { ...customer.logo, size: logoSize, part, shiftY: logoShiftY } }
}

/** Things about a logo that the person should know, because the clip cannot fix them by itself. */
export type LogoNote =
  /** It was white, so it is shown in black. */
  | 'shown-in-black'
  /** Parts of it are too light to see well on the white canvas. */
  | 'partly-faint'
  /** It comes on a solid box in a colour, which stays visible. */
  | 'coloured-box'

/** Measures an uploaded logo, so the clip can show it. */
export async function prepareLogo(file: Blob): Promise<{ logo: Logo; notes: LogoNote[] }> {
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
  const src = vector ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await source.text())}` : URL.createObjectURL(await toBlob(canvas, 'image/png'))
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
export async function preparePhoto(file: Blob): Promise<Blob> {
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

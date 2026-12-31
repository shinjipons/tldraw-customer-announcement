import type { Logo } from '../../remotion/customers'
import type { Part } from './customer'
import { loadImage, makeCanvas } from './logo'

const LARGEST = { w: 1000, h: 700 }
/** Room for the numbers of the scale. */
const MARGIN = 44

/** The artwork of a logo with a scale around it, so an agent can say where its main part is. */
export async function pictureOf({ src, w, h, art, inBlack }: Logo, part: Part | null): Promise<Blob> {
  const image = await loadImage(await (await fetch(src)).blob())
  const scale = Math.min(LARGEST.w / art.w, LARGEST.h / art.h)
  const [width, height] = [art.w * scale, art.h * scale]
  const canvas = makeCanvas(width + 2 * MARGIN, height + 2 * MARGIN)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.translate(MARGIN, MARGIN)
  context.save()
  context.beginPath()
  context.rect(0, 0, width, height)
  context.clip()
  if (inBlack) context.filter = 'brightness(0)'
  context.drawImage(image, -art.x * scale, -art.y * scale, w * scale, h * scale)
  context.restore()

  context.font = '14px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.lineWidth = 1
  /** Lines at every tenth, with fewer numbers where there is little room. */
  const every = (length: number) => (length < 100 ? 5 : length < 250 ? 2 : 1)
  for (let i = 0; i <= 10; i++) {
    context.strokeStyle = i % 5 ? 'rgb(255 0 80 / 0.25)' : 'rgb(255 0 80 / 0.6)'
    context.beginPath()
    context.moveTo((i / 10) * width, -6)
    context.lineTo((i / 10) * width, height)
    context.moveTo(-6, (i / 10) * height)
    context.lineTo(width, (i / 10) * height)
    context.stroke()
    context.fillStyle = '#b00040'
    if (i % every(width) === 0) context.fillText(String(i / 10), (i / 10) * width, -18)
    if (i % every(height) === 0) context.fillText(String(i / 10), -24, (i / 10) * height)
  }
  if (part) {
    context.strokeStyle = '#2563eb'
    context.lineWidth = 3
    context.strokeRect(part.x * width, part.y * height, part.w * width, part.h * height)
  }
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The logo could not be drawn.'))), 'image/png'))
}

import { loadImage, makeCanvas } from './logo'

const CELL = { w: 400, h: 280 }
const GAP = 12

/** Photos next to each other with a number on each, so an agent can compare them in one look. */
export async function sheetOf(urls: string[]): Promise<Blob> {
  const images = await Promise.all(urls.map(async (url) => loadImage(await (await fetch(url)).blob())))
  const columns = Math.min(3, images.length)
  const canvas = makeCanvas(columns * (CELL.w + GAP) + GAP, Math.ceil(images.length / columns) * (CELL.h + GAP) + GAP)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = 'high'
  context.font = 'bold 22px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  images.forEach((image, i) => {
    const [left, top] = [GAP + (i % columns) * (CELL.w + GAP), GAP + Math.floor(i / columns) * (CELL.h + GAP)]
    const scale = Math.min(CELL.w / image.naturalWidth, CELL.h / image.naturalHeight)
    context.drawImage(image, left, top, image.naturalWidth * scale, image.naturalHeight * scale)
    context.fillStyle = '#1d4ed8'
    context.fillRect(left, top, 36, 32)
    context.fillStyle = '#fff'
    context.fillText(String(i + 1), left + 18, top + 17)
  })
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The photos could not be drawn.'))), 'image/jpeg', 0.85))
}

import type { Logo } from '../../remotion/customers'
import { loadImage, makeCanvas } from './logo'

/** One piece of a logo that touches nothing else, such as a letter. From 0 to 1 across and down the artwork, like a Part. */
export interface LogoShape {
  x: number
  y: number
  w: number
  h: number
}

/** Longest side of the picture that is measured. */
const MEASURED = 1600
/** The most shapes that still fit in one picture with their numbers. */
const MOST = 60

/** The artwork of a logo, `scale` times its size. */
async function draw({ src, w, h, art, inBlack }: Logo, scale: number) {
  const image = await loadImage(await (await fetch(src)).blob())
  const canvas = makeCanvas(art.w * scale, art.h * scale)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.imageSmoothingQuality = 'high'
  if (inBlack) context.filter = 'brightness(0)'
  context.drawImage(image, -art.x * scale, -art.y * scale, w * scale, h * scale)
  context.filter = 'none'
  return { canvas, context }
}

/** Finds the separate shapes of a logo, from left to right, and how much of its artwork is filled in, from 0 to 1. */
export async function shapesOf(logo: Logo): Promise<{ shapes: LogoShape[]; filled: number }> {
  const { canvas, context } = await draw(logo, MEASURED / Math.max(logo.art.w, logo.art.h))
  const { width, height } = canvas
  const { data } = context.getImageData(0, 0, width, height)
  // Light grey counts as white, because the edges of letters on a white background fade into it.
  const ink = new Uint8Array(width * height)
  let filled = 0
  for (let i = 0; i < ink.length; i++) {
    if (data[i * 4 + 3] < 128 || (data[i * 4] > 235 && data[i * 4 + 1] > 235 && data[i * 4 + 2] > 235)) continue
    ink[i] = 1
    filled++
  }

  const found: (LogoShape & { size: number })[] = []
  const stack: number[] = []
  for (let start = 0; start < ink.length; start++) {
    if (!ink[start]) continue
    let [left, top, right, bottom, size] = [width, height, 0, 0, 0]
    ink[start] = 0
    stack.push(start)
    while (stack.length) {
      const i = stack.pop()!
      const x = i % width
      const y = (i - x) / width
      size++
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      for (const [next, inside] of [[i - 1, x > 0], [i + 1, x < width - 1], [i - width, y > 0], [i + width, y < height - 1]] as const) {
        if (!inside || !ink[next]) continue
        ink[next] = 0
        stack.push(next)
      }
    }
    // Dust, and dots that are too small to be a letter.
    if (size >= 30) found.push({ x: left / width, y: top / height, w: (right - left + 1) / width, h: (bottom - top + 1) / height, size })
  }
  const shapes = found
    .sort((a, b) => b.size - a.size)
    .slice(0, MOST)
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map(({ x, y, w, h }) => ({ x, y, w, h }))
  return { shapes, filled: filled / (width * height) }
}

const COLOURS = ['#e11d48', '#2563eb', '#15803d', '#a21caf', '#b45309']

/** A picture of the logo with a number on each of its shapes, so an agent can say which letter it means. */
export async function pictureOfShapes(logo: Logo, shapes: LogoShape[]): Promise<Blob> {
  const { canvas: artwork } = await draw(logo, Math.min(1400 / logo.art.w, 700 / logo.art.h))
  const margin = 24
  const canvas = makeCanvas(artwork.width + 2 * margin, artwork.height + 2 * margin)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.translate(margin, margin)
  // Pale, so the numbers stand out.
  context.globalAlpha = 0.35
  context.drawImage(artwork, 0, 0)
  context.globalAlpha = 1
  context.font = 'bold 18px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  shapes.forEach((shape, i) => {
    const [x, y, w, h] = [shape.x * artwork.width, shape.y * artwork.height, shape.w * artwork.width, shape.h * artwork.height]
    context.strokeStyle = context.fillStyle = COLOURS[i % COLOURS.length]
    context.lineWidth = 2
    context.strokeRect(x, y, w, h)
    context.lineWidth = 5
    context.strokeStyle = '#fff'
    context.strokeText(String(i + 1), x + w / 2, y + h / 2)
    context.fillText(String(i + 1), x + w / 2, y + h / 2)
  })
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The logo could not be drawn.'))), 'image/png'))
}

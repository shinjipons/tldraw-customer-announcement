/** Longest side of the rasterised logo. Large enough to stay crisp at 1920px output. */
const MAX_RASTER = 2048

export async function isSvg(blob: Blob): Promise<boolean> {
  if (blob.type === 'image/svg+xml') return true
  if (blob.type === 'image/png') return false
  const head = await blob.slice(0, 512).text()
  return /<svg|<\?xml/i.test(head)
}

/** Ensure the SVG has explicit width/height so it rasterises at a useful size. */
export async function normalizeSvg(blob: Blob): Promise<Blob> {
  const text = await blob.text()
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const svg = doc.documentElement
  if (!svg || svg.nodeName.toLowerCase() !== 'svg') throw new Error('This SVG could not be read.')

  let w = parseFloat(svg.getAttribute('width') ?? '')
  let h = parseFloat(svg.getAttribute('height') ?? '')
  const viewBox = svg.getAttribute('viewBox')?.split(/[\s,]+/).map(Number)
  const hasPercent = /%/.test(svg.getAttribute('width') ?? '') || /%/.test(svg.getAttribute('height') ?? '')

  if (viewBox && viewBox.length === 4 && (!w || !h || hasPercent)) {
    w = viewBox[2]
    h = viewBox[3]
  }
  if (!w || !h) {
    w = 512
    h = 512
  }
  if (!viewBox) svg.setAttribute('viewBox', `0 0 ${w} ${h}`)

  const scale = MAX_RASTER / Math.max(w, h)
  svg.setAttribute('width', String(Math.round(w * scale)))
  svg.setAttribute('height', String(Math.round(h * scale)))
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
  return new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
}

export function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('This image could not be loaded.'))
    }
    img.src = url
  })
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

import { Img } from 'remotion'

/** Stand-ins for customer images. Tones are kept close in brightness so quick changes do not flash. */
const COLORS = [
  ['#3f8f6b', '#6fb593'],
  ['#c98a3a', '#e0b06a'],
  ['#5b83b5', '#8fadd1'],
  ['#c56a57', '#de9887'],
  ['#8a79b8', '#b0a3d3'],
  ['#7f8b55', '#a9b47f'],
  ['#4f96a3', '#84bac4'],
]

export const PLACEHOLDER_COUNT = 21

const MOTIFS: ((color: string) => string)[] = [
  (color) => `<circle cx="195" cy="55" r="24" fill="${color}"/><path d="M0 200V150L105 85L185 150L240 115L300 160V200Z" fill="${color}"/>`,
  (color) => `<circle cx="150" cy="82" r="38" fill="${color}"/><path d="M70 200C70 150 105 130 150 130S230 150 230 200Z" fill="${color}"/>`,
  (color) => [40, 80, 120, 160].map((y, i) => `<rect x="60" y="${y - 12}" width="${i === 3 ? 110 : 180}" height="20" rx="4" fill="${color}"/>`).join(''),
]

/** An image file rather than an inline drawing, so that exporting in the browser crops it to its frame like a photo. */
export function Placeholder({ index }: { index: number }) {
  const [a, b] = COLORS[index % COLORS.length]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 300 200"><rect width="300" height="200" fill="${a}"/>${MOTIFS[index % MOTIFS.length](b)}</svg>`
  return <Img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />
}

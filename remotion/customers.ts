import { staticFile } from 'remotion'

export interface Logo {
  /** Path inside remotion/public, or the address of an uploaded file. */
  src: string
  /** Size of the file, and the part of it that holds artwork, in the same units. */
  w: number
  h: number
  art: { x: number; y: number; w: number; h: number }
  /** The part that the clip centres and sizes the logo by, in the same units. Without it, that is all of the artwork. */
  part?: { x: number; y: number; w: number; h: number }
  /** Shows the whole logo in black. For white logos, which would vanish on the white canvas. */
  inBlack?: boolean
  /** Makes the logo larger or smaller than the space it normally fills, where 1 fills it exactly. */
  size?: number
  /** Moves the logo down where it is beside tldraw, or up when negative, as a share of the height of the tldraw logo. It does nothing where the two are stacked. */
  shiftY?: number
}

export interface Customer {
  name: string
  logo: Logo
  /** Paths inside remotion/public, or addresses of uploaded files. Neighbours in this list follow each other in a frame. An empty list shows placeholders, and so does an empty address. */
  images: string[]
}

/** The address to load a logo or an image from. */
export const fileUrl = (src: string) => (/^(blob|data|https?):/.test(src) ? src : staticFile(src))

const photos = (folder: string, names: string[]) => names.map((name) => `${folder}/${name}.jpg`)

/** Everything that changes from one announcement to the next. */
export const CUSTOMERS = {
  'the-onion': {
    name: 'The Onion',
    logo: { src: 'customers/the-onion/logo.png', w: 1223, h: 231, art: { x: 35, y: 15, w: 1128, h: 179 } },
    images: [],
  },
  /** Photographers and licences are listed in public/customers/walter-p-moore/CREDITS.md. */
  'walter-p-moore': {
    name: 'Walter P Moore',
    logo: { src: 'customers/walter-p-moore/logo.svg', w: 208, h: 71, art: { x: 0, y: 0, w: 208, h: 71 } },
    images: photos('customers/walter-p-moore', [
      'sofi-lake', 'q2-construction', 'kyle-field', 'sofi-inside', 'q2', 'state-farm',
      'sofi-canopy', 'q2-seats', 'kyle-field-inside', 'sofi-sunset', 'q2-match', 'kyle-field-corner',
    ]),
  },
} satisfies Record<string, Customer>

export type CustomerId = keyof typeof CUSTOMERS
export const CUSTOMER_IDS = Object.keys(CUSTOMERS) as [CustomerId, ...CustomerId[]]

import archivo from '@fontsource/archivo/files/archivo-latin-600-normal.woff2'
import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'
import { cancelRender, continueRender, delayRender } from 'remotion'

/** Loads a font that comes with the project, so the clip looks the same on every computer, with or without internet. */
async function load(family: string, url: string, weight: string) {
  if (typeof document === 'undefined') return
  const handle = delayRender(`Loading ${family}`)
  try {
    document.fonts.add(await new FontFace(family, `url(${url}) format('woff2')`, { weight }).load())
    continueRender(handle)
  } catch (error) {
    cancelRender(error)
  }
}

/** The headline typeface on tldraw.dev. */
export const HEADLINE = 'Archivo'
/** Names of cursors and frames. */
export const LABEL = 'Inter, "Segoe UI", system-ui, sans-serif'

export const fontsReady = Promise.all([load('Archivo', archivo, '600'), load('Inter', inter, '100 900')])

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

// Lets the clip find its files wherever the app is hosted, even in a subfolder.
Object.assign(window, { remotion_staticBase: new URL('.', document.baseURI).pathname.replace(/\/$/, '') })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Keeps a copy of the whole app in the browser, so it also opens without internet.
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.error)

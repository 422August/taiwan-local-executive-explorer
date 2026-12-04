import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Load design system runtime scripts after initial mount
const loadKitRuntime = () => {
  const sysPath = './assets/system.js'
  const layoutPath = './assets/layout/layout.js'
  void import(/* @vite-ignore */ sysPath).catch(() => {})
  void import(/* @vite-ignore */ layoutPath).catch(() => {})
}
requestAnimationFrame(loadKitRuntime)

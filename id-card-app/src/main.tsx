import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

// Prevent accidental mouse-wheel increments/decrements on focused <input type="number"> fields anywhere in the app
if (typeof document !== 'undefined') {
  document.addEventListener(
    'wheel',
    (e) => {
      const target = e.target as HTMLElement | null;
      const active = document.activeElement as HTMLElement | null;
      if (active instanceof HTMLInputElement && active.type === 'number') {
        active.blur();
      } else if (target instanceof HTMLInputElement && target.type === 'number') {
        target.blur();
      }
    },
    { capture: true, passive: true }
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Low-power phones (few cores, little memory, data saver): turn off ambient loops so scrolling stays smooth
try { const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }; if ((n.hardwareConcurrency || 8) <= 4 || (n.deviceMemory || 8) <= 3 || n.connection?.saveData || matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('lite') } catch { /* */ }
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'
import Crash from './components/Crash'

// Email links sent outside the site's own sign-in flow (dashboard invites, older links) put the session in the
// address after "#", which the page router would read as a page name. Keep it aside and open the home page.
if (/^#(access_token|error)=/.test(location.hash)) {
  sessionStorage.setItem('cs_hash_session', location.hash.slice(1))
  history.replaceState(null, '', location.pathname + location.search + '#/')
}
createRoot(document.getElementById('root')!).render(<StrictMode><Crash><App /></Crash></StrictMode>)

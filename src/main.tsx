import '@fontsource/khand/600.css'
import '@fontsource/mukta/400.css'
import '@fontsource/mukta/600.css'
import './style.css'
import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LangContext, type Lang } from './lib/ui.tsx'
import { Family } from './pages/Family.tsx'
import { Home } from './pages/Home.tsx'
import { Parent } from './pages/Parent.tsx'
import { Plan } from './pages/Plan.tsx'
const Demo = lazy(() => import('./pages/Demo.tsx').then(m => ({ default: m.Demo })))

// Routes live after the # so private links never reach a server log.
const parts = () => location.hash.replace(/^#\/?/, '').split('/')
function App() {
  const [route, setRoute] = useState(parts)
  const [lang, setLang] = useState<Lang>(() => { const kept = localStorage.getItem('hb:lang'); return kept === 'hi' || kept === 'en' ? kept : navigator.language.startsWith('hi') ? 'hi' : 'en' })
  useEffect(() => { const go = () => { setRoute(parts()); scrollTo(0, 0) }; window.addEventListener('hashchange', go); return () => window.removeEventListener('hashchange', go) }, [])
  useEffect(() => { document.documentElement.lang = lang; localStorage.setItem('hb:lang', lang) }, [lang])
  const [name, token] = route
  return <LangContext value={lang}>
    <header className="top"><a className="logo" href="#/">{lang === 'hi' ? 'हाँ बेटा' : 'Haan Beta'}</a>
      <button className="link" lang={lang === 'en' ? 'hi' : 'en'} onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}>{lang === 'en' ? 'हिन्दी' : 'English'}</button></header>
    <main key={route.join('/')}><Suspense fallback={<p role="status">…</p>}>{name === 'demo' ? <Demo /> : name === 'new' ? <Plan /> : name === 'e' && token ? <Plan token={token} /> : name === 'p' && token ? <Parent token={token} /> : name === 'f' && token ? <Family token={token} /> : <Home />}</Suspense></main>
  </LangContext>
}
createRoot(document.getElementById('root')!).render(<App />)

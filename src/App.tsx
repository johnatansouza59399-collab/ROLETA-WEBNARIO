import { useEffect, useState } from 'react'
import Display from './components/Display'
import ControlWindow from './components/ControlWindow'
import { ConfirmHost, Toaster } from './components/ui'
import { useThemeVars } from './hooks/useThemeVars'
import { useStore } from './store/store'
import { audio } from './lib/audioEngine'

function useHashRoute() {
  const [hash, setHash] = useState(() => location.hash)
  useEffect(() => {
    const on = () => setHash(location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return hash
}

export default function App() {
  useThemeVars()
  const audioSettings = useStore((s) => s.audio)
  useEffect(() => audio.applySettings(audioSettings), [audioSettings])
  const hash = useHashRoute()
  const isControl = hash.startsWith('#/controle')

  useEffect(() => {
    document.title = isControl ? 'Painel · Roleta de Prêmios' : 'Roleta de Prêmios'
  }, [isControl])

  return (
    <>
      {isControl ? <ControlWindow /> : <Display />}
      <Toaster />
      <ConfirmHost />
    </>
  )
}

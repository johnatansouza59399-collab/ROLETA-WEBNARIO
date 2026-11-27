import { useEffect } from 'react'
import { useStore } from '../store/store'

/** Aplica as cores do tema como variáveis CSS no :root. */
export function useThemeVars() {
  const theme = useStore((s) => s.theme)
  useEffect(() => {
    const r = document.documentElement.style
    r.setProperty('--c-primary', theme.primary)
    r.setProperty('--c-secondary', theme.secondary)
    r.setProperty('--c-accent', theme.accent)
    r.setProperty('--c-bg', theme.background)
    r.setProperty('--c-text', theme.text)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.background)
  }, [theme])
}

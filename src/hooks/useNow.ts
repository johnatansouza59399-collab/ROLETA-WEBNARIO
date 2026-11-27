import { useEffect, useState } from 'react'

/** Retorna Date.now() atualizado no intervalo dado enquanto `active` for verdadeiro. */
export function useNow(active: boolean, intervalMs = 200) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [active, intervalMs])
  return active ? now : Date.now()
}

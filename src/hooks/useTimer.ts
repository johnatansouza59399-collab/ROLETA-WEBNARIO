import { useNow } from './useNow'
import { useStore } from '../store/store'

export type TimerView = 'idle' | 'running' | 'paused' | 'warning' | 'finished'

export function computeRemaining(t: { status: string; endAt: number | null; remainingMs: number }, now: number) {
  if (t.status === 'running' && t.endAt !== null) return Math.max(0, t.endAt - now)
  return t.remainingMs
}

export function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return { mm: String(m).padStart(2, '0'), ss: String(s).padStart(2, '0') }
}

export function useTimer() {
  const timer = useStore((s) => s.timer)
  const now = useNow(timer.status === 'running', 100)
  const remaining = computeRemaining(timer, now)
  let view: TimerView = timer.status
  if (timer.status === 'running') view = remaining <= 0 ? 'finished' : remaining <= 60_000 ? 'warning' : 'running'
  else if (timer.status === 'paused' && remaining <= 60_000) view = 'paused'
  const progress = timer.durationSec > 0 ? remaining / (timer.durationSec * 1000) : 0
  return { timer, remaining, view, progress }
}

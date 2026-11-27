import { useSyncExternalStore } from 'react'
import { DEFAULT_STATE } from './defaults'
import type { AppState, SpinPlan } from './types'
import { mergeNames, cleanName, normalizeName, type Participant } from '../lib/participants'
import { secureRandomFloat, secureRandomInt, secureShuffle, uid } from '../lib/random'
import { targetRotation } from '../lib/wheelMath'

export const STORAGE_KEY = 'roleta-premios:v1'

type Listener = () => void
const listeners = new Set<Listener>()

function deepMerge<T>(base: T, saved: unknown): T {
  if (typeof base !== 'object' || base === null || Array.isArray(base)) {
    return (saved === undefined ? base : saved) as T
  }
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) }
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    for (const [k, v] of Object.entries(saved as Record<string, unknown>)) {
      const b = (base as Record<string, unknown>)[k]
      out[k] = b && typeof b === 'object' && !Array.isArray(b) ? deepMerge(b, v) : v
    }
  }
  return out as T
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return structuredClone(DEFAULT_STATE)
    return deepMerge(structuredClone(DEFAULT_STATE), JSON.parse(raw))
  } catch {
    return structuredClone(DEFAULT_STATE)
  }
}

let state: AppState = load()
let saveError: string | null = null

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    saveError = null
  } catch (e) {
    saveError = e instanceof Error ? e.message : 'Falha ao salvar'
    console.warn('Não foi possível salvar os dados:', e)
  }
}

function emit() {
  listeners.forEach((l) => l())
}

export function getState() {
  return state
}

export function getSaveError() {
  return saveError
}

export function setState(updater: (s: AppState) => AppState) {
  const next = updater(state)
  if (next === state) return
  state = next
  persist()
  emit()
}

// Sincronização entre janelas (ex.: painel de controle em outra janela/monitor)
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return
    state = e.newValue ? deepMerge(structuredClone(DEFAULT_STATE), JSON.parse(e.newValue)) : structuredClone(DEFAULT_STATE)
    emit()
  })
}

function subscribe(l: Listener) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state))
}

/* ---------------------------------------------------------------- helpers */

export function spinEndsAt(spin: SpinPlan | null) {
  return spin ? spin.startedAt + spin.durationMs : 0
}

export type SpinPhase = 'idle' | 'spinning' | 'revealed'

export function getSpinPhase(s: AppState, now: number): SpinPhase {
  if (!s.spin || s.winnerDismissed) return 'idle'
  return now < spinEndsAt(s.spin) ? 'spinning' : 'revealed'
}

/* ---------------------------------------------------------------- actions */

export const actions = {
  /* Participantes */
  addNames(names: string[]) {
    let result = { added: 0, skipped: 0 }
    setState((s) => {
      const r = mergeNames(s.participants, names, s.allowDuplicates, uid)
      result = { added: r.added, skipped: r.skipped }
      return r.added ? { ...s, participants: r.list } : s
    })
    return result
  },
  renameParticipant(id: string, name: string): { ok: boolean; reason?: string } {
    const clean = cleanName(name)
    if (!clean) return { ok: false, reason: 'O nome não pode ficar vazio.' }
    const s = getState()
    if (!s.allowDuplicates && s.participants.some((p) => p.id !== id && normalizeName(p.name) === normalizeName(clean))) {
      return { ok: false, reason: 'Já existe um participante com esse nome.' }
    }
    setState((st) => ({ ...st, participants: st.participants.map((p) => (p.id === id ? { ...p, name: clean } : p)) }))
    return { ok: true }
  },
  removeParticipant(id: string) {
    setState((s) => ({ ...s, participants: s.participants.filter((p) => p.id !== id) }))
  },
  clearParticipants() {
    setState((s) => ({ ...s, participants: [], removed: [] }))
  },
  shuffleParticipants() {
    setState((s) => ({ ...s, participants: secureShuffle(s.participants) }))
  },
  restoreRemoved() {
    setState((s) => {
      const ids = new Set(s.participants.map((p) => p.id))
      const back: Participant[] = s.removed.filter((p) => !ids.has(p.id))
      return { ...s, participants: [...s.participants, ...back], removed: [] }
    })
  },
  setAllowDuplicates(v: boolean) {
    setState((s) => ({ ...s, allowDuplicates: v }))
  },
  removeDuplicates() {
    let removedCount = 0
    setState((s) => {
      const seen = new Set<string>()
      const list = s.participants.filter((p) => {
        const k = normalizeName(p.name)
        if (seen.has(k)) return false
        seen.add(k)
        return true
      })
      removedCount = s.participants.length - list.length
      return removedCount ? { ...s, participants: list } : s
    })
    return removedCount
  },

  /* Sorteio */
  setRemoveWinner(v: boolean) {
    setState((s) => ({ ...s, removeWinner: v }))
  },
  setSpinDuration(sec: number) {
    setState((s) => ({ ...s, spinDurationSec: Math.min(30, Math.max(4, Math.round(sec))) }))
  },

  /** Fecha a tela de vencedor, aplicando a remoção do ganhador se configurado. */
  dismissWinner() {
    setState((s) => {
      if (!s.spin || s.winnerDismissed) return s
      let { participants, removed } = s
      if (s.removeWinner) {
        const w = participants.find((p) => p.id === s.spin!.winnerId)
        if (w) {
          participants = participants.filter((p) => p.id !== w.id)
          removed = [...removed, w]
        }
      }
      return { ...s, participants, removed, winnerDismissed: true, rotation: s.spin.toRotation }
    })
  },

  /**
   * Sorteia o vencedor (CSPRNG) ANTES da animação e calcula a rotação final
   * exata para que o ponteiro pare sobre ele.
   */
  spin(): { ok: boolean; reason?: string } {
    const now = Date.now()
    const cur = getState()
    if (getSpinPhase(cur, now) === 'spinning') return { ok: false, reason: 'A roleta já está girando.' }
    if (getSpinPhase(cur, now) === 'revealed') actions.dismissWinner()

    const s = getState()
    if (s.participants.length < 2) return { ok: false, reason: 'Cadastre pelo menos 2 participantes.' }

    const n = s.participants.length
    const winnerIndex = secureRandomInt(n)
    const winner = s.participants[winnerIndex]
    // Posição dentro da fatia: evita as bordas para não haver dúvida visual
    const offset = 0.18 + secureRandomFloat() * 0.64
    const durationMs = s.spinDurationSec * 1000
    const extraTurns = Math.max(4, Math.round(s.spinDurationSec * 0.9)) + secureRandomInt(3)
    const fromRotation = s.rotation
    const toRotation = targetRotation(fromRotation, winnerIndex, n, offset, extraTurns)

    const plan: SpinPlan = {
      id: uid(),
      startedAt: now + 60,
      durationMs,
      fromRotation,
      toRotation,
      names: s.participants.map((p) => p.name),
      ids: s.participants.map((p) => p.id),
      winnerIndex,
      winnerId: winner.id,
      winnerName: winner.name,
    }
    setState((st) => ({
      ...st,
      spin: plan,
      winnerDismissed: false,
      history: [
        {
          id: uid(),
          spinId: plan.id,
          name: winner.name,
          participantId: winner.id,
          at: plan.startedAt + plan.durationMs,
          totalParticipants: n,
        },
        ...st.history,
      ],
    }))
    return { ok: true }
  },

  clearHistory() {
    setState((s) => ({ ...s, history: [] }))
  },

  /* Cronômetro */
  timerStart() {
    setState((s) => {
      const t = s.timer
      const now = Date.now()
      if (t.status === 'running' && t.endAt !== null && t.endAt > now) return s
      const remaining = t.status === 'paused' && t.remainingMs > 0 ? t.remainingMs : t.durationSec * 1000
      return { ...s, timer: { ...t, status: 'running', endAt: now + remaining, remainingMs: remaining } }
    })
  },
  timerPause() {
    setState((s) => {
      const t = s.timer
      if (t.status !== 'running' || t.endAt === null) return s
      const remaining = Math.max(0, t.endAt - Date.now())
      return { ...s, timer: { ...t, status: 'paused', endAt: null, remainingMs: remaining } }
    })
  },
  timerReset() {
    setState((s) => ({ ...s, timer: { ...s.timer, status: 'idle', endAt: null, remainingMs: s.timer.durationSec * 1000 } }))
  },
  timerSetDuration(sec: number) {
    const d = Math.min(99 * 60 + 59, Math.max(5, Math.round(sec)))
    setState((s) => ({ ...s, timer: { durationSec: d, status: 'idle', endAt: null, remainingMs: d * 1000 } }))
  },

  /* Configurações */
  update<K extends 'texts' | 'theme' | 'audio'>(key: K, patch: Partial<AppState[K]>) {
    setState((s) => ({ ...s, [key]: { ...s[key], ...patch } }))
  },

  /** Reinicia a campanha: limpa histórico, devolve ganhadores removidos e zera o cronômetro. */
  resetCampaign() {
    setState((s) => {
      const ids = new Set(s.participants.map((p) => p.id))
      return {
        ...s,
        participants: [...s.participants, ...s.removed.filter((p) => !ids.has(p.id))],
        removed: [],
        history: [],
        spin: null,
        winnerDismissed: true,
        timer: { ...s.timer, status: 'idle', endAt: null, remainingMs: s.timer.durationSec * 1000 },
      }
    })
  },

  /** Apaga tudo e volta às configurações de fábrica. */
  factoryReset() {
    setState(() => structuredClone(DEFAULT_STATE))
  },
}

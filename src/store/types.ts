import type { Participant } from '../lib/participants'

export interface ThemeSettings {
  presetId: string
  primary: string
  secondary: string
  accent: string
  background: string
  text: string
  logoDataUrl: string | null
  showLogo: boolean
}

export interface TextSettings {
  campaign: string
  title: string
  subtitle: string
  message: string
  cta: string
  winnerTitle: string
  winnerMessage: string
  idleWinnerLabel: string
}

export interface CustomAudioRef {
  id: string
  name: string
}

export interface AudioSettings {
  enabled: boolean
  master: number
  spin: number
  win: number
  alerts: number
  customSpin: CustomAudioRef | null
  customWin: CustomAudioRef | null
  /** Mantém os cliques sintetizados por cima do áudio personalizado de giro */
  ticksWithCustom: boolean
}

export type TimerStatus = 'idle' | 'running' | 'paused'

export interface TimerState {
  durationSec: number
  status: TimerStatus
  /** Timestamp (ms) em que o cronômetro chega a zero, quando rodando */
  endAt: number | null
  /** Tempo restante (ms) quando parado/pausado */
  remainingMs: number
}

export interface SpinPlan {
  id: string
  startedAt: number
  durationMs: number
  fromRotation: number
  toRotation: number
  /** Retrato da lista no momento do sorteio (a roleta gira com esses nomes) */
  names: string[]
  ids: string[]
  winnerIndex: number
  winnerId: string
  winnerName: string
}

export interface HistoryEntry {
  id: string
  spinId: string
  name: string
  participantId: string
  /** Momento em que o resultado é revelado (fim da animação) */
  at: number
  totalParticipants: number
}

export interface AppState {
  version: 1
  participants: Participant[]
  /** Ganhadores removidos da lista durante a campanha (para restaurar) */
  removed: Participant[]
  allowDuplicates: boolean
  removeWinner: boolean
  spinDurationSec: number
  history: HistoryEntry[]
  theme: ThemeSettings
  texts: TextSettings
  audio: AudioSettings
  timer: TimerState
  spin: SpinPlan | null
  rotation: number
  winnerDismissed: boolean
}

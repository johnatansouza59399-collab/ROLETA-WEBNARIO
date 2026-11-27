import type { AppState, ThemeSettings } from './types'

export interface ThemePreset extends Omit<ThemeSettings, 'logoDataUrl' | 'showLogo' | 'presetId'> {
  id: string
  label: string
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'azul-tech', label: 'Azul Tecnológico', primary: '#2563eb', secondary: '#7c3aed', accent: '#22d3ee', background: '#050816', text: '#f8fafc' },
  { id: 'roxo-neon', label: 'Roxo Neon', primary: '#7c3aed', secondary: '#db2777', accent: '#f472b6', background: '#0a0514', text: '#faf5ff' },
  { id: 'verde-esmeralda', label: 'Verde Esmeralda', primary: '#059669', secondary: '#0e7490', accent: '#34d399', background: '#03110d', text: '#ecfdf5' },
  { id: 'vermelho-impacto', label: 'Vermelho Impacto', primary: '#dc2626', secondary: '#1e293b', accent: '#fb7185', background: '#0c0405', text: '#fff1f2' },
  { id: 'laranja-energia', label: 'Laranja Energia', primary: '#ea580c', secondary: '#4338ca', accent: '#fb923c', background: '#0b0610', text: '#fff7ed' },
  { id: 'ciano-futuro', label: 'Ciano Futuro', primary: '#0891b2', secondary: '#1d4ed8', accent: '#67e8f9', background: '#020c14', text: '#ecfeff' },
]

export const DEFAULT_STATE: AppState = {
  version: 1,
  participants: [],
  removed: [],
  allowDuplicates: false,
  removeWinner: true,
  spinDurationSec: 10,
  history: [],
  theme: {
    presetId: THEME_PRESETS[0].id,
    ...pick(THEME_PRESETS[0]),
    logoDataUrl: null,
    showLogo: true,
  },
  texts: {
    campaign: 'BÔNUS RELÂMPAGO',
    title: 'ROLETA DE PRÊMIOS',
    subtitle: 'Sorteio ao vivo para nossos alunos e clientes',
    message: 'QUEM PARTICIPAR NOS PRÓXIMOS 5 MINUTOS TERÁ A CHANCE DE GIRAR A ROLETA!',
    cta: 'INICIAR SORTEIO',
    winnerTitle: 'PARABÉNS!',
    winnerMessage: 'VOCÊ FOI O GRANDE GANHADOR!',
    idleWinnerLabel: 'Último ganhador',
  },
  audio: {
    enabled: true,
    master: 0.8,
    spin: 0.8,
    win: 0.9,
    alerts: 0.7,
    customSpin: null,
    customWin: null,
    ticksWithCustom: true,
  },
  timer: { durationSec: 300, status: 'idle', endAt: null, remainingMs: 300_000 },
  spin: null,
  rotation: 0,
  winnerDismissed: true,
}

function pick(p: ThemePreset) {
  return { primary: p.primary, secondary: p.secondary, accent: p.accent, background: p.background, text: p.text }
}

export function presetToTheme(p: ThemePreset) {
  return { presetId: p.id, ...pick(p) }
}

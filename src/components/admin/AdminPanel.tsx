import { useEffect, useState } from 'react'
import ParticipantsTab from './ParticipantsTab'
import DrawTab from './DrawTab'
import TimerTab from './TimerTab'
import TextsTab from './TextsTab'
import VisualTab from './VisualTab'
import SoundTab from './SoundTab'
import HistoryTab from './HistoryTab'
import SystemTab from './SystemTab'
import { useStore } from '../../store/store'

const TABS = [
  { id: 'participants', label: 'Participantes', icon: '👥' },
  { id: 'draw', label: 'Sorteio', icon: '🎡' },
  { id: 'timer', label: 'Cronômetro', icon: '⏱' },
  { id: 'texts', label: 'Textos', icon: '✏️' },
  { id: 'visual', label: 'Visual', icon: '🎨' },
  { id: 'sound', label: 'Sons', icon: '🔊' },
  { id: 'history', label: 'Histórico', icon: '📜' },
  { id: 'system', label: 'Sistema', icon: '⚙️' },
] as const
type TabId = (typeof TABS)[number]['id']

const TAB_KEY = 'roleta-premios:tab'

export default function AdminPanel({ onSpin, onClose, onOpenControlWindow }: { onSpin: () => void; onClose?: () => void; onOpenControlWindow?: () => void }) {
  const [tab, setTab] = useState<TabId>(() => {
    try {
      return (sessionStorage.getItem(TAB_KEY) as TabId) || 'participants'
    } catch {
      return 'participants'
    }
  })
  useEffect(() => {
    try {
      sessionStorage.setItem(TAB_KEY, tab)
    } catch {
      /* sem armazenamento */
    }
  }, [tab])
  const locked = useStore((s) => !!s.spin && !s.winnerDismissed)

  return (
    <div className="flex h-full flex-col" data-testid="admin-panel">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[0.25em] text-accent">Painel de controle</div>
          <div className="text-lg font-black leading-tight">Roleta de Prêmios</div>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Fechar painel" data-testid="close-admin" className="rounded-lg px-3 py-1.5 text-xl text-white/70 hover:bg-white/10 hover:text-white">
            ✕
          </button>
        )}
      </div>
      <nav className="scroll-thin flex gap-1 overflow-x-auto border-b border-white/10 px-2 py-2" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            data-testid={`tab-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`flex shrink-0 flex-col items-center rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${tab === t.id ? 'bg-primary text-white' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}
          >
            <span className="text-base leading-none">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
      <div className="scroll-thin flex-1 overflow-y-auto p-4">
        {tab === 'participants' && <ParticipantsTab locked={locked} />}
        {tab === 'draw' && <DrawTab onSpin={onSpin} />}
        {tab === 'timer' && <TimerTab />}
        {tab === 'texts' && <TextsTab />}
        {tab === 'visual' && <VisualTab />}
        {tab === 'sound' && <SoundTab />}
        {tab === 'history' && <HistoryTab />}
        {tab === 'system' && <SystemTab onOpenControlWindow={onOpenControlWindow} />}
      </div>
    </div>
  )
}

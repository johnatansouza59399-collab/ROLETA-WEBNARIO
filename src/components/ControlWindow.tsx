import AdminPanel from './admin/AdminPanel'
import { actions, getSpinPhase, useStore } from '../store/store'
import { formatClock, useTimer } from '../hooks/useTimer'
import { useNow } from '../hooks/useNow'
import { toast } from './ui'

/** Janela de controle separada (#/controle): só o painel, sincronizado com a apresentação. */
export default function ControlWindow() {
  const state = useStore((s) => s)
  const now = useNow(!!state.spin && !state.winnerDismissed, 250)
  const phase = getSpinPhase(state, now)
  const { remaining, view } = useTimer()
  const { mm, ss } = formatClock(remaining)

  const spin = () => {
    const r = actions.spin()
    if (!r.ok && r.reason) toast(r.reason, 'warn')
  }

  return (
    <div className="flex h-full flex-col bg-slate-950" data-testid="control-window">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-primary/30 to-secondary/30 px-4 py-2 text-sm">
        <span className="font-bold">
          {phase === 'spinning' ? '🎡 Girando…' : phase === 'revealed' ? '🏆 Resultado na tela' : `👥 ${state.participants.length} participantes`}
        </span>
        <span className={`digital font-black ${view === 'finished' ? 'text-red-400' : view === 'warning' ? 'text-amber-400' : 'text-accent'}`}>
          ⏱ {mm}:{ss}
        </span>
      </div>
      <div className="min-h-0 flex-1">
        <AdminPanel onSpin={spin} />
      </div>
    </div>
  )
}

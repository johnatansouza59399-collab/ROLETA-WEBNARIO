import { useEffect, useRef } from 'react'
import { formatClock, useTimer } from '../hooks/useTimer'
import { actions } from '../store/store'
import { audio } from '../lib/audioEngine'

interface Props {
  compact?: boolean
  showControls?: boolean
  /** Toca os alertas sonoros (apenas na janela de apresentação) */
  playAlerts?: boolean
}

const COLORS = {
  idle: 'var(--c-accent)',
  running: 'var(--c-accent)',
  paused: '#94a3b8',
  warning: '#f59e0b',
  finished: '#ef4444',
}

export default function Timer({ compact, showControls = true, playAlerts }: Props) {
  const { timer, remaining, view, progress } = useTimer()
  const { mm, ss } = formatClock(remaining)
  const fired = useRef<string>('')

  // alertas: 1 minuto e zero (dispara uma única vez por contagem)
  useEffect(() => {
    if (!playAlerts || timer.status !== 'running' || timer.endAt === null) return
    const key = String(timer.endAt)
    const startedAbove = timer.remainingMs > 60_000
    if (remaining <= 0 && !fired.current.includes(key + ':zero')) {
      fired.current += key + ':zero|'
      if (Date.now() - timer.endAt < 3000) audio.alertZero()
    } else if (remaining > 0 && remaining <= 60_000 && startedAbove && !fired.current.includes(key + ':min')) {
      fired.current += key + ':min|'
      if (remaining > 58_000) audio.alertMinute()
    }
  }, [remaining, timer, playAlerts])

  const color = COLORS[view]
  const isWarn = view === 'warning'
  const isZero = view === 'finished'

  return (
    <div className="flex w-full flex-col items-center gap-2" data-testid="timer" data-view={view}>
      <div
        className={`timer-box relative w-full overflow-hidden rounded-2xl px-4 ${compact ? 'py-2' : 'py-3'} ${isWarn ? 'timer-warning' : ''}`}
        style={{ ['--timer-color' as string]: color }}
      >
        {/* reflexo */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/10 to-transparent" />
        <div className={`digital relative flex items-center justify-center font-extrabold leading-none ${isZero ? 'timer-zero' : ''}`}>
          <div className="relative" style={{ fontSize: compact ? 'clamp(2.2rem, 5vw, 3.6rem)' : 'clamp(3rem, 7.2vmin, 6.5rem)' }}>
            {/* dígitos "apagados" ao fundo (efeito display) */}
            <span className="absolute inset-0 select-none text-white/[0.05]" aria-hidden>
              88:88
            </span>
            <span className="timer-digits relative" data-testid="timer-digits">
              {mm}
              <span className={timer.status === 'running' && !isZero ? 'blink-colon' : ''}>:</span>
              {ss}
            </span>
          </div>
        </div>
        {/* barra de progresso */}
        <div className="relative mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-[width] duration-200 ease-linear"
            style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%`, background: color, boxShadow: `0 0 12px ${color}` }}
          />
        </div>
      </div>
      {isZero && (
        <div className="digital animate-pulse text-center text-sm font-black tracking-widest text-red-400 md:text-base">TEMPO ESGOTADO!</div>
      )}
      {isWarn && <div className="text-center text-xs font-black uppercase tracking-widest text-amber-400 md:text-sm">Último minuto!</div>}

      {showControls && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {timer.status === 'running' && !isZero ? (
            <TButton onClick={actions.timerPause} testId="timer-pause">⏸ Pausar</TButton>
          ) : timer.status === 'paused' ? (
            <TButton onClick={actions.timerStart} testId="timer-resume">▶ Continuar</TButton>
          ) : (
            <TButton onClick={actions.timerStart} testId="timer-start">▶ Iniciar</TButton>
          )}
          <TButton onClick={actions.timerReset} testId="timer-reset">↺ Reiniciar</TButton>
        </div>
      )}
    </div>
  )
}

function TButton({ children, onClick, testId }: { children: React.ReactNode; onClick: () => void; testId?: string }) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={() => {
        audio.unlock()
        onClick()
      }}
      className="glass rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white/90 transition hover:bg-white/15 md:text-sm"
    >
      {children}
    </button>
  )
}

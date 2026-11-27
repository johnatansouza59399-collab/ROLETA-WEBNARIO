import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Wheel from './Wheel'
import Timer from './Timer'
import WinnerOverlay, { REVEAL_DELAY } from './WinnerOverlay'
import AdminPanel from './admin/AdminPanel'
import { actions, getSpinPhase, getState, useStore } from '../store/store'
import { useNow } from '../hooks/useNow'
import { audio } from '../lib/audioEngine'
import { toast } from './ui'
import { openControlWindow } from '../lib/controlWindow'

const isTyping = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
}

function requestFs() {
  const el = document.documentElement
  if (!document.fullscreenElement && el.requestFullscreen) return el.requestFullscreen().catch(() => {})
  return Promise.resolve()
}
function exitFs() {
  if (document.fullscreenElement && document.exitFullscreen) return document.exitFullscreen().catch(() => {})
  return Promise.resolve()
}

export default function Display() {
  const texts = useStore((s) => s.texts)
  const theme = useStore((s) => s.theme)
  const count = useStore((s) => s.participants.length)
  const audioEnabled = useStore((s) => s.audio.enabled)
  const spin = useStore((s) => s.spin)
  const dismissed = useStore((s) => s.winnerDismissed)
  const history = useStore((s) => s.history)

  const [adminOpen, setAdminOpen] = useState(false)
  const [presentation, setPresentation] = useState(false)
  const [isFs, setIsFs] = useState(false)
  const [escHint, setEscHint] = useState(false)
  const [soundReady, setSoundReady] = useState(audio.ready)
  const presentationRef = useRef(false)
  useEffect(() => {
    presentationRef.current = presentation
  }, [presentation])

  const active = !!spin && !dismissed
  const now = useNow(active, 250)
  const phase = getSpinPhase(getState(), now)
  const spinning = phase === 'spinning'
  const lastWinner = history.find((h) => h.at + REVEAL_DELAY <= now)

  const doSpin = useCallback(() => {
    audio.unlock()
    setSoundReady(true)
    const r = actions.spin()
    if (!r.ok && r.reason) toast(r.reason, 'warn')
  }, [])

  const enterPresentation = useCallback(() => {
    setAdminOpen(false)
    presentationRef.current = true
    setPresentation(true)
    setEscHint(true)
    setTimeout(() => setEscHint(false), 3500)
    void requestFs()
  }, [])
  const exitPresentation = useCallback(() => {
    presentationRef.current = false
    setPresentation(false)
    void exitFs()
  }, [])

  const toggleFs = useCallback(() => {
    if (document.fullscreenElement) void exitFs()
    else void requestFs()
  }, [])

  // tela cheia nativa: ao sair (ESC do navegador), sai também do modo apresentação
  useEffect(() => {
    const onFs = () => {
      const fs = !!document.fullscreenElement
      setIsFs(fs)
      if (!fs && presentationRef.current) setPresentation(false)
    }
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

  // atalhos
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return
      if (document.querySelector('[data-testid="confirm-dialog"]')) return
      const s = getState()
      const ph = getSpinPhase(s, Date.now())
      switch (e.key) {
        case ' ':
          e.preventDefault()
          doSpin()
          break
        case 'Enter':
          if (ph === 'revealed') {
            e.preventDefault()
            actions.dismissWinner()
          }
          break
        case 'Escape':
          if (presentationRef.current) exitPresentation()
          else if (adminOpen) setAdminOpen(false)
          break
        case 't':
        case 'T':
          audio.unlock()
          if (s.timer.status === 'running' && s.timer.endAt && s.timer.endAt > Date.now()) actions.timerPause()
          else actions.timerStart()
          break
        case 'r':
        case 'R':
          actions.timerReset()
          break
        case 'p':
        case 'P':
          if (presentationRef.current) exitPresentation()
          else enterPresentation()
          break
        case 'f':
        case 'F':
          toggleFs()
          break
        case 'a':
        case 'A':
          if (!presentationRef.current) setAdminOpen((v) => !v)
          break
        case 'm':
        case 'M':
          actions.update('audio', { enabled: !s.audio.enabled })
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [doSpin, enterPresentation, exitPresentation, toggleFs, adminOpen])

  // libera o áudio no primeiro gesto
  useEffect(() => {
    const unlock = () => {
      audio.unlock()
      setTimeout(() => setSoundReady(audio.ready), 50)
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  const showLogo = theme.showLogo && theme.logoDataUrl

  return (
    <div className="stage-bg fixed inset-0 overflow-hidden" data-testid="display" data-presentation={presentation}>
      {/* camadas de fundo */}
      <div className="stage-grid pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="beam" style={{ left: '8%' }} />
        <div className="beam" style={{ left: '62%', animationDelay: '-4s', animationDuration: '11s' }} />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />

      <div className={`relative flex h-full flex-col transition-[padding] duration-500 ${adminOpen ? 'lg:pr-[440px]' : ''}`}>
        {/* barra superior */}
        <header className={`flex shrink-0 items-center justify-between gap-3 px-4 ${presentation ? 'pt-3' : 'pt-3'} md:px-8`}>
          <div className="flex min-w-0 items-center gap-3">
            {showLogo && <img src={theme.logoDataUrl!} alt="Logotipo" className="h-10 max-w-40 object-contain md:h-14" />}
            <div
              className="glass hidden items-center gap-2 rounded-full px-4 py-1.5 text-sm font-black md:flex"
              data-testid="participants-indicator"
            >
              <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
              <span className="digital text-accent">{count}</span>
              <span className="uppercase tracking-wider text-white/80">participante{count === 1 ? '' : 's'} na roleta</span>
            </div>
          </div>

          {!presentation && (
            <div className="flex shrink-0 items-center gap-1.5" data-testid="toolbar">
              <ToolBtn onClick={() => actions.update('audio', { enabled: !audioEnabled })} title={audioEnabled ? 'Desligar sons (M)' : 'Ligar sons (M)'} testId="btn-sound">
                {audioEnabled ? '🔊' : '🔇'}
              </ToolBtn>
              <ToolBtn onClick={toggleFs} title="Tela cheia (F)" testId="btn-fullscreen">
                {isFs ? '🗗' : '⛶'}
              </ToolBtn>
              <ToolBtn onClick={() => setAdminOpen((v) => !v)} title="Painel de controle (A)" testId="btn-admin" wide>
                ⚙ <span className="hidden sm:inline">Painel</span>
              </ToolBtn>
              <button
                type="button"
                data-testid="btn-presentation"
                onClick={enterPresentation}
                className="btn-cta rounded-xl px-3 py-2 text-xs font-black uppercase tracking-wider text-white md:px-4 md:text-sm"
              >
                ▶ <span className="hidden sm:inline">Modo apresentação</span>
              </button>
            </div>
          )}
        </header>

        {/* conteúdo */}
        <main className="scroll-thin min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">
          <div
            className={`mx-auto grid h-full max-w-[1920px] grid-cols-1 items-center gap-4 px-4 pb-6 pt-2 md:px-8 lg:gap-6 ${
              presentation ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,0.85fr)] lg:pb-4' : 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,0.8fr)] lg:pb-6'
            }`}
          >
            {/* coluna esquerda: cabeçalho */}
            <section className="flex flex-col items-center text-center lg:items-start lg:text-left">
              <div className="flex w-full items-center justify-center gap-3 lg:justify-start">
                <span className="hidden h-px flex-1 bg-gradient-to-r from-transparent to-accent/70 sm:block lg:hidden" />
                <span
                  className="neon-border glass inline-flex items-center gap-2 rounded-xl px-4 py-1.5 font-black uppercase tracking-[0.18em] text-white"
                  style={{ fontSize: 'clamp(0.8rem, 1.5vw, 1.35rem)' }}
                  data-testid="campaign"
                >
                  <span className="text-accent">⚡</span> {texts.campaign}
                </span>
                <span className="hidden h-px flex-1 bg-gradient-to-l from-transparent to-accent/70 sm:block" />
              </div>
              <h1
                className="title-gradient font-display mt-3 uppercase leading-[0.95] tracking-wide"
                style={{ fontSize: 'clamp(2.6rem, min(6.4vw, 12vh), 9.5rem)' }}
                data-testid="title"
              >
                {texts.title}
              </h1>
              {texts.subtitle && (
                <p className="mt-2 font-semibold text-white/80" style={{ fontSize: 'clamp(0.95rem, 1.5vw, 1.6rem)' }} data-testid="subtitle">
                  {texts.subtitle}
                </p>
              )}
              <div className="glass mt-3 flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-black md:hidden">
                <span className="digital text-accent">{count}</span>
                <span className="uppercase tracking-wider text-white/80">participantes</span>
              </div>
              <div className="mt-5 hidden w-full lg:block">
                <Message text={texts.message} />
              </div>
            </section>

            {/* centro: roleta */}
            <section
              className={`relative mx-auto aspect-square w-full max-w-[92vw] lg:h-full lg:w-auto lg:max-w-full ${presentation ? 'lg:max-h-[calc(100vh-80px)]' : 'lg:max-h-[calc(100vh-110px)]'}`}
            >
              <Wheel presentation={presentation} onSpinRequest={doSpin} />
            </section>

            {/* coluna direita: cronômetro, CTA e vencedor */}
            <section className="flex flex-col items-center gap-4 lg:gap-6">
              <div className="w-full lg:hidden">
                <Message text={texts.message} />
              </div>
              <div className="w-full max-w-md">
                <Timer showControls={!presentation} playAlerts />
              </div>
              <button
                type="button"
                data-testid="cta-spin"
                onClick={doSpin}
                disabled={spinning || count < 2}
                className="btn-cta shine font-display w-full max-w-md rounded-2xl px-6 py-4 uppercase tracking-wider text-white"
                style={{ fontSize: 'clamp(1.4rem, 2.4vw, 2.6rem)' }}
              >
                {spinning ? 'GIRANDO…' : `🎡 ${texts.cta}`}
              </button>
              <AnimatePresence mode="wait">
                {lastWinner && (
                  <motion.div
                    key={lastWinner.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="glass w-full max-w-md rounded-2xl px-5 py-3 text-center"
                    data-testid="last-winner"
                  >
                    <div className="text-xs font-black uppercase tracking-[0.2em] text-accent">🏆 {texts.idleWinnerLabel}</div>
                    <div className="mt-1 truncate text-2xl font-black md:text-3xl">{lastWinner.name}</div>
                    <div className="text-xs text-white/50">
                      {new Date(lastWinner.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </div>
        </main>
      </div>

      {/* painel administrativo lateral */}
      <AnimatePresence>
        {adminOpen && !presentation && (
          <>
            <motion.div
              className="fixed inset-0 z-30 bg-black/50 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAdminOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 right-0 z-40 w-full max-w-[440px] border-l border-white/10 bg-slate-950/95 shadow-2xl backdrop-blur-xl"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            >
              <AdminPanel onSpin={doSpin} onClose={() => setAdminOpen(false)} onOpenControlWindow={openControlWindow} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <WinnerOverlay onSpinAgain={doSpin} presentation={presentation} />

      {/* aviso para liberar o áudio (política de autoplay dos navegadores) */}
      {audioEnabled && !soundReady && (
        <button
          type="button"
          onClick={() => {
            audio.unlock()
            setTimeout(() => setSoundReady(audio.ready), 50)
          }}
          className="fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-500 md:bottom-auto md:top-3 px-4 py-1.5 text-xs font-black text-black shadow-lg"
          data-testid="unlock-audio"
        >
          🔊 Clique aqui para ativar o som
        </button>
      )}

      <AnimatePresence>
        {escHint && presentation && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="fixed left-1/2 top-4 z-[60] -translate-x-1/2 rounded-full bg-black/70 px-4 py-2 text-sm font-semibold text-white/90 backdrop-blur"
          >
            Modo apresentação · pressione <kbd className="rounded bg-white/20 px-1.5">ESC</kbd> para sair
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Message({ text }: { text: string }) {
  if (!text) return null
  return (
    <div className="glass relative overflow-hidden rounded-2xl px-5 py-3" data-testid="message">
      <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-accent to-primary" />
      <p className="font-black uppercase leading-tight text-white" style={{ fontSize: 'clamp(1rem, 1.75vw, 2rem)' }}>
        {text}
      </p>
    </div>
  )
}

function ToolBtn({ children, onClick, title, testId, wide }: { children: React.ReactNode; onClick: () => void; title: string; testId?: string; wide?: boolean }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      data-testid={testId}
      onClick={onClick}
      className={`glass flex h-10 items-center justify-center gap-1 rounded-xl text-sm font-bold text-white/90 transition hover:bg-white/15 ${wide ? 'px-3' : 'w-10'}`}
    >
      {children}
    </button>
  )
}

import { useEffect, useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Confetti from './Confetti'
import { actions, spinEndsAt, useStore } from '../store/store'
import { useNow } from '../hooks/useNow'
import { audio } from '../lib/audioEngine'
import { lighten } from '../lib/color'

/** Atraso entre a parada da roleta e a revelação (deixa o "Tchan!" respirar). */
export const REVEAL_DELAY = 1100
const played = new Set<string>()

interface Props {
  onSpinAgain: () => void
  presentation?: boolean
}

export default function WinnerOverlay({ onSpinAgain, presentation }: Props) {
  const spin = useStore((s) => s.spin)
  const dismissed = useStore((s) => s.winnerDismissed)
  const texts = useStore((s) => s.texts)
  const theme = useStore((s) => s.theme)
  const participantsLeft = useStore((s) => s.participants.length)
  const removeWinner = useStore((s) => s.removeWinner)

  const revealAt = spin ? spinEndsAt(spin) + REVEAL_DELAY : 0
  const pending = !!spin && !dismissed
  const now = useNow(pending && Date.now() < revealAt + 50, 100)
  const visible = pending && now >= revealAt

  useEffect(() => {
    if (!visible || !spin || played.has(spin.id)) return
    played.add(spin.id)
    // não repete a comemoração ao recarregar a página muito depois
    if (Date.now() - revealAt < 4000) audio.playWin()
  }, [visible, spin, revealAt])

  const colors = useMemo(
    () => [theme.primary, theme.secondary, theme.accent, '#ffffff', lighten(theme.accent, 0.5), lighten(theme.primary, 0.4)],
    [theme],
  )

  const name = spin?.winnerName ?? ''
  const len = name.length
  const nameSize = len > 28 ? 'clamp(2rem, 6vw, 5.5rem)' : len > 16 ? 'clamp(2.6rem, 8.5vw, 8rem)' : 'clamp(3.2rem, 11vw, 11rem)'
  const remainingAfter = removeWinner ? participantsLeft - 1 : participantsLeft

  return (
    <AnimatePresence>
      {visible && spin && (
        <motion.div
          key={spin.id}
          data-testid="winner-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35 } }}
        >
          {/* fundo */}
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 45%, color-mix(in srgb, ${theme.primary} 55%, transparent), color-mix(in srgb, ${theme.background} 92%, transparent) 65%)`,
              backdropFilter: 'blur(10px)',
            }}
          />
          <div className="rays absolute left-1/2 top-1/2 h-[180vmax] w-[180vmax] -translate-x-1/2 -translate-y-1/2" />
          {/* flash inicial */}
          <motion.div
            className="absolute inset-0 bg-white"
            initial={{ opacity: 0.85 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
          <Confetti colors={colors} />

          <div className="relative z-10 flex w-full max-w-[1400px] flex-col items-center px-4 text-center sm:px-6">
            <motion.div
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.1 }}
            >
              <Trophy className="h-[12vmin] w-[12vmin] min-h-16 min-w-16 drop-shadow-[0_0_30px_var(--c-accent)]" />
            </motion.div>

            <motion.h2
              className="title-gradient font-display mt-2 leading-none"
              style={{ fontSize: 'clamp(2.4rem, 8vmin, 7rem)' }}
              initial={{ y: -40, opacity: 0, scale: 0.6 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 15, delay: 0.25 }}
            >
              {texts.winnerTitle}
            </motion.h2>

            <motion.div
              className="relative my-[2vmin] w-full"
              initial={{ scale: 0.2, opacity: 0 }}
              animate={{ scale: [0.2, 1.12, 1], opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.5, times: [0, 0.65, 1], ease: 'easeOut' }}
            >
              <div className="neon-border glass mx-auto inline-block max-w-full rounded-[2rem] px-[4vw] py-[2.5vmin]">
                <motion.div
                  data-testid="winner-name"
                  className="winner-name font-display break-words uppercase leading-[1.02]"
                  style={{ fontSize: nameSize }}
                  animate={{ scale: [1, 1.03, 1] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut', delay: 1.4 }}
                >
                  {name}
                </motion.div>
              </div>
            </motion.div>

            <motion.p
              className="text-glow font-black uppercase tracking-wide text-white"
              style={{ fontSize: 'clamp(1.1rem, 3.4vmin, 2.8rem)' }}
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.9 }}
            >
              {texts.winnerMessage}
            </motion.p>

            <motion.div
              className="mt-[4vmin] flex flex-wrap items-center justify-center gap-3"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.4 }}
            >
              <button
                type="button"
                data-testid="spin-again"
                disabled={remainingAfter < 2}
                onClick={() => {
                  audio.unlock()
                  onSpinAgain()
                }}
                className="btn-cta shine font-display rounded-2xl px-8 py-3 text-xl tracking-wider text-white md:text-3xl"
              >
                ⟳ GIRAR NOVAMENTE
              </button>
              <button
                type="button"
                data-testid="close-winner"
                onClick={() => actions.dismissWinner()}
                className="glass rounded-2xl px-6 py-3 text-base font-bold uppercase tracking-wider text-white/90 hover:bg-white/15 md:text-xl"
              >
                Fechar
              </button>
            </motion.div>
            {!presentation && (
              <p className="mt-3 text-xs text-white/50 md:text-sm">
                {removeWinner ? 'O ganhador será removido da próxima rodada.' : 'O ganhador continua na lista.'} · Atalhos: Espaço = girar novamente,
                Enter = fechar
              </p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Trophy({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className}>
      <defs>
        <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="var(--c-accent)" />
          <stop offset="1" stopColor="var(--c-primary)" />
        </linearGradient>
      </defs>
      <path d="M18 6h28v14c0 9-6 16-14 16S18 29 18 20V6z" fill="url(#tg)" stroke="#fff" strokeWidth="1.5" />
      <path d="M18 10H8c0 9 4 14 11 15M46 10h10c0 9-4 14-11 15" fill="none" stroke="url(#tg)" strokeWidth="4" strokeLinecap="round" />
      <rect x="28" y="36" width="8" height="10" fill="url(#tg)" />
      <path d="M20 58h24l-3-12H23z" fill="url(#tg)" stroke="#fff" strokeWidth="1.5" />
      <path d="M32 12l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="#fff" opacity="0.9" />
    </svg>
  )
}

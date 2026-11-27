import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { getState, spinEndsAt, useStore } from '../store/store'
import { indexAtPointer, profileFor, progressAt, velocityAt } from '../lib/wheelMath'
import { darken, lighten, mix } from '../lib/color'
import { audio } from '../lib/audioEngine'
import type { ThemeSettings } from '../store/types'

const BULBS = 28

interface DrawOpts {
  names: string[]
  theme: ThemeSettings
  highlight: number
  /** Rotação (graus) em que a roleta está parada — usada para manter os nomes legíveis */
  restRotation: number
}

function segmentColor(i: number, n: number, t: ThemeSettings) {
  const palette = [t.primary, darken(t.secondary, 0.08), mix(t.background, t.primary, 0.28)]
  let idx = i % 3
  if (n > 1 && i === n - 1 && idx === 0) idx = 1
  return palette[idx]
}

function drawWheel(canvas: HTMLCanvasElement, cssSize: number, { names, theme, highlight, restRotation }: DrawOpts) {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const px = Math.max(1, Math.round(cssSize * dpr))
  if (canvas.width !== px) {
    canvas.width = px
    canvas.height = px
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const R = px / 2
  ctx.clearRect(0, 0, px, px)
  ctx.save()
  ctx.translate(R, R)

  const empty = names.length === 0
  const n = empty ? 8 : names.length
  const s = (Math.PI * 2) / n
  const start = -Math.PI / 2

  for (let i = 0; i < n; i++) {
    const a0 = start + i * s
    const a1 = a0 + s
    let base = empty ? mix(theme.background, theme.primary, i % 2 ? 0.18 : 0.32) : segmentColor(i, n, theme)
    if (highlight >= 0) base = i === highlight ? lighten(base, 0.18) : darken(base, 0.55)
    const g = ctx.createRadialGradient(0, 0, R * 0.12, 0, 0, R)
    g.addColorStop(0, lighten(base, 0.28))
    g.addColorStop(0.55, base)
    g.addColorStop(1, darken(base, 0.35))
    ctx.beginPath()
    ctx.moveTo(0, 0)
    if (n === 1) ctx.arc(0, 0, R, 0, Math.PI * 2)
    else ctx.arc(0, 0, R, a0, a1)
    ctx.closePath()
    ctx.fillStyle = g
    ctx.fill()
    // brilho lateral sutil (dá volume a cada fatia)
    if (n > 1 && n <= 120) {
      const lg = ctx.createLinearGradient(Math.cos(a0) * R, Math.sin(a0) * R, Math.cos(a1) * R, Math.sin(a1) * R)
      lg.addColorStop(0, 'rgba(255,255,255,0.10)')
      lg.addColorStop(0.5, 'rgba(255,255,255,0)')
      lg.addColorStop(1, 'rgba(0,0,0,0.12)')
      ctx.fillStyle = lg
      ctx.fill()
    }
  }

  // destaque do vencedor
  if (highlight >= 0 && n > 1) {
    const a0 = start + highlight * s
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, R * 0.995, a0, a0 + s)
    ctx.closePath()
    ctx.shadowColor = theme.accent
    ctx.shadowBlur = R * 0.08
    ctx.lineWidth = Math.max(3, R * 0.018)
    ctx.strokeStyle = lighten(theme.accent, 0.3)
    ctx.stroke()
    ctx.restore()
  }

  // divisórias
  if (n > 1) {
    ctx.lineWidth = Math.max(1, R * (n > 60 ? 0.003 : 0.008))
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'
    ctx.shadowColor = theme.accent
    ctx.shadowBlur = R * 0.012
    for (let i = 0; i < n; i++) {
      const a = start + i * s
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * R * 0.14, Math.sin(a) * R * 0.14)
      ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R)
      ctx.stroke()
    }
    ctx.shadowBlur = 0
  }

  // pinos nas divisórias
  if (n > 1 && n <= 72) {
    const pr = Math.max(2, R * Math.min(0.022, 0.5 / n + 0.008))
    for (let i = 0; i < n; i++) {
      const a = start + i * s
      const x = Math.cos(a) * R * 0.955
      const y = Math.sin(a) * R * 0.955
      const pg = ctx.createRadialGradient(x - pr * 0.4, y - pr * 0.4, pr * 0.1, x, y, pr)
      pg.addColorStop(0, '#ffffff')
      pg.addColorStop(1, lighten(theme.accent, 0.1))
      ctx.beginPath()
      ctx.arc(x, y, pr, 0, Math.PI * 2)
      ctx.fillStyle = pg
      ctx.fill()
    }
  }

  // nomes
  if (!empty) {
    const textR = R * 0.9
    const maxLen = R * 0.64
    const arc = s * R * 0.62
    const fontSize = Math.max(7 * dpr, Math.min(R * 0.085, arc * 0.62))
    ctx.textBaseline = 'middle'
    for (let i = 0; i < n; i++) {
      const mid = n === 1 ? -Math.PI / 2 : start + (i + 0.5) * s
      let label = names[i].toUpperCase()
      // reduz a fonte até 70% antes de abreviar
      let fs = fontSize
      ctx.font = `800 ${fs}px Inter, system-ui, sans-serif`
      const w = ctx.measureText(label).width
      if (w > maxLen) {
        fs = Math.max(fontSize * 0.7, (fontSize * maxLen) / w)
        ctx.font = `800 ${fs}px Inter, system-ui, sans-serif`
      }
      if (ctx.measureText(label).width > maxLen) {
        while (label.length > 1 && ctx.measureText(label + '…').width > maxLen) label = label.slice(0, -1)
        label = label.trimEnd() + '…'
      }
      ctx.save()
      if (n === 1) {
        ctx.textAlign = 'center'
        ctx.translate(0, -R * 0.55)
      } else {
        // na metade esquerda o texto é invertido para nunca ficar de cabeça para baixo
        const flip = Math.cos(mid + (restRotation * Math.PI) / 180) < -1e-6
        ctx.rotate(flip ? mid + Math.PI : mid)
        ctx.translate(flip ? -textR : textR, 0)
        ctx.textAlign = flip ? 'left' : 'right'
      }
      ctx.shadowColor = 'rgba(0,0,0,0.75)'
      ctx.shadowBlur = fs * 0.35
      ctx.shadowOffsetY = fs * 0.08
      const dim = highlight >= 0 && i !== highlight
      ctx.fillStyle = dim ? 'rgba(255,255,255,0.45)' : '#ffffff'
      ctx.fillText(label, 0, 0)
      ctx.restore()
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `800 ${R * 0.065}px Inter, system-ui, sans-serif`
    ctx.fillText('ADICIONE', 0, -R * 0.55)
    ctx.fillText('PARTICIPANTES', 0, R * 0.55)
  }

  // anel interno
  ctx.beginPath()
  ctx.arc(0, 0, R * 0.995, 0, Math.PI * 2)
  ctx.lineWidth = R * 0.012
  ctx.strokeStyle = lighten(theme.accent, 0.2)
  ctx.stroke()
  ctx.restore()
}

interface WheelProps {
  presentation?: boolean
  onSpinRequest: () => void
}

export default function Wheel({ presentation, onSpinRequest }: WheelProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const discRef = useRef<HTMLCanvasElement>(null)
  const pointerRef = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'spinning' | 'stopped'>('idle')

  const participants = useStore((s) => s.participants)
  const spin = useStore((s) => s.spin)
  const winnerDismissed = useStore((s) => s.winnerDismissed)
  const rotation = useStore((s) => s.rotation)
  const theme = useStore((s) => s.theme)

  const activeSpin = spin && !winnerDismissed ? spin : null
  const names = useMemo(() => (activeSpin ? activeSpin.names : participants.map((p) => p.name)), [activeSpin, participants])
  const highlight = activeSpin && phase === 'stopped' ? activeSpin.winnerIndex : -1
  const restRotation = activeSpin ? (phase === 'stopped' ? activeSpin.toRotation : activeSpin.fromRotation) : rotation

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize(Math.floor(Math.min(e.contentRect.width, e.contentRect.height))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const discSize = size * 0.86

  // redesenha quando nomes/tema/tamanho/destaque mudam
  useEffect(() => {
    if (!discRef.current || discSize <= 0) return
    const draw = () => drawWheel(discRef.current!, discSize, { names, theme, highlight, restRotation })
    draw()
    // garante a fonte carregada
    if (document.fonts?.status !== 'loaded') document.fonts.ready.then(draw).catch(() => {})
  }, [names, theme, discSize, highlight, restRotation])

  const setRotation = useCallback((deg: number) => {
    if (discRef.current) discRef.current.style.transform = `rotate(${deg}deg)`
  }, [])

  const flickPointer = useCallback((v: number) => {
    const p = pointerRef.current
    if (!p) return
    p.style.transition = 'none'
    p.style.transform = `rotate(${-(10 + (1 - v) * 16)}deg)`
    void p.getBoundingClientRect()
    p.style.transition = 'transform 140ms cubic-bezier(.2,1.6,.4,1)'
    p.style.transform = 'rotate(0deg)'
  }, [])

  // posição de repouso
  useEffect(() => {
    if (!activeSpin) {
      setRotation(rotation)
      setPhase('idle')
    }
  }, [activeSpin, rotation, setRotation])

  // animação do giro (depende só do id, para não reiniciar com re-sincronizações)
  const activeSpinId = activeSpin?.id ?? null
  useEffect(() => {
    const st = getState()
    if (!activeSpinId || !st.spin || st.spin.id !== activeSpinId) return
    const plan = st.spin
    const profile = profileFor(plan.durationMs)
    const end = spinEndsAt(plan)
    const n = plan.names.length
    let raf = 0
    let lastIdx = indexAtPointer(plan.fromRotation, n)
    let soundStarted = false
    const wrap = wrapRef.current

    if (Date.now() >= end) {
      setRotation(plan.toRotation)
      setPhase('stopped')
      return
    }
    setPhase('spinning')

    const frame = () => {
      const now = Date.now()
      const t = Math.min(now - plan.startedAt, plan.durationMs)
      const p = progressAt(t, profile)
      const v = velocityAt(t, profile)
      const rot = plan.fromRotation + (plan.toRotation - plan.fromRotation) * p
      setRotation(rot)
      if (t >= 0 && !soundStarted) {
        soundStarted = true
        audio.startSpin()
      }
      audio.updateSpin(v)
      wrap?.style.setProperty('--chase', `${(1.4 - v * 1.28).toFixed(3)}s`)
      const idx = indexAtPointer(rot, n)
      if (idx !== lastIdx && t > 0) {
        lastIdx = idx
        audio.tick(v)
        flickPointer(v)
      }
      if (now < end) raf = requestAnimationFrame(frame)
      else {
        setRotation(plan.toRotation)
        audio.endSpin()
        wrap?.style.setProperty('--chase', '0.22s')
        setPhase('stopped')
        // checagem de coerência: o ponteiro tem que estar sobre o vencedor
        const finalIdx = indexAtPointer(plan.toRotation, n)
        if (finalIdx !== plan.winnerIndex) console.error('Inconsistência no sorteio', { finalIdx, plan })
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      if (getState().spin?.id !== plan.id || getState().winnerDismissed) audio.abortSpin()
    }
  }, [activeSpinId, setRotation, flickPointer])

  useEffect(() => {
    if (phase === 'idle') wrapRef.current?.style.setProperty('--chase', '1.4s')
  }, [phase])

  const canSpin = participants.length >= 2 && phase !== 'spinning'
  const hubSize = discSize * 0.24

  const bulbs = useMemo(
    () =>
      Array.from({ length: BULBS }, (_, i) => {
        const a = (i / BULBS) * Math.PI * 2 - Math.PI / 2
        return { x: 50 + Math.cos(a) * 46.6, y: 50 + Math.sin(a) * 46.6, odd: i % 2 === 1 }
      }),
    [],
  )

  return (
    <div ref={wrapRef} className={`relative h-full w-full ${phase === 'spinning' ? 'spinning' : ''}`} data-testid="wheel" data-phase={phase}>
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: size, height: size }}>
        {/* halo */}
        <div className="wheel-halo pointer-events-none absolute -inset-[8%] rounded-full blur-2xl" />

        {/* sombra no chão (profundidade) */}
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-[50%] bg-black/60 blur-2xl"
          style={{ bottom: '-6%', width: '70%', height: '9%' }}
        />

        {/* aro externo */}
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full drop-shadow-[0_18px_30px_rgba(0,0,0,0.6)]">
          <defs>
            <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={lighten(theme.primary, 0.55)} />
              <stop offset="0.35" stopColor={theme.primary} />
              <stop offset="0.65" stopColor={darken(theme.secondary, 0.35)} />
              <stop offset="1" stopColor={lighten(theme.secondary, 0.25)} />
            </linearGradient>
            <linearGradient id="rimInner" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#0b1020" />
              <stop offset="1" stopColor={darken(theme.primary, 0.6)} />
            </linearGradient>
            <radialGradient id="rimShade" cx="50%" cy="50%" r="50%">
              <stop offset="0.86" stopColor="rgba(0,0,0,0)" />
              <stop offset="0.93" stopColor="rgba(0,0,0,0.55)" />
              <stop offset="1" stopColor="rgba(0,0,0,0)" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="49.5" fill="url(#rim)" />
          <circle cx="50" cy="50" r="48.6" fill="url(#rimInner)" />
          <circle cx="50" cy="50" r="44.4" fill="none" stroke="url(#rim)" strokeWidth="1.3" />
          <circle cx="50" cy="50" r="49.5" fill="url(#rimShade)" />
          {bulbs.map((b, i) => (
            <g key={i}>
              <circle cx={b.x} cy={b.y} r="1.35" fill="rgba(0,0,0,0.6)" />
              <circle cx={b.x} cy={b.y} r="1.05" className={`bulb ${b.odd ? 'odd' : ''}`} />
            </g>
          ))}
        </svg>

        {/* disco giratório */}
        <canvas
          ref={discRef}
          aria-label="Roleta"
          className="absolute left-1/2 top-1/2 rounded-full will-change-transform"
          style={{ width: discSize, height: discSize, marginLeft: -discSize / 2, marginTop: -discSize / 2 }}
        />

        {/* reflexo fixo de luz (efeito vidro/3D) */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: discSize,
            height: discSize,
            marginLeft: -discSize / 2,
            marginTop: -discSize / 2,
            background:
              'radial-gradient(ellipse 70% 45% at 35% 18%, rgba(255,255,255,0.22), transparent 60%), radial-gradient(circle, transparent 62%, rgba(0,0,0,0.45) 100%)',
            boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.15), inset 0 -18px 40px rgba(0,0,0,0.45)',
          }}
        />

        {/* botão central GIRAR */}
        <button
          type="button"
          onClick={onSpinRequest}
          disabled={!canSpin}
          data-testid="hub-spin"
          aria-label="Girar a roleta"
          className={`hub absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full ${canSpin ? '' : 'opacity-90'}`}
          style={{ width: hubSize, height: hubSize }}
        >
          {canSpin && <span className="hub-pulse pointer-events-none absolute inset-0 rounded-full" />}
          <span
            className="font-display leading-none tracking-wider text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]"
            style={{ fontSize: hubSize * 0.26 }}
          >
            {phase === 'spinning' ? '•••' : 'GIRAR'}
          </span>
        </button>

        {/* ponteiro fixo no topo */}
        <svg
          ref={pointerRef}
          viewBox="0 0 60 80"
          className="pointer-events-none absolute left-1/2 drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)]"
          style={{ width: size * 0.1, top: -size * 0.035, marginLeft: -size * 0.05, transformOrigin: '50% 22%' }}
        >
          <defs>
            <linearGradient id="ptr" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="0.45" stopColor={lighten(theme.accent, 0.2)} />
              <stop offset="1" stopColor={darken(theme.primary, 0.2)} />
            </linearGradient>
          </defs>
          <path d="M30 78 L6 20 A26 26 0 0 1 54 20 Z" fill="url(#ptr)" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="30" cy="20" r="9" fill={theme.background} stroke="#fff" strokeWidth="2" />
          <circle cx="30" cy="20" r="4.5" fill={theme.accent} />
        </svg>
      </div>
      {!presentation && participants.length < 2 && phase === 'idle' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-sm font-semibold text-white/60">
          Cadastre pelo menos 2 participantes no painel para girar
        </div>
      )}
    </div>
  )
}


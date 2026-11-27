import { useEffect, useRef } from 'react'

interface P {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  w: number
  h: number
  color: string
  shape: 0 | 1 | 2 // retângulo, círculo, estrela
  life: number
  wobble: number
}

/** Canhões de confete + chuva contínua + estrelas. Sem dependências. */
export default function Confetti({ colors, active = true }: { colors: string[]; active?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !active) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let W = 0
    let H = 0
    const resize = () => {
      W = canvas.clientWidth
      H = canvas.clientHeight
      canvas.width = W * dpr
      canvas.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const parts: P[] = []
    const pick = () => colors[Math.floor(Math.random() * colors.length)]
    const scale = Math.max(0.6, Math.min(1.4, W / 1400))

    const make = (x: number, y: number, angle: number, speed: number): P => ({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      w: (6 + Math.random() * 8) * scale,
      h: (10 + Math.random() * 12) * scale,
      color: pick(),
      shape: Math.random() < 0.15 ? 2 : Math.random() < 0.3 ? 1 : 0,
      life: 1,
      wobble: Math.random() * Math.PI * 2,
    })

    const burst = (fromLeft: boolean, count: number) => {
      for (let i = 0; i < count; i++) {
        const base = fromLeft ? -Math.PI / 3 : (-2 * Math.PI) / 3
        const a = base + (Math.random() - 0.5) * 0.7
        parts.push(make(fromLeft ? 0 : W, H * 0.95, a, (14 + Math.random() * 14) * Math.sqrt(H / 900)))
      }
    }
    const centerBurst = (count: number) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2
        parts.push(make(W / 2, H * 0.42, a, 6 + Math.random() * 14))
      }
    }

    burst(true, 140)
    burst(false, 140)
    centerBurst(120)
    const timers = [
      window.setTimeout(() => (burst(true, 90), burst(false, 90)), 700),
      window.setTimeout(() => centerBurst(100), 1400),
      window.setTimeout(() => (burst(true, 70), burst(false, 70)), 2300),
    ]

    let raf = 0
    let last = performance.now()
    const start = last
    const loop = (now: number) => {
      const dt = Math.min(2.5, (now - last) / 16.67)
      last = now
      // chuva contínua
      if (now - start > 600 && parts.length < 420) {
        for (let i = 0; i < 3; i++) {
          const p = make(Math.random() * W, -20, Math.PI / 2, 1 + Math.random() * 2)
          p.vx = (Math.random() - 0.5) * 1.5
          parts.push(p)
        }
      }
      ctx.clearRect(0, 0, W, H)
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]
        p.vy += 0.32 * dt
        p.vx *= Math.pow(0.985, dt)
        p.vy *= Math.pow(0.985, dt)
        p.wobble += 0.12 * dt
        p.x += (p.vx + Math.sin(p.wobble) * 0.8) * dt
        p.y += p.vy * dt
        p.rot += p.vr * dt
        if (p.y > H + 40 || p.x < -60 || p.x > W + 60) {
          parts.splice(i, 1)
          continue
        }
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillStyle = p.color
        if (p.shape === 0) {
          const squash = Math.abs(Math.cos(p.wobble))
          ctx.fillRect(-p.w / 2, (-p.h / 2) * squash, p.w, p.h * squash)
        } else if (p.shape === 1) {
          ctx.beginPath()
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.shadowColor = p.color
          ctx.shadowBlur = 10
          star(ctx, p.w * 0.9)
          ctx.fill()
        }
        ctx.restore()
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      timers.forEach(clearTimeout)
      window.removeEventListener('resize', resize)
    }
  }, [colors, active])

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
}

function star(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  ctx.closePath()
}

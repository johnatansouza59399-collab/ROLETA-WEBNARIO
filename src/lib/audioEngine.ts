/**
 * Motor de áudio 100% sintetizado (Web Audio API) com trilha original de
 * "programa de auditório": suspense durante o giro, cliques sincronizados com
 * as divisões, finalização marcante e fanfarra de vitória.
 *
 * Também aceita arquivos MP3/WAV do usuário para o giro e para a vitória.
 */
import type { AudioSettings } from '../store/types'
import { audioDb } from './audioDb'

type Bus = 'spin' | 'win' | 'alerts'

const NOTE: Record<string, number> = {}
;(() => {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
  for (let o = 1; o <= 7; o++) names.forEach((n, i) => (NOTE[n + o] = 440 * Math.pow(2, (o - 4) + (i - 9) / 12)))
})()

// Progressão original i–VI–VII–V em Lá menor, 1 acorde por meio compasso
const CHORDS: string[][] = [
  ['A3', 'C4', 'E4', 'A4'],
  ['F3', 'A3', 'C4', 'F4'],
  ['G3', 'B3', 'D4', 'G4'],
  ['E3', 'G#3', 'B3', 'E4'],
]
const BASS = ['A1', 'A2', 'F1', 'F2', 'G1', 'G2', 'E1', 'E2']
const ARP_PATTERN = [0, 1, 2, 3, 2, 1, 2, 3]

class AudioEngine {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private comp!: DynamicsCompressorNode
  private buses = {} as Record<Bus, GainNode>
  private noise!: AudioBuffer
  private settings: AudioSettings | null = null
  private custom: Partial<Record<'spin' | 'win', { id: string; buffer: AudioBuffer }>> = {}

  // estado do giro
  private spinning = false
  private velocity = 0
  private schedTimer: number | null = null
  private nextNoteTime = 0
  private step = 0
  private whoosh: { src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } | null = null
  private musicGain: GainNode | null = null
  private customSpinSrc: { src: AudioBufferSourceNode; gain: GainNode } | null = null
  private lastTick = 0

  /** Cria/retoma o AudioContext (deve ser chamado a partir de um gesto do usuário). */
  unlock() {
    if (!this.ctx) this.init()
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume()
  }

  private init() {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx({ latencyHint: 'interactive' })
    this.ctx = ctx
    this.comp = ctx.createDynamicsCompressor()
    this.comp.threshold.value = -14
    this.comp.knee.value = 12
    this.comp.ratio.value = 4
    this.master = ctx.createGain()
    this.master.connect(this.comp).connect(ctx.destination)
    for (const b of ['spin', 'win', 'alerts'] as Bus[]) {
      const g = ctx.createGain()
      g.connect(this.master)
      this.buses[b] = g
    }
    const len = ctx.sampleRate * 2
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    if (this.settings) this.applySettings(this.settings)
  }

  get ready() {
    return !!this.ctx && this.ctx.state === 'running'
  }

  applySettings(s: AudioSettings) {
    this.settings = s
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(s.enabled ? s.master : 0, t, 0.03)
    this.buses.spin.gain.setTargetAtTime(s.spin, t, 0.03)
    this.buses.win.gain.setTargetAtTime(s.win, t, 0.03)
    this.buses.alerts.gain.setTargetAtTime(s.alerts, t, 0.03)
    void this.syncCustom('spin', s.customSpin?.id ?? null)
    void this.syncCustom('win', s.customWin?.id ?? null)
  }

  private async syncCustom(kind: 'spin' | 'win', id: string | null) {
    if (!id) {
      delete this.custom[kind]
      return
    }
    if (this.custom[kind]?.id === id || !this.ctx) return
    try {
      const blob = await audioDb.get(id)
      if (!blob) return
      const buffer = await this.ctx.decodeAudioData(await blob.arrayBuffer())
      this.custom[kind] = { id, buffer }
    } catch (e) {
      console.warn('Falha ao carregar áudio personalizado', e)
    }
  }

  /** Valida um arquivo enviado tentando decodificá-lo. */
  async validateFile(file: Blob): Promise<number> {
    this.unlock()
    if (!this.ctx) throw new Error('Áudio indisponível neste navegador')
    const buf = await this.ctx.decodeAudioData(await file.arrayBuffer())
    return buf.duration
  }

  /* ------------------------------------------------------------ primitivas */

  private env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  }

  private tone(bus: AudioNode, type: OscillatorType, freq: number, t: number, dur: number, peak: number, opts: { attack?: number; cutoff?: number; detune?: number; glideTo?: number } = {}) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    if (opts.glideTo) o.frequency.exponentialRampToValueAtTime(opts.glideTo, t + dur)
    if (opts.detune) o.detune.value = opts.detune
    const g = ctx.createGain()
    let node: AudioNode = o
    if (opts.cutoff) {
      const f = ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.setValueAtTime(opts.cutoff, t)
      f.frequency.exponentialRampToValueAtTime(Math.max(200, opts.cutoff * 0.25), t + dur)
      o.connect(f)
      node = f
    }
    node.connect(g).connect(bus)
    this.env(g, t, peak, opts.attack ?? 0.005, dur)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  private noiseHit(bus: AudioNode, t: number, dur: number, peak: number, type: BiquadFilterType, freq: number, q = 1) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.playbackRate.value = 0.8 + Math.random() * 0.4
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const g = ctx.createGain()
    src.connect(f).connect(g).connect(bus)
    this.env(g, t, peak, 0.002, dur)
    src.start(t, Math.random() * 1.5)
    src.stop(t + dur + 0.05)
  }

  private brass(bus: AudioNode, freq: number, t: number, dur: number, peak: number) {
    const ctx = this.ctx!
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.Q.value = 2
    f.frequency.setValueAtTime(400, t)
    f.frequency.exponentialRampToValueAtTime(3800, t + 0.06)
    f.frequency.exponentialRampToValueAtTime(1600, t + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + 0.04)
    g.gain.setValueAtTime(peak, t + Math.max(0.05, dur - 0.12))
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25)
    f.connect(g).connect(bus)
    for (const det of [-9, 0, 9]) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = freq
      o.detune.value = det
      // vibrato leve
      const lfo = ctx.createOscillator()
      const lg = ctx.createGain()
      lfo.frequency.value = 5.5
      lg.gain.value = freq * 0.006
      lfo.connect(lg).connect(o.frequency)
      o.connect(f)
      o.start(t)
      lfo.start(t)
      o.stop(t + dur + 0.3)
      lfo.stop(t + dur + 0.3)
    }
  }

  private crash(bus: AudioNode, t: number, peak = 0.35, dur = 1.8) {
    this.noiseHit(bus, t, dur, peak, 'highpass', 5000, 0.7)
    this.noiseHit(bus, t, dur * 0.6, peak * 0.6, 'bandpass', 8000, 0.5)
  }

  private bell(bus: AudioNode, freq: number, t: number, peak: number) {
    this.tone(bus, 'sine', freq, t, 1.2, peak)
    this.tone(bus, 'sine', freq * 2.76, t, 0.6, peak * 0.35)
    this.tone(bus, 'triangle', freq * 5.4, t, 0.25, peak * 0.15)
  }

  /* ------------------------------------------------------------ giro */

  startSpin() {
    this.unlock()
    if (!this.ctx) return
    this.stopSpinNodes(0.05)
    const ctx = this.ctx
    const t = ctx.currentTime
    this.spinning = true
    this.velocity = 0
    this.step = 0
    this.nextNoteTime = t + 0.05
    const bus = this.buses.spin

    // "vento"/rotação contínua da roleta
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.4
    filter.frequency.value = 300
    const gain = ctx.createGain()
    gain.gain.value = 0.0001
    src.connect(filter).connect(gain).connect(bus)
    src.start()
    this.whoosh = { src, filter, gain }

    // efeito de "arrancada"
    this.tone(bus, 'sawtooth', 110, t, 0.9, 0.12, { glideTo: 440, cutoff: 2400, attack: 0.05 })
    this.noiseHit(bus, t, 0.6, 0.15, 'bandpass', 1200, 0.8)

    const customSpin = this.custom.spin
    if (customSpin) {
      const s = ctx.createBufferSource()
      s.buffer = customSpin.buffer
      s.loop = true
      const g = ctx.createGain()
      g.gain.value = 1
      s.connect(g).connect(bus)
      s.start()
      this.customSpinSrc = { src: s, gain: g }
    } else {
      this.musicGain = ctx.createGain()
      this.musicGain.gain.value = 0.9
      this.musicGain.connect(bus)
      this.schedTimer = window.setInterval(() => this.scheduler(), 25)
    }
  }

  /** Atualiza a velocidade (0..1) a cada quadro da animação. */
  updateSpin(v: number) {
    if (!this.ctx || !this.spinning) return
    this.velocity = v
    const t = this.ctx.currentTime
    if (this.whoosh) {
      this.whoosh.filter.frequency.setTargetAtTime(220 + v * 1600, t, 0.05)
      this.whoosh.gain.gain.setTargetAtTime(0.0001 + v * 0.22, t, 0.08)
    }
    if (this.musicGain) {
      // a trilha some suavemente nos últimos instantes, deixando só os cliques
      const g = Math.min(1, Math.pow(v * 3, 1.1)) * 0.9
      this.musicGain.gain.setTargetAtTime(Math.max(0.0001, g), t, 0.15)
    }
  }

  private scheduler() {
    if (!this.ctx || !this.musicGain) return
    const ahead = this.ctx.currentTime + 0.12
    while (this.nextNoteTime < ahead) {
      this.playStep(this.step, this.nextNoteTime)
      // andamento acompanha a velocidade da roleta (aceleração/desaceleração)
      const bpm = 92 + 72 * Math.min(1, this.velocity * 1.15)
      this.nextNoteTime += 60 / bpm / 4
      this.step++
    }
  }

  private playStep(step: number, t: number) {
    const bus = this.musicGain!
    const s16 = step % 32
    const half = Math.floor(s16 / 8) // 0..3 → acorde
    const chord = CHORDS[half]
    const intensity = 0.55 + this.velocity * 0.45

    // baixo em colcheias (oitavado)
    if (step % 2 === 0) {
      const b = BASS[half * 2 + ((step / 2) % 2)]
      this.tone(bus, 'square', NOTE[b], t, 0.16, 0.09 * intensity, { cutoff: 900 })
    }
    // arpejo em semicolcheias, sobe uma oitava com velocidade alta
    const n = chord[ARP_PATTERN[s16 % 8]]
    const f = NOTE[n] * (this.velocity > 0.6 ? 4 : 2)
    this.tone(bus, 'triangle', f, t, 0.12, 0.07 * intensity)
    this.tone(bus, 'square', f, t, 0.06, 0.02 * intensity, { cutoff: 3000 })
    // bateria
    if (step % 4 === 0) {
      this.tone(bus, 'sine', 140, t, 0.18, 0.5 * intensity, { glideTo: 45 })
    }
    if (step % 8 === 4) this.noiseHit(bus, t, 0.14, 0.22 * intensity, 'bandpass', 1800, 0.7)
    if (step % 2 === 1) this.noiseHit(bus, t, 0.04, 0.06 * intensity, 'highpass', 7000)
    // rufar crescente nos 2 últimos tempos de cada ciclo
    if (s16 >= 28) this.noiseHit(bus, t, 0.07, 0.12 * intensity, 'bandpass', 2400, 0.6)
  }

  /** Clique do ponteiro passando por uma divisão. */
  tick(v: number) {
    if (!this.ctx || !this.spinning) return
    if (this.custom.spin && !this.settings?.ticksWithCustom) return
    const t = this.ctx.currentTime
    // limita a densidade em velocidades muito altas
    if (t - this.lastTick < 0.028) return
    this.lastTick = t
    const bus = this.buses.spin
    const loud = 0.22 + (1 - v) * 0.25
    this.noiseHit(bus, t, 0.025, loud, 'bandpass', 3200 + v * 1500, 3)
    this.tone(bus, 'square', 1250 + v * 500, t, 0.03, loud * 0.35, { cutoff: 5000 })
    this.tone(bus, 'sine', 420, t, 0.05, loud * 0.4)
  }

  private stopSpinNodes(fade: number) {
    if (this.schedTimer !== null) {
      clearInterval(this.schedTimer)
      this.schedTimer = null
    }
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const kill = (src: AudioScheduledSourceNode, g: GainNode) => {
      g.gain.cancelScheduledValues(t)
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + fade)
      src.stop(t + fade + 0.05)
    }
    if (this.whoosh) kill(this.whoosh.src, this.whoosh.gain)
    if (this.customSpinSrc) kill(this.customSpinSrc.src, this.customSpinSrc.gain)
    if (this.musicGain) {
      const g = this.musicGain
      g.gain.cancelScheduledValues(t)
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + fade)
      setTimeout(() => g.disconnect(), (fade + 0.5) * 1000)
    }
    this.whoosh = null
    this.customSpinSrc = null
    this.musicGain = null
  }

  /** Para o giro com o efeito de finalização marcante. */
  endSpin() {
    if (!this.ctx) return
    const wasSpinning = this.spinning
    this.spinning = false
    this.stopSpinNodes(0.35)
    if (!wasSpinning) return
    this.stinger()
  }

  /** Interrompe sem efeito (ex.: troca de tela). */
  abortSpin() {
    this.spinning = false
    this.stopSpinNodes(0.1)
  }

  private stinger() {
    const ctx = this.ctx!
    const t = ctx.currentTime + 0.02
    const bus = this.buses.spin
    // "Tchan!" — golpe orquestral + sino
    this.tone(bus, 'sine', 90, t, 0.5, 0.7, { glideTo: 40 })
    for (const n of ['A2', 'E3', 'A3', 'C#4', 'E4', 'A4']) this.brass(bus, NOTE[n], t, 0.5, 0.06)
    this.crash(bus, t, 0.3, 1.4)
    this.bell(bus, NOTE['A5'], t + 0.05, 0.16)
    this.bell(bus, NOTE['E6'], t + 0.16, 0.12)
  }

  /* ------------------------------------------------------------ vitória */

  playWin() {
    this.unlock()
    if (!this.ctx) return
    const bus = this.buses.win
    const t = this.ctx.currentTime + 0.05
    const customWin = this.custom.win
    if (customWin) {
      const s = this.ctx.createBufferSource()
      s.buffer = customWin.buffer
      s.connect(bus)
      s.start(t)
      return
    }
    // Fanfarra original: anacruse em tercinas + acorde sustentado
    const seq: [string, number, number][] = [
      ['G4', 0, 0.13],
      ['G4', 0.14, 0.13],
      ['G4', 0.28, 0.13],
      ['C5', 0.44, 0.45],
      ['G4', 0.92, 0.18],
      ['C5', 1.12, 0.18],
      ['E5', 1.32, 0.18],
    ]
    for (const [n, dt, d] of seq) {
      this.brass(bus, NOTE[n], t + dt, d, 0.08)
      this.brass(bus, NOTE[n] / 2, t + dt, d, 0.04)
    }
    const fin = t + 1.55
    for (const n of ['C3', 'G3', 'C4', 'E4', 'G4', 'C5', 'E5']) this.brass(bus, NOTE[n], fin, 1.8, 0.05)
    this.tone(bus, 'sine', 65, fin, 1.2, 0.6, { glideTo: 50 })
    this.crash(bus, fin, 0.4, 2.6)
    // timbales
    for (let i = 0; i < 6; i++) this.tone(bus, 'sine', 110, t + 0.44 + i * 0.07, 0.12, 0.25, { glideTo: 70 })
    // brilho
    ;['C6', 'E6', 'G6', 'C7', 'G6', 'E6', 'C7'].forEach((n, i) => this.bell(bus, NOTE[n], fin + 0.1 + i * 0.09, 0.07))
    this.applause(bus, t + 0.3, 4.5)
  }

  private applause(bus: AudioNode, t: number, dur: number) {
    const ctx = this.ctx!
    // textura de plateia
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 1500
    f.Q.value = 0.5
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.5)
    g.gain.setValueAtTime(0.12, t + dur - 1.5)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f).connect(g).connect(bus)
    src.start(t)
    src.stop(t + dur + 0.1)
    // palmas individuais
    const claps = Math.floor(dur * 45)
    for (let i = 0; i < claps; i++) {
      const ct = t + Math.random() * dur
      const fade = 1 - Math.max(0, (ct - t - (dur - 1.5)) / 1.5)
      this.noiseHit(bus, ct, 0.03 + Math.random() * 0.03, (0.05 + Math.random() * 0.08) * fade, 'bandpass', 900 + Math.random() * 1800, 1.5)
    }
  }

  /* ------------------------------------------------------------ alertas */

  alertMinute() {
    this.unlock()
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    const bus = this.buses.alerts
    this.bell(bus, NOTE['E5'], t, 0.2)
    this.bell(bus, NOTE['A5'], t + 0.22, 0.22)
  }

  alertZero() {
    this.unlock()
    if (!this.ctx) return
    const t = this.ctx.currentTime + 0.02
    const bus = this.buses.alerts
    for (let i = 0; i < 3; i++) {
      const tt = t + i * 0.42
      this.tone(bus, 'square', 880, tt, 0.18, 0.12, { cutoff: 4000 })
      this.tone(bus, 'square', 660, tt + 0.19, 0.18, 0.12, { cutoff: 4000 })
    }
    this.brass(bus, NOTE['A3'], t + 1.3, 1.0, 0.07)
    this.brass(bus, NOTE['E4'], t + 1.3, 1.0, 0.06)
    this.crash(bus, t + 1.3, 0.25, 1.5)
  }

  /* ------------------------------------------------------------ testes */

  /** Simula um giro curto para testar os sons. */
  testSpin(durationMs = 3500) {
    this.unlock()
    if (!this.ctx) return
    this.startSpin()
    const start = performance.now()
    let acc = 0
    const loop = () => {
      const e = performance.now() - start
      const u = e / durationMs
      const v = u < 0.15 ? u / 0.15 : Math.pow(1 - (u - 0.15) / 0.85, 2)
      this.updateSpin(v)
      acc += v * 0.9
      if (acc >= 1) {
        acc = 0
        this.tick(v)
      }
      if (u < 1) requestAnimationFrame(loop)
      else this.endSpin()
    }
    requestAnimationFrame(loop)
  }

  testTick() {
    this.unlock()
    const was = this.spinning
    this.spinning = true
    this.lastTick = 0
    this.tick(0.3)
    this.spinning = was
  }
}

export const audio = new AudioEngine()

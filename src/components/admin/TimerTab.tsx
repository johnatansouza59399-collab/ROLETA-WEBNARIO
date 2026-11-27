import { useState } from 'react'
import { actions, useStore } from '../../store/store'
import Timer from '../Timer'
import { Btn, Section, TextField } from '../ui'

export default function TimerTab() {
  const timer = useStore((s) => s.timer)
  const message = useStore((s) => s.texts.message)
  const [mm, setMm] = useState(String(Math.floor(timer.durationSec / 60)))
  const [ss, setSs] = useState(String(timer.durationSec % 60))

  const apply = (sec: number) => {
    actions.timerSetDuration(sec)
    setMm(String(Math.floor(sec / 60)))
    setSs(String(sec % 60))
  }

  return (
    <div className="space-y-4">
      <Section title="Cronômetro">
        <Timer compact />
        <p className="text-center text-xs text-white/45">O cronômetro só inicia quando você clicar em Iniciar.</p>
      </Section>

      <Section title="Definir tempo">
        <div className="flex items-end gap-2">
          <label className="flex-1">
            <span className="mb-1 block text-xs font-semibold text-white/60">Minutos</span>
            <input data-testid="timer-mm" type="number" min={0} max={99} className="field digital text-center text-xl" value={mm} onChange={(e) => setMm(e.target.value)} />
          </label>
          <span className="digital pb-2 text-2xl">:</span>
          <label className="flex-1">
            <span className="mb-1 block text-xs font-semibold text-white/60">Segundos</span>
            <input data-testid="timer-ss" type="number" min={0} max={59} className="field digital text-center text-xl" value={ss} onChange={(e) => setSs(e.target.value)} />
          </label>
          <Btn variant="primary" className="h-[46px]" testId="timer-apply" onClick={() => apply((Number(mm) || 0) * 60 + Math.min(59, Number(ss) || 0))}>
            Aplicar
          </Btn>
        </div>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 5, 10, 15].map((m) => (
            <Btn key={m} onClick={() => apply(m * 60)} className={timer.durationSec === m * 60 ? 'ring-2 ring-accent' : ''}>
              {m} min
            </Btn>
          ))}
        </div>
        <p className="text-xs text-white/45">Aplicar um novo tempo reinicia o cronômetro.</p>
      </Section>

      <Section title="Mensagem de incentivo">
        <TextField label="Texto exibido junto ao cronômetro" value={message} multiline onChange={(v) => actions.update('texts', { message: v })} testId="text-message-timer" />
      </Section>
    </div>
  )
}

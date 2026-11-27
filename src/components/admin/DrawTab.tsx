import { actions, getSpinPhase, useStore } from '../../store/store'
import { useNow } from '../../hooks/useNow'
import { REVEAL_DELAY } from '../WinnerOverlay'
import { Btn, Section, Slider } from '../ui'

export default function DrawTab({ onSpin }: { onSpin: () => void }) {
  const state = useStore((s) => s)
  const now = useNow(!!state.spin && !state.winnerDismissed, 250)
  const phase = getSpinPhase(state, now)
  const revealed = phase === 'revealed' && state.spin && now >= state.spin.startedAt + state.spin.durationMs + REVEAL_DELAY
  const last = state.history.find((h) => h.at + REVEAL_DELAY <= now)

  return (
    <div className="space-y-4">
      <Section title="Controle do sorteio">
        <div className="rounded-xl bg-black/30 p-4 text-center">
          <div className="text-xs font-bold uppercase tracking-widest text-white/50">Status</div>
          <div className="mt-1 text-lg font-black" data-testid="draw-status">
            {phase === 'spinning' ? '🎡 Girando…' : revealed ? `🏆 ${state.spin!.winnerName}` : phase === 'revealed' ? '⏳ Revelando…' : state.participants.length < 2 ? 'Aguardando participantes' : 'Pronto para girar'}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Btn variant="primary" className="py-3 text-base" onClick={onSpin} disabled={phase === 'spinning' || state.participants.length < 2} testId="admin-spin">
            🎡 {phase === 'revealed' ? 'Girar novamente' : 'Girar roleta'}
          </Btn>
          <Btn className="py-3" onClick={actions.dismissWinner} disabled={phase !== 'revealed'} testId="admin-dismiss">
            Fechar resultado
          </Btn>
        </div>
      </Section>

      <Section title="Ganhador na próxima rodada">
        <div className="grid grid-cols-2 gap-2" role="radiogroup">
          {[
            { v: true, t: 'Remover ganhador', d: 'Sai da roleta após o sorteio' },
            { v: false, t: 'Manter na lista', d: 'Pode ganhar de novo' },
          ].map((o) => (
            <button
              key={String(o.v)}
              type="button"
              role="radio"
              aria-checked={state.removeWinner === o.v}
              data-testid={o.v ? 'opt-remove-winner' : 'opt-keep-winner'}
              onClick={() => actions.setRemoveWinner(o.v)}
              className={`rounded-xl border p-3 text-left transition ${state.removeWinner === o.v ? 'border-accent bg-accent/15' : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'}`}
            >
              <div className="text-sm font-black">{o.t}</div>
              <div className="text-xs text-white/55">{o.d}</div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Animação">
        <Slider
          label="Duração do giro"
          min={5}
          max={20}
          step={1}
          value={state.spinDurationSec}
          onChange={actions.setSpinDuration}
          format={(v) => `${v} s`}
          testId="spin-duration"
        />
      </Section>

      <Section title="Imparcialidade">
        <p className="text-xs leading-relaxed text-white/60">
          O vencedor é escolhido com <b>crypto.getRandomValues</b> (gerador criptográfico do navegador) com amostragem por rejeição — cada participante tem
          exatamente a mesma chance. Em seguida, a rotação final é calculada para que o ponteiro pare dentro da fatia do vencedor, e o sistema confere que a
          posição final corresponde ao nome sorteado.
        </p>
      </Section>

      {last && (
        <Section title="Último resultado">
          <div className="text-xl font-black">{last.name}</div>
          <div className="text-xs text-white/50">{new Date(last.at).toLocaleString('pt-BR')}</div>
        </Section>
      )}
    </div>
  )
}

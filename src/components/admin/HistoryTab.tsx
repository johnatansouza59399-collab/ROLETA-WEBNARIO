import { actions, useStore } from '../../store/store'
import { useNow } from '../../hooks/useNow'
import { REVEAL_DELAY } from '../WinnerOverlay'
import { Btn, Section, confirmDialog, toast } from '../ui'

function downloadCsv(rows: string[][], filename: string) {
  const csv = '﻿' + rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(';')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function HistoryTab() {
  const history = useStore((s) => s.history)
  const spinning = useStore((s) => !!s.spin && !s.winnerDismissed)
  const now = useNow(spinning, 500)
  // não revela o resultado no painel antes da animação terminar
  const visible = history.filter((h) => h.at + REVEAL_DELAY <= now)

  return (
    <div className="space-y-4">
      <Section
        title={`Histórico de sorteios (${visible.length})`}
        right={
          <div className="flex gap-2">
            <Btn
              className="px-2 py-1 text-xs"
              disabled={!visible.length}
              onClick={() =>
                downloadCsv(
                  [['#', 'Ganhador', 'Data', 'Horário', 'Participantes na rodada'], ...visible.map((h, i) => {
                    const d = new Date(h.at)
                    return [String(visible.length - i), h.name, d.toLocaleDateString('pt-BR'), d.toLocaleTimeString('pt-BR'), String(h.totalParticipants)]
                  })],
                  `historico-sorteios-${new Date().toISOString().slice(0, 10)}.csv`,
                )
              }
            >
              ⬇ CSV
            </Btn>
            <Btn
              variant="danger"
              className="px-2 py-1 text-xs"
              disabled={!history.length}
              onClick={async () => {
                if (await confirmDialog({ title: 'Apagar histórico?', message: 'Todos os registros de sorteios serão apagados.', confirmText: 'Apagar', danger: true })) {
                  actions.clearHistory()
                  toast('Histórico apagado')
                }
              }}
            >
              Limpar
            </Btn>
          </div>
        }
      >
        {visible.length === 0 ? (
          <p className="py-6 text-center text-sm text-white/45">Nenhum sorteio realizado ainda.</p>
        ) : (
          <ol className="scroll-thin max-h-[65vh] space-y-1.5 overflow-y-auto pr-1" data-testid="history-list">
            {visible.map((h, i) => {
              const d = new Date(h.at)
              return (
                <li key={h.id} className="flex items-center gap-3 rounded-lg bg-white/[0.05] px-3 py-2" data-testid="history-item">
                  <span className="digital w-8 shrink-0 text-center text-sm font-black text-accent">{visible.length - i}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-black">{h.name}</div>
                    <div className="text-xs text-white/50">
                      {d.toLocaleDateString('pt-BR')} às {d.toLocaleTimeString('pt-BR')} · {h.totalParticipants} participantes
                    </div>
                  </div>
                  {i === 0 && <span className="rounded bg-accent/20 px-2 py-0.5 text-[10px] font-black uppercase text-accent">Último</span>}
                </li>
              )
            })}
          </ol>
        )}
      </Section>
    </div>
  )
}

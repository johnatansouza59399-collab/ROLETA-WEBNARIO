import { useRef } from 'react'
import { actions, getState, setState, getSaveError, useStore } from '../../store/store'
import { DEFAULT_STATE } from '../../store/defaults'
import { audioDb } from '../../lib/audioDb'
import { Btn, Section, confirmDialog, toast } from '../ui'
import type { AppState } from '../../store/types'

export default function SystemTab({ onOpenControlWindow }: { onOpenControlWindow?: () => void }) {
  const removed = useStore((s) => s.removed.length)
  const historyCount = useStore((s) => s.history.length)
  const fileRef = useRef<HTMLInputElement>(null)
  const saveError = getSaveError()

  return (
    <div className="space-y-4">
      {onOpenControlWindow && (
        <Section title="Controle em outra janela">
          <p className="text-xs text-white/55">
            Abra o painel em uma janela separada (ex.: no segundo monitor) e compartilhe apenas a janela da roleta no Zoom/Meet. Tudo fica sincronizado.
          </p>
          <Btn variant="soft" onClick={onOpenControlWindow} testId="open-control-window">🗗 Abrir painel em nova janela</Btn>
        </Section>
      )}

      <Section title="Atalhos de teclado (tela da roleta)">
        <ul className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {[
            ['Espaço', 'Girar a roleta / girar novamente'],
            ['Enter', 'Fechar a tela do vencedor'],
            ['T', 'Iniciar / pausar o cronômetro'],
            ['R', 'Reiniciar o cronômetro'],
            ['P', 'Modo apresentação'],
            ['F', 'Tela cheia'],
            ['A', 'Abrir / fechar o painel'],
            ['M', 'Ligar / desligar sons'],
            ['Esc', 'Sair do modo apresentação'],
          ].map(([k, d]) => (
            <li key={k} className="contents">
              <kbd className="rounded bg-white/10 px-2 py-0.5 text-center font-mono text-xs font-bold">{k}</kbd>
              <span className="text-white/70">{d}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Backup">
        <div className="flex flex-wrap gap-2">
          <Btn
            onClick={() => {
              const url = URL.createObjectURL(new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' }))
              const a = document.createElement('a')
              a.href = url
              a.download = `roleta-backup-${new Date().toISOString().slice(0, 10)}.json`
              a.click()
              setTimeout(() => URL.revokeObjectURL(url), 1000)
            }}
          >
            ⬇ Exportar backup
          </Btn>
          <Btn onClick={() => fileRef.current?.click()}>⬆ Restaurar backup</Btn>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                const data = JSON.parse(await f.text()) as Partial<AppState>
                if (!Array.isArray(data.participants)) throw new Error()
                if (!(await confirmDialog({ title: 'Restaurar backup?', message: 'Os dados atuais serão substituídos pelos do arquivo.', confirmText: 'Restaurar' }))) return
                setState(() => ({ ...structuredClone(DEFAULT_STATE), ...data, spin: null, winnerDismissed: true, version: 1 }) as AppState)
                toast('Backup restaurado')
              } catch {
                toast('Arquivo de backup inválido', 'error')
              }
            }}
          />
        </div>
        <p className="text-xs text-white/45">Os dados ficam salvos automaticamente neste navegador. Use o backup para levar para outro computador.</p>
        {saveError && <p className="text-xs text-red-300">Erro ao salvar: {saveError}</p>}
      </Section>

      <Section title="Reiniciar">
        <div className="space-y-3">
          <div>
            <Btn
              variant="soft"
              testId="reset-campaign"
              onClick={async () => {
                if (
                  await confirmDialog({
                    title: 'Reiniciar campanha?',
                    message: `• Apaga o histórico (${historyCount} sorteio(s))\n• Devolve ${removed} ganhador(es) removido(s) à lista\n• Zera o cronômetro\n\nParticipantes, textos, cores e sons são mantidos.`,
                    confirmText: 'Reiniciar campanha',
                  })
                ) {
                  actions.resetCampaign()
                  toast('Campanha reiniciada')
                }
              }}
            >
              ↺ Reiniciar campanha
            </Btn>
          </div>
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
            <div className="text-sm font-black text-red-200">Reinicialização geral</div>
            <p className="mt-1 text-xs text-red-100/70">Apaga TODOS os dados: participantes, histórico, textos, cores, sons enviados e configurações.</p>
            <Btn
              variant="danger"
              className="mt-2"
              testId="factory-reset"
              onClick={async () => {
                if (
                  await confirmDialog({
                    title: '⚠ Apagar todos os dados?',
                    message: 'Esta ação não pode ser desfeita. Participantes, histórico e todas as personalizações serão apagados.',
                    confirmText: 'Sim, apagar tudo',
                    danger: true,
                  })
                ) {
                  const a = getState().audio
                  for (const ref of [a.customSpin, a.customWin]) if (ref) await audioDb.del(ref.id).catch(() => {})
                  actions.factoryReset()
                  toast('Todos os dados foram apagados')
                }
              }}
            >
              Apagar tudo
            </Btn>
          </div>
        </div>
      </Section>
    </div>
  )
}

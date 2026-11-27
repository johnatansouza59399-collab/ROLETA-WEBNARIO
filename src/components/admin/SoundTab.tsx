import { useRef } from 'react'
import { actions, useStore } from '../../store/store'
import { audio } from '../../lib/audioEngine'
import { audioDb } from '../../lib/audioDb'
import { uid } from '../../lib/random'
import { Btn, Section, Slider, Toggle, toast } from '../ui'
import type { CustomAudioRef } from '../../store/types'

function CustomAudio({ kind, label, current }: { kind: 'customSpin' | 'customWin'; label: string; current: CustomAudioRef | null }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="rounded-lg bg-black/25 p-3">
      <div className="text-sm font-bold">{label}</div>
      <div className="mt-1 truncate text-xs text-white/55">{current ? `🎵 ${current.name}` : 'Usando o som original sintetizado do aplicativo'}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Btn onClick={() => ref.current?.click()} testId={`upload-${kind}`}>Enviar MP3 / WAV</Btn>
        {current && (
          <Btn
            variant="danger"
            onClick={async () => {
              await audioDb.del(current.id).catch(() => {})
              actions.update('audio', { [kind]: null })
              toast('Som original restaurado')
            }}
          >
            Remover
          </Btn>
        )}
      </div>
      <input
        ref={ref}
        type="file"
        accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/ogg,audio/*,.mp3,.wav,.ogg,.m4a"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          if (f.size > 25 * 1024 * 1024) return toast('Arquivo muito grande (máx. 25 MB)', 'error')
          try {
            await audio.validateFile(f)
            const id = uid()
            await audioDb.put(id, f)
            if (current) await audioDb.del(current.id).catch(() => {})
            actions.update('audio', { [kind]: { id, name: f.name } })
            toast('Áudio carregado com sucesso')
          } catch {
            toast('Não foi possível ler este arquivo de áudio', 'error')
          }
        }}
      />
    </div>
  )
}

export default function SoundTab() {
  const a = useStore((s) => s.audio)
  const set = (patch: Partial<typeof a>) => actions.update('audio', patch)

  return (
    <div className="space-y-4">
      <Section title="Áudio">
        <Toggle label="Sons ativados" checked={a.enabled} onChange={(v) => set({ enabled: v })} testId="toggle-sound" />
        <Slider label="Volume geral" value={a.master} onChange={(v) => set({ master: v })} testId="vol-master" />
        <Slider label="Roleta (giro e cliques)" value={a.spin} onChange={(v) => set({ spin: v })} testId="vol-spin" />
        <Slider label="Comemoração do vencedor" value={a.win} onChange={(v) => set({ win: v })} testId="vol-win" />
        <Slider label="Alertas do cronômetro" value={a.alerts} onChange={(v) => set({ alerts: v })} testId="vol-alerts" />
      </Section>

      <Section title="Testar efeitos">
        <div className="grid grid-cols-2 gap-2">
          <Btn onClick={() => audio.testSpin()} testId="test-spin">🎡 Giro completo</Btn>
          <Btn onClick={() => audio.testTick()} testId="test-tick">🔘 Clique</Btn>
          <Btn onClick={() => audio.playWin()} testId="test-win">🏆 Vitória</Btn>
          <Btn onClick={() => audio.alertMinute()} testId="test-minute">⏱ Alerta 1 min</Btn>
          <Btn onClick={() => audio.alertZero()} className="col-span-2" testId="test-zero">🚨 Alerta tempo esgotado</Btn>
        </div>
        {!a.enabled && <p className="text-xs text-amber-300">Os sons estão desativados — ative acima para ouvir.</p>}
      </Section>

      <Section title="Seus próprios sons">
        <CustomAudio kind="customSpin" label="Trilha do giro (toca em loop enquanto a roleta gira)" current={a.customSpin} />
        <Toggle
          label="Manter cliques da roleta junto com a trilha"
          hint="Os cliques continuam sincronizados com as divisões."
          checked={a.ticksWithCustom}
          onChange={(v) => set({ ticksWithCustom: v })}
        />
        <CustomAudio kind="customWin" label="Som do vencedor" current={a.customWin} />
        <p className="text-xs leading-relaxed text-white/50">
          A trilha padrão é uma composição original, no clima de suspense das roletas de programas de auditório. Se você tiver autorização para usar uma gravação
          (por exemplo, o tema da roleta do Bom Dia &amp; Companhia, cujos direitos pertencem ao SBT), envie o arquivo aqui. Os arquivos ficam salvos apenas neste
          navegador.
        </p>
      </Section>
    </div>
  )
}

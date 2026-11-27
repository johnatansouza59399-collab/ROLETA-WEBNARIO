import { actions, useStore } from '../../store/store'
import { DEFAULT_STATE } from '../../store/defaults'
import { Btn, Section, TextField } from '../ui'
import type { TextSettings } from '../../store/types'

const FIELDS: { key: keyof TextSettings; label: string; multiline?: boolean }[] = [
  { key: 'campaign', label: 'Nome da campanha (selo superior)' },
  { key: 'title', label: 'Título principal' },
  { key: 'subtitle', label: 'Subtítulo' },
  { key: 'message', label: 'Mensagem de incentivo', multiline: true },
  { key: 'cta', label: 'Texto do botão de sorteio' },
  { key: 'winnerTitle', label: 'Título da tela do vencedor' },
  { key: 'winnerMessage', label: 'Mensagem do vencedor', multiline: true },
  { key: 'idleWinnerLabel', label: 'Rótulo do último ganhador' },
]

export default function TextsTab() {
  const texts = useStore((s) => s.texts)
  return (
    <div className="space-y-4">
      <Section title="Textos da apresentação" right={<Btn className="px-2 py-1 text-xs" onClick={() => actions.update('texts', DEFAULT_STATE.texts)}>Restaurar padrão</Btn>}>
        {FIELDS.map((f) => (
          <TextField
            key={f.key}
            label={f.label}
            value={texts[f.key]}
            multiline={f.multiline}
            testId={`text-${f.key}`}
            onChange={(v) => actions.update('texts', { [f.key]: v } as Partial<TextSettings>)}
          />
        ))}
      </Section>
    </div>
  )
}

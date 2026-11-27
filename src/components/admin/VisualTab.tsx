import { useRef } from 'react'
import { actions, useStore } from '../../store/store'
import { THEME_PRESETS, presetToTheme } from '../../store/defaults'
import { Btn, Section, Toggle, toast } from '../ui'
import type { ThemeSettings } from '../../store/types'

/** Reduz a imagem para no máx. 512px e devolve um data URL (cabe no localStorage). */
async function fileToSmallDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = rej
      i.src = url
    })
    const max = 512
    const k = Math.min(1, max / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * k)
    c.height = Math.round(img.height * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}

const COLOR_FIELDS: { key: keyof ThemeSettings; label: string }[] = [
  { key: 'primary', label: 'Cor principal' },
  { key: 'secondary', label: 'Cor secundária' },
  { key: 'accent', label: 'Cor de destaque (luzes)' },
  { key: 'background', label: 'Fundo' },
]

export default function VisualTab() {
  const theme = useStore((s) => s.theme)
  const fileRef = useRef<HTMLInputElement>(null)

  return (
    <div className="space-y-4">
      <Section title="Identidade visual">
        <p className="text-xs text-white/55">
          Escolha um tema pronto ou ajuste as cores para combinar com a identidade do seu programa. Dica: envie o logotipo abaixo e use as cores dele.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {THEME_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              data-testid={`preset-${p.id}`}
              onClick={() => actions.update('theme', presetToTheme(p))}
              className={`rounded-xl border p-2 text-left transition ${theme.presetId === p.id ? 'border-accent ring-2 ring-accent/50' : 'border-white/10 hover:border-white/30'}`}
              style={{ background: p.background }}
            >
              <div className="flex gap-1">
                {[p.primary, p.secondary, p.accent].map((c) => (
                  <span key={c} className="h-5 flex-1 rounded" style={{ background: c }} />
                ))}
              </div>
              <div className="mt-1.5 text-xs font-bold">{p.label}</div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Cores personalizadas">
        <div className="grid grid-cols-2 gap-3">
          {COLOR_FIELDS.map((f) => (
            <label key={f.key} className="flex items-center gap-2">
              <input
                type="color"
                data-testid={`color-${f.key}`}
                value={theme[f.key] as string}
                onChange={(e) => actions.update('theme', { [f.key]: e.target.value, presetId: 'custom' } as Partial<ThemeSettings>)}
              />
              <span className="text-xs font-semibold">{f.label}</span>
            </label>
          ))}
        </div>
      </Section>

      <Section title="Logotipo">
        <div className="flex items-center gap-3">
          <div className="flex h-16 w-28 items-center justify-center rounded-lg border border-dashed border-white/20 bg-black/30">
            {theme.logoDataUrl ? <img src={theme.logoDataUrl} alt="Logotipo" className="max-h-14 max-w-24 object-contain" /> : <span className="text-xs text-white/40">sem logo</span>}
          </div>
          <div className="flex flex-col gap-2">
            <Btn onClick={() => fileRef.current?.click()}>Enviar logotipo</Btn>
            {theme.logoDataUrl && (
              <Btn variant="danger" onClick={() => actions.update('theme', { logoDataUrl: null })}>
                Remover
              </Btn>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                actions.update('theme', { logoDataUrl: await fileToSmallDataUrl(f), showLogo: true })
                toast('Logotipo atualizado')
              } catch {
                toast('Imagem inválida', 'error')
              }
            }}
          />
        </div>
        <Toggle label="Exibir logotipo na apresentação" checked={theme.showLogo} onChange={(v) => actions.update('theme', { showLogo: v })} />
      </Section>
    </div>
  )
}

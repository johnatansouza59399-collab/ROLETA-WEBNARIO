import { useMemo, useRef, useState } from 'react'
import { actions, useStore } from '../../store/store'
import { normalizeName, parseNames } from '../../lib/participants'
import { Btn, Section, Toggle, confirmDialog, toast } from '../ui'

function reportAdd(r: { added: number; skipped: number }) {
  if (r.added === 0 && r.skipped === 0) return toast('Nenhum nome encontrado.', 'warn')
  const parts = [`${r.added} participante${r.added === 1 ? '' : 's'} adicionado${r.added === 1 ? '' : 's'}`]
  if (r.skipped) parts.push(`${r.skipped} duplicado${r.skipped === 1 ? '' : 's'} ignorado${r.skipped === 1 ? '' : 's'}`)
  toast(parts.join(' · '), r.added ? 'ok' : 'warn')
}

export default function ParticipantsTab({ locked }: { locked: boolean }) {
  const participants = useStore((s) => s.participants)
  const removed = useStore((s) => s.removed)
  const allowDuplicates = useStore((s) => s.allowDuplicates)
  const [name, setName] = useState('')
  const [bulk, setBulk] = useState('')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    const q = normalizeName(query)
    return q ? participants.filter((p) => normalizeName(p.name).includes(q)) : participants
  }, [participants, query])

  const addOne = () => {
    if (!name.trim()) return
    const r = actions.addNames([name])
    if (r.added) setName('')
    reportAdd(r)
  }

  const addBulk = () => {
    const names = parseNames(bulk)
    const r = actions.addNames(names)
    if (r.added || r.skipped) setBulk('')
    reportAdd(r)
  }

  const importFile = async (file: File) => {
    try {
      const text = await file.text()
      const kind = /\.csv$/i.test(file.name) || file.type.includes('csv') ? 'csv' : 'text'
      reportAdd(actions.addNames(parseNames(text, kind)))
    } catch {
      toast('Não foi possível ler o arquivo.', 'error')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const saveEdit = () => {
    if (!editing) return
    const r = actions.renameParticipant(editing.id, editing.value)
    if (!r.ok) return toast(r.reason!, 'error')
    setEditing(null)
  }

  return (
    <div className="space-y-4">
      {locked && <div className="rounded-lg bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300">A roleta está girando — as alterações valem para a próxima rodada.</div>}

      <div className="flex items-center justify-between rounded-xl border border-accent/30 bg-accent/10 px-4 py-3">
        <span className="text-sm font-semibold text-white/80">Total de participantes</span>
        <span className="digital text-3xl font-black text-accent" data-testid="participant-count">{participants.length}</span>
      </div>

      <Section title="Adicionar participante">
        <div className="flex gap-2">
          <input
            data-testid="add-name-input"
            className="field"
            placeholder="Nome do participante"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addOne()}
          />
          <Btn variant="primary" onClick={addOne} testId="add-name-btn">Adicionar</Btn>
        </div>
      </Section>

      <Section title="Colar lista de nomes">
        <textarea
          data-testid="bulk-input"
          className="field min-h-28 resize-y font-mono text-sm"
          placeholder={'Um nome por linha\nMaria Silva\nJoão Souza\n…'}
          value={bulk}
          onChange={(e) => setBulk(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Btn variant="primary" onClick={addBulk} disabled={!bulk.trim()} testId="bulk-add-btn">
            Adicionar lista ({parseNames(bulk).length})
          </Btn>
          <Btn onClick={() => fileRef.current?.click()} testId="import-btn">📄 Importar CSV / TXT</Btn>
          <input
            ref={fileRef}
            data-testid="import-file"
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])}
          />
        </div>
        <p className="text-xs text-white/45">CSV: usa a coluna “nome” se existir, senão a primeira coluna. TXT: um nome por linha.</p>
      </Section>

      <Section title="Regras e ações">
        <Toggle
          label="Permitir nomes duplicados"
          hint="Desligado: nomes iguais (ignorando acentos e maiúsculas) são bloqueados."
          checked={allowDuplicates}
          onChange={actions.setAllowDuplicates}
          testId="toggle-duplicates"
        />
        <div className="flex flex-wrap gap-2">
          <Btn onClick={() => (actions.shuffleParticipants(), toast('Participantes embaralhados'))} disabled={participants.length < 2} testId="shuffle-btn">
            🔀 Embaralhar
          </Btn>
          <Btn
            onClick={() => {
              const n = actions.removeDuplicates()
              toast(n ? `${n} duplicado(s) removido(s)` : 'Nenhum duplicado encontrado', n ? 'ok' : 'warn')
            }}
            disabled={participants.length < 2}
          >
            Remover duplicados
          </Btn>
          {removed.length > 0 && (
            <Btn variant="soft" onClick={() => (actions.restoreRemoved(), toast('Ganhadores devolvidos à lista'))} testId="restore-btn">
              ↩ Devolver {removed.length} ganhador(es)
            </Btn>
          )}
          <Btn
            variant="danger"
            disabled={participants.length === 0}
            testId="clear-btn"
            onClick={async () => {
              if (await confirmDialog({ title: 'Limpar lista?', message: `Todos os ${participants.length} participantes serão removidos.`, confirmText: 'Limpar lista', danger: true })) {
                actions.clearParticipants()
                toast('Lista limpa')
              }
            }}
          >
            🗑 Limpar lista
          </Btn>
        </div>
      </Section>

      <Section title={`Lista (${participants.length})`}>
        {participants.length > 8 && <input className="field" placeholder="Buscar participante…" value={query} onChange={(e) => setQuery(e.target.value)} />}
        {participants.length === 0 ? (
          <p className="py-6 text-center text-sm text-white/45">Nenhum participante cadastrado ainda.</p>
        ) : (
          <ul className="scroll-thin max-h-[42vh] space-y-1 overflow-y-auto pr-1" data-testid="participant-list">
            {filtered.map((p) => {
              const idx = participants.indexOf(p)
              return (
                <li key={p.id} className="group flex items-center gap-2 rounded-lg bg-white/[0.04] px-2 py-1.5 hover:bg-white/[0.08]">
                  <span className="w-8 shrink-0 text-right text-xs tabular-nums text-white/40">{idx + 1}</span>
                  {editing?.id === p.id ? (
                    <>
                      <input
                        autoFocus
                        data-testid="edit-input"
                        className="field py-1"
                        value={editing.value}
                        maxLength={80}
                        onChange={(e) => setEditing({ id: p.id, value: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit()
                          if (e.key === 'Escape') {
                            e.stopPropagation()
                            setEditing(null)
                          }
                        }}
                      />
                      <Btn variant="primary" className="px-2 py-1" onClick={saveEdit} testId="edit-save">✓</Btn>
                      <Btn className="px-2 py-1" onClick={() => setEditing(null)}>✕</Btn>
                    </>
                  ) : (
                    <>
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold" data-testid="participant-name">{p.name}</span>
                      <button
                        type="button"
                        title="Editar"
                        aria-label={`Editar ${p.name}`}
                        data-testid="edit-btn"
                        onClick={() => setEditing({ id: p.id, value: p.name })}
                        className="rounded px-2 py-1 text-xs text-white/60 hover:bg-white/10 hover:text-white"
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        title="Excluir"
                        aria-label={`Excluir ${p.name}`}
                        data-testid="delete-btn"
                        onClick={() => actions.removeParticipant(p.id)}
                        className="rounded px-2 py-1 text-xs text-red-300/70 hover:bg-red-500/20 hover:text-red-200"
                      >
                        🗑
                      </button>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Section>
    </div>
  )
}

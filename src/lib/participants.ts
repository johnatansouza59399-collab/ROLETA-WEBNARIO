export interface Participant {
  id: string
  name: string
}

/** Normaliza para comparação de duplicatas: sem acentos, minúsculo, espaços únicos. */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, 80)
}

const HEADER_WORDS = new Set(['nome', 'nomes', 'name', 'names', 'participante', 'participantes', 'aluno', 'alunos', 'cliente', 'clientes'])

/** Divide um CSV em linhas/colunas respeitando aspas. */
function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"'
        i++
      } else quoted = !quoted
    } else if (ch === sep && !quoted) {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out
}

/**
 * Converte texto colado ou conteúdo de arquivo em lista de nomes.
 * - TXT / colagem: um nome por linha (também aceita ; ou , quando há uma única linha)
 * - CSV: usa a coluna "nome" se houver cabeçalho; senão, a primeira coluna
 */
export function parseNames(text: string, kind: 'text' | 'csv' = 'text'): string[] {
  const raw = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const lines = raw.split('\n').filter((l) => l.trim() !== '')
  if (lines.length === 0) return []

  if (kind === 'csv') {
    const first = lines[0]
    const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : first.includes('\t') ? '\t' : ','
    const rows = lines.map((l) => splitCsvLine(l, sep).map((c) => c.trim()))
    let col = 0
    let start = 0
    const headerIdx = rows[0].findIndex((c) => HEADER_WORDS.has(normalizeName(c)))
    if (headerIdx >= 0) {
      col = headerIdx
      start = 1
    }
    return rows.slice(start).map((r) => cleanName(r[col] ?? '')).filter(Boolean)
  }

  let items: string[]
  if (lines.length === 1 && /[;,]/.test(lines[0])) items = lines[0].split(/[;,]/)
  else items = lines
  const names = items.map(cleanName).filter(Boolean)
  if (names.length > 1 && HEADER_WORDS.has(normalizeName(names[0]))) names.shift()
  return names
}

/** Adiciona nomes respeitando a regra de duplicatas. Retorna quantos foram adicionados/ignorados. */
export function mergeNames(
  existing: Participant[],
  names: string[],
  allowDuplicates: boolean,
  makeId: () => string,
): { list: Participant[]; added: number; skipped: number } {
  const seen = new Set(existing.map((p) => normalizeName(p.name)))
  const list = existing.slice()
  let added = 0
  let skipped = 0
  for (const n of names) {
    const name = cleanName(n)
    if (!name) continue
    const key = normalizeName(name)
    if (!allowDuplicates && seen.has(key)) {
      skipped++
      continue
    }
    seen.add(key)
    list.push({ id: makeId(), name })
    added++
  }
  return { list, added, skipped }
}

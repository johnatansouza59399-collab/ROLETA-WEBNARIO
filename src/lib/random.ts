/**
 * Sorteio imparcial baseado em crypto.getRandomValues (CSPRNG do navegador).
 * Usa amostragem por rejeição para eliminar o viés do operador módulo.
 */
export function secureRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error('maxExclusive deve ser um inteiro positivo')
  }
  if (maxExclusive === 1) return 0
  const range = 0x1_0000_0000 // 2^32
  const limit = range - (range % maxExclusive)
  const buf = new Uint32Array(1)
  // Repete até cair em uma faixa sem viés
  for (;;) {
    crypto.getRandomValues(buf)
    if (buf[0] < limit) return buf[0] % maxExclusive
  }
}

/** Número real uniforme em [0, 1) com 32 bits de entropia criptográfica. */
export function secureRandomFloat(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0] / 0x1_0000_0000
}

/** Fisher–Yates com fonte criptográfica. Não altera o array original. */
export function secureShuffle<T>(items: readonly T[]): T[] {
  const arr = items.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export function uid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = new Uint8Array(16)
  crypto.getRandomValues(b)
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
}

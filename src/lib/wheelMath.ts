/**
 * Matemática da roleta.
 *
 * Convenção: o segmento i ocupa, no referencial da própria roleta, o arco
 * [i*s, (i+1)*s) graus, medido em sentido horário a partir do topo (12h),
 * onde s = 360/n. A roleta gira em sentido horário por `rotation` graus.
 * O ponteiro fica fixo no topo, então o ponto da roleta sob o ponteiro é o
 * ângulo local  (-rotation mod 360).
 */

export const mod = (a: number, n: number) => ((a % n) + n) % n

export function segmentAngle(count: number) {
  return 360 / count
}

/** Índice do segmento que está sob o ponteiro para uma rotação dada. */
export function indexAtPointer(rotation: number, count: number): number {
  if (count <= 0) return -1
  const local = mod(-rotation, 360)
  return Math.min(count - 1, Math.floor(local / segmentAngle(count)))
}

/**
 * Calcula a rotação final (absoluta) para que a roleta pare exatamente no
 * segmento `index`, numa posição `offset` (0..1) dentro do segmento.
 */
export function targetRotation(
  currentRotation: number,
  index: number,
  count: number,
  offset: number,
  extraTurns: number,
): number {
  const s = segmentAngle(count)
  const local = (index + offset) * s
  const desired = mod(-local, 360)
  const delta = mod(desired - mod(currentRotation, 360), 360)
  return currentRotation + extraTurns * 360 + delta
}

/**
 * Perfil de movimento com velocidade contínua:
 *  - fase 1 (aceleração): velocidade sobe linearmente de 0 até vmax
 *  - fase 2 (desaceleração): v = vmax * (1-u)^p   (u de 0 a 1)
 * Retorna a fração (0..1) do deslocamento total para o tempo t (ms).
 */
export interface SpinProfile {
  accelMs: number
  decelMs: number
  power: number
}

export function profileFor(durationMs: number): SpinProfile {
  const accelMs = Math.min(1400, Math.max(600, durationMs * 0.13))
  return { accelMs, decelMs: Math.max(1000, durationMs - accelMs), power: 3 }
}

export function progressAt(t: number, p: SpinProfile): number {
  const { accelMs: ta, decelMs: td, power } = p
  const total = ta / 2 + td / (power + 1)
  if (t <= 0) return 0
  if (t < ta) {
    // ∫ (t/ta) dt = t²/(2 ta)
    return (t * t) / (2 * ta) / total
  }
  const u = Math.min(1, (t - ta) / td)
  const phase2 = (td * (1 - Math.pow(1 - u, power + 1))) / (power + 1)
  return (ta / 2 + phase2) / total
}

/** Velocidade normalizada (0..1) — usada para sincronizar som e luzes. */
export function velocityAt(t: number, p: SpinProfile): number {
  const { accelMs: ta, decelMs: td, power } = p
  if (t <= 0) return 0
  if (t < ta) return t / ta
  const u = Math.min(1, (t - ta) / td)
  return Math.pow(1 - u, power)
}

export function totalDuration(p: SpinProfile) {
  return p.accelMs + p.decelMs
}

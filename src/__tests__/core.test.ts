import { describe, expect, it } from 'vitest'
import { indexAtPointer, mod, profileFor, progressAt, targetRotation, velocityAt, totalDuration } from '../lib/wheelMath'
import { secureRandomInt, secureShuffle } from '../lib/random'
import { mergeNames, parseNames } from '../lib/participants'

describe('wheelMath', () => {
  it('ponteiro para exatamente no segmento sorteado (milhares de casos)', () => {
    for (let k = 0; k < 20000; k++) {
      const n = 2 + secureRandomInt(300)
      const idx = secureRandomInt(n)
      const cur = (Math.random() - 0.5) * 100000
      const offset = 0.18 + Math.random() * 0.64
      const turns = 4 + secureRandomInt(15)
      const to = targetRotation(cur, idx, n, offset, turns)
      expect(indexAtPointer(to, n)).toBe(idx)
      expect(to - cur).toBeGreaterThanOrEqual(turns * 360)
      expect(to - cur).toBeLessThan((turns + 1) * 360)
    }
  })
  it('índice no repouso', () => {
    expect(indexAtPointer(0, 4)).toBe(0)
    expect(indexAtPointer(-91, 4)).toBe(1)
    expect(indexAtPointer(10, 4)).toBe(3)
    expect(mod(-10, 360)).toBe(350)
  })
  it('perfil de movimento é contínuo, monotônico e termina em 1', () => {
    const p = profileFor(10000)
    expect(progressAt(0, p)).toBe(0)
    expect(progressAt(totalDuration(p), p)).toBeCloseTo(1, 10)
    let prev = 0
    for (let t = 0; t <= totalDuration(p); t += 5) {
      const v = progressAt(t, p)
      expect(v).toBeGreaterThanOrEqual(prev - 1e-12)
      prev = v
    }
    // velocidade contínua na junção das fases
    expect(velocityAt(p.accelMs - 0.01, p)).toBeCloseTo(velocityAt(p.accelMs + 0.01, p), 3)
    expect(velocityAt(totalDuration(p), p)).toBe(0)
  })
})

describe('sorteio', () => {
  it('distribuição uniforme (qui-quadrado)', () => {
    const n = 10
    const N = 200000
    const counts = new Array(n).fill(0)
    for (let i = 0; i < N; i++) counts[secureRandomInt(n)]++
    const exp = N / n
    const chi = counts.reduce((a, c) => a + (c - exp) ** 2 / exp, 0)
    // gl=9, p=0.001 → 27.88
    expect(chi).toBeLessThan(27.88)
  })
  it('embaralhar mantém os elementos', () => {
    const a = Array.from({ length: 50 }, (_, i) => i)
    expect(secureShuffle(a).sort((x, y) => x - y)).toEqual(a)
  })
})

describe('participantes', () => {
  it('lista colada', () => {
    expect(parseNames('Ana\n  João  Silva \n\nMaria\r\n')).toEqual(['Ana', 'João Silva', 'Maria'])
    expect(parseNames('Ana; Bia, Caio')).toEqual(['Ana', 'Bia', 'Caio'])
    expect(parseNames('Nome\nAna\nBia')).toEqual(['Ana', 'Bia'])
  })
  it('CSV com cabeçalho e aspas', () => {
    const csv = '﻿email;Nome;cidade\na@x.com;"Silva; Ana";SP\nb@x.com;Bruno;RJ'
    expect(parseNames(csv, 'csv')).toEqual(['Silva; Ana', 'Bruno'])
    expect(parseNames('Carla,10\nDiego,20', 'csv')).toEqual(['Carla', 'Diego'])
  })
  it('duplicatas', () => {
    let i = 0
    const id = () => String(i++)
    const r = mergeNames([{ id: 'x', name: 'José' }], ['jose', 'JOSÉ ', 'Ana', 'ana'], false, id)
    expect(r.added).toBe(1)
    expect(r.skipped).toBe(3)
    const r2 = mergeNames([{ id: 'x', name: 'José' }], ['jose', 'Ana'], true, id)
    expect(r2.added).toBe(2)
  })
})

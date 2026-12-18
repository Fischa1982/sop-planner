import { describe, expect, it } from 'vitest'
import { detectConflicts, firstShortage, nextMonths, projectStock } from './plan'

describe('projectStock', () => {
  it('schreibt den Bestand fort, wenn Bestand reicht', () => {
    const r = projectStock(100, [
      { month: '2027-01-01', demand: 30, production: 0 },
      { month: '2027-02-01', demand: 30, production: 0 },
      { month: '2027-03-01', demand: 30, production: 0 },
    ])
    expect(r.map((x) => x.closingStock)).toEqual([70, 40, 10])
    expect(r.every((x) => x.status === 'ok')).toBe(true)
  })

  it('meldet einen Engpass, wenn der Bestand negativ wird', () => {
    const r = projectStock(0, [{ month: '2027-01-01', demand: 80, production: 50 }])
    expect(r[0].closingStock).toBe(-30)
    expect(r[0].status).toBe('shortage')
  })

  it('nimmt einen Rückstand in den Folgemonat mit', () => {
    const r = projectStock(0, [
      { month: '2027-01-01', demand: 80, production: 50 },
      { month: '2027-02-01', demand: 0, production: 50 },
    ])
    expect(r[1].openingStock).toBe(-30)
    expect(r[1].closingStock).toBe(20)
    expect(r[1].status).toBe('ok')
  })

  it('sortiert die Monate selbst', () => {
    const r = projectStock(10, [
      { month: '2027-02-01', demand: 5, production: 0 },
      { month: '2027-01-01', demand: 5, production: 0 },
    ])
    expect(r.map((x) => x.month)).toEqual(['2027-01-01', '2027-02-01'])
    expect(r[1].closingStock).toBe(0)
  })

  it('liefert bei leerer Eingabe eine leere Liste', () => {
    expect(projectStock(50, [])).toEqual([])
  })

    it('meldet Unterschreitung des Mindestbestands', () => {
    const r = projectStock(50, [{ month: '2027-01-01', demand: 30, production: 0 }], { min: 40, max: null })
    expect(r[0].closingStock).toBe(20)
    expect(r[0].status).toBe('below_min')
  })

  it('meldet Überbestand', () => {
    const r = projectStock(50, [{ month: '2027-01-01', demand: 0, production: 100 }], { min: 0, max: 120 })
    expect(r[0].status).toBe('overstock')
  })

  it('Rückstand hat Vorrang vor dem Mindestbestand', () => {
    const r = projectStock(0, [{ month: '2027-01-01', demand: 5, production: 0 }], { min: 40, max: null })
    expect(r[0].status).toBe('shortage')
  })

  it('kennt ohne Maximum keinen Überbestand', () => {
    const r = projectStock(0, [{ month: '2027-01-01', demand: 0, production: 100000 }])
    expect(r[0].status).toBe('ok')
  })
})

describe('nextMonths', () => {
  it('läuft über den Jahreswechsel', () => {
    expect(nextMonths(3, new Date(2026, 11, 16))).toEqual([
      '2026-12-01',
      '2027-01-01',
      '2027-02-01',
    ])
  })
})

describe('firstShortage', () => {
  it('liefert den ersten Engpassmonat oder null', () => {
    const r = projectStock(0, [
      { month: '2027-01-01', demand: 0, production: 10 },
      { month: '2027-02-01', demand: 30, production: 0 },
    ])
    expect(firstShortage(r)).toBe('2027-02-01')
    expect(firstShortage(projectStock(10, []))).toBeNull()
  })
})

describe('detectConflicts', () => {
  it('liefert keine Konflikte bei einem sauberen Plan', () => {
    const limits = { min: 0, max: null }
    const r = projectStock(100, [{ month: '2027-01-01', demand: 10, production: 0 }], limits)
    expect(detectConflicts(r, limits)).toEqual([])
  })

  it('fasst Monate pro Konfliktart zusammen und nennt die größte Abweichung', () => {
    const limits = { min: 40, max: 120 }
    const r = projectStock(
      50,
      [
        { month: '2027-01-01', demand: 30, production: 0 },
        { month: '2027-02-01', demand: 0, production: 200 },
        { month: '2027-03-01', demand: 300, production: 0 },
      ],
      limits,
    )
    expect(detectConflicts(r, limits)).toEqual([
      { kind: 'shortage', firstMonth: '2027-03-01', months: 1, worstGap: 80 },
      { kind: 'below_min', firstMonth: '2027-01-01', months: 1, worstGap: 20 },
      { kind: 'overstock', firstMonth: '2027-02-01', months: 1, worstGap: 100 },
    ])
  })
})
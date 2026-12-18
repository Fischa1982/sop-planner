export type MonthPlan = {
  month: string // immer der Monatserste, z. B. '2027-03-01'
  demand: number
  production: number
}

export type MonthResult = MonthPlan & {
  openingStock: number
  closingStock: number
  status: Status
}

export type Status = 'ok' | 'shortage' | 'below_min' | 'overstock'
export type StockLimits = { min: number; max: number | null }

function statusOf(closing: number, limits: StockLimits): Status {
  if (closing < 0) return 'shortage'
  if (closing < limits.min) return 'below_min'
  if (limits.max !== null && closing > limits.max) return 'overstock'
  return 'ok'
}

// Bestandsfortschreibung für ein Produkt.
// Endbestand = Anfangsbestand + Produktion - Nachfrage.
// Negativer Bestand gilt als Rückstand und wird in den nächsten Monat mitgenommen.
export function projectStock(openingStock: number, months: MonthPlan[], limits: StockLimits = { min: 0, max: null },): MonthResult[] {
  const sorted = [...months].sort((a, b) => a.month.localeCompare(b.month))
  const results: MonthResult[] = []
  let stock = openingStock

  for (const m of sorted) {
    const closing = stock + m.production - m.demand
    results.push({
      ...m,
      openingStock: stock,
      closingStock: closing,
      status: statusOf(closing, limits),
    })
    stock = closing
  }
  return results
}

// Die nächsten n Monate ab einem Datum als Monatserste ('YYYY-MM-01').
export function nextMonths(count: number, from: Date = new Date()): string[] {
  const result: string[] = []
  let year = from.getFullYear()
  let month = from.getMonth()
  for (let i = 0; i < count; i++) {
    result.push(`${year}-${String(month + 1).padStart(2, '0')}-01`)
    month++
    if (month > 11) {
      month = 0
      year++
    }
  }
  return result
}

export function firstShortage(results: MonthResult[]): string | null {
  return results.find((r) => r.status === 'shortage')?.month ?? null
}

export type ConflictKind = 'shortage' | 'below_min' | 'overstock'

export type Conflict = {
  kind: ConflictKind
  firstMonth: string
  months: number
  worstGap: number
}

// Fasst die Konflikte eines Produkts nach Art zusammen.
export function detectConflicts(results: MonthResult[], limits: StockLimits): Conflict[] {
  const kinds: ConflictKind[] = ['shortage', 'below_min', 'overstock']
  const out: Conflict[] = []
  for (const kind of kinds) {
    const hits = results.filter((r) => r.status === kind)
    if (hits.length === 0) continue
    const gaps = hits.map((r) => {
      if (kind === 'shortage') return -r.closingStock
      if (kind === 'below_min') return limits.min - r.closingStock
      return r.closingStock - (limits.max ?? 0)
    })
    out.push({
      kind,
      firstMonth: hits[0].month,
      months: hits.length,
      worstGap: Math.max(...gaps),
    })
  }
  return out
}
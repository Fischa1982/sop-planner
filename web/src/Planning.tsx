import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { firstShortage, nextMonths, projectStock } from './core/plan'
import type { MonthResult } from './core/plan'

type Product = {
  id: string
  number: string
  name: string
  unit: string
  opening_stock: number
  min_stock: number
  max_stock: number | null
}

const MONTHS = nextMonths(12)
const key = (productId: string, month: string, discipline: string) =>
  `${productId}|${month}|${discipline}`

const label = (month: string) =>
  new Date(month).toLocaleDateString('de-DE', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  })

const GREEN = { background: '#dcfce7', color: '#166534' }
const RED = { background: '#fecaca', color: '#991b1b' }

const STYLE: Record<MonthResult['status'], { background: string; color: string }> = {
  ok: GREEN,
  shortage: RED,
  below_min: { background: '#fed7aa', color: '#9a3412' },
  overstock: { background: '#fef08a', color: '#854d0e' },
}

const HINT: Record<MonthResult['status'], string> = {
  ok: '',
  shortage: 'Engpass ab',
  below_min: 'Unter Min ab',
  overstock: 'Über Max ab',
}

export default function Planning({ scenarioId }: { scenarioId: string }) {
  const [products, setProducts] = useState<Product[]>([])
  const [values, setValues] = useState<Record<string, number>>({})
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      setError('')
      const [prod, plan] = await Promise.all([
        supabase
          .from('products')
          .select('id, number, name, unit, opening_stock, min_stock, max_stock')
          .eq('type', 'finished_good')
          .order('number'),
        supabase
          .from('plan_entries')
          .select('product_id, month, discipline, quantity')
          .eq('scenario_id', scenarioId),
      ])
      if (prod.error) {
        setError(prod.error.message)
        return
      }
      if (plan.error) {
        setError(plan.error.message)
        return
      }
      setProducts(
        (prod.data ?? []).map((p) => ({
          ...p,
          opening_stock: Number(p.opening_stock),
          min_stock: Number(p.min_stock),
          max_stock: p.max_stock === null ? null : Number(p.max_stock),
        })),
      )
      const v: Record<string, number> = {}
      for (const e of plan.data ?? []) {
        v[key(e.product_id, e.month, e.discipline)] = Number(e.quantity)
      }
      setValues(v)
    }
    load()
  }, [scenarioId])

  const results = useMemo(() => {
    const r: Record<string, MonthResult[]> = {}
    for (const p of products) {
      r[p.id] = projectStock(
        p.opening_stock,
        MONTHS.map((m) => ({
          month: m,
          demand: values[key(p.id, m, 'demand')] ?? 0,
          production: values[key(p.id, m, 'production')] ?? 0,
        })),
        { min: p.min_stock, max: p.max_stock },
      )
    }
    return r
  }, [products, values])

  async function save(productId: string, month: string, discipline: string, quantity: number) {
    setError('')
    const { error } = await supabase.from('plan_entries').upsert(
      { scenario_id: scenarioId, product_id: productId, month, discipline, quantity },
      { onConflict: 'scenario_id,product_id,month,discipline' },
    )
    if (error) setError(error.message)
  }

  function input(productId: string, month: string, discipline: 'demand' | 'production') {
    const k = key(productId, month, discipline)
    return (
      <input
        type="number"
        min="0"
        style={{ width: 70 }}
        value={values[k] ?? ''}
        onChange={(e) => setValues({ ...values, [k]: Number(e.target.value) })}
        onBlur={(e) => {
          const n = Number(e.target.value) || 0
          if (n === 0 && values[k] === undefined) return
          save(productId, month, discipline, n)
        }}
      />
    )
  }

  const shortageCount = products.filter((p) => firstShortage(results[p.id] ?? [])).length
  const warningCount = products.filter((p) =>
    (results[p.id] ?? []).some((r) => r.status === 'below_min' || r.status === 'overstock'),
  ).length

  const banner =
    shortageCount > 0
      ? { style: RED, text: `⚠ ${shortageCount} von ${products.length} Produkten mit Engpass` }
      : warningCount > 0
        ? {
            style: STYLE.below_min,
            text: `⚠ ${warningCount} von ${products.length} Produkten außerhalb von Min/Max`,
          }
        : { style: GREEN, text: '✓ Kein Engpass' }

  return (
    <div>
      <h2>Planung</h2>
      {error && <p>{error}</p>}

      {products.length === 0 ? (
        <p>Noch keine Fertigprodukte angelegt.</p>
      ) : (
        <>
          <p style={{ ...banner.style, padding: 8, fontWeight: 'bold' }}>{banner.text}</p>
          <p>Rot: Rückstand, Orange: unter Min, Gelb: über Max, Grün: im Korridor</p>
        </>
      )}

      {products.map((p) => {
        const res = results[p.id] ?? []
        const firstRed = firstShortage(res)
        const issue = res.find((r) => r.status !== 'ok')
        const worst = firstRed
          ? { status: 'shortage' as const, month: firstRed }
          : issue
            ? { status: issue.status, month: issue.month }
            : null

        return (
          <div key={p.id} style={{ marginBottom: 24 }}>
            <h3>
              {p.number} {p.name} ({p.unit})
              {worst && (
                <span style={{ color: STYLE[worst.status].color, marginLeft: 12 }}>
                  ⚠ {HINT[worst.status]} {label(worst.month)}
                </span>
              )}
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th></th>
                    {res.map((r) => (
                      <th key={r.month} style={r.status === 'ok' ? undefined : STYLE[r.status]}>
                        {label(r.month)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Anfangsbestand</td>
                    {res.map((r) => (
                      <td
                        key={r.month}
                        style={r.openingStock < 0 ? { color: '#991b1b' } : undefined}
                      >
                        {r.openingStock}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td>Nachfrage</td>
                    {MONTHS.map((m) => (
                      <td key={m}>{input(p.id, m, 'demand')}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>Produktion</td>
                    {MONTHS.map((m) => (
                      <td key={m}>{input(p.id, m, 'production')}</td>
                    ))}
                  </tr>
                  <tr>
                    <td>
                      <b>Endbestand</b>
                    </td>
                    {res.map((r) => (
                      <td key={r.month} style={{ ...STYLE[r.status], fontWeight: 'bold' }}>
                        {r.closingStock}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )
      })}
    </div>
  )
}
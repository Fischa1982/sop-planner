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

const RED = { background: '#fecaca', color: '#991b1b' }
const GREEN = { background: '#dcfce7', color: '#166534' }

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
          .select('id, number, name, unit, opening_stock')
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
        (prod.data ?? []).map((p) => ({ ...p, opening_stock: Number(p.opening_stock) })),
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

  return (
    <div>
      <h2>Planung</h2>
      {error && <p>{error}</p>}

      {products.length === 0 ? (
        <p>Noch keine Fertigprodukte angelegt.</p>
      ) : (
        <p style={{ ...(shortageCount > 0 ? RED : GREEN), padding: 8, fontWeight: 'bold' }}>
          {shortageCount > 0
            ? `⚠ ${shortageCount} von ${products.length} Produkten mit Engpass`
            : '✓ Kein Engpass'}
        </p>
      )}

      {products.map((p) => {
        const res = results[p.id] ?? []
        const first = firstShortage(res)
        return (
          <div key={p.id} style={{ marginBottom: 24 }}>
            <h3>
              {p.number} {p.name} ({p.unit})
              {first && (
                <span style={{ color: '#991b1b', marginLeft: 12 }}>
                  ⚠ Engpass ab {label(first)}
                </span>
              )}
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th></th>
                    {res.map((r) => (
                      <th key={r.month} style={r.status === 'shortage' ? RED : undefined}>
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
                      <td
                        key={r.month}
                        style={{
                          ...(r.status === 'shortage' ? RED : GREEN),
                          fontWeight: 'bold',
                        }}
                      >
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
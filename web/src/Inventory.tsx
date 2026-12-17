import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { nextMonths, projectStock } from './core/plan'
import type { MonthResult } from './core/plan'
import { key, label, STYLE } from './shared'

type Product = {
  id: string
  number: string
  name: string
  unit: string
  opening_stock: number
  min_stock: number
  max_stock: number | null
}

type Field = 'opening_stock' | 'min_stock' | 'max_stock'

const MONTHS = nextMonths(12)

export default function Inventory({ scenarioId }: { scenarioId: string }) {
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

  function setParam(id: string, field: Field, value: number | null) {
    setProducts(products.map((p) => (p.id === id ? { ...p, [field]: value } : p)))
  }

  async function saveParam(id: string, field: Field, value: number | null) {
    setError('')
    const { error } = await supabase
      .from('products')
      .update({ [field]: value })
      .eq('id', id)
    if (error) setError(error.message)
  }

  return (
    <div>
      <h2>Bestand</h2>
      {error && <p>{error}</p>}

      {products.length === 0 ? (
        <p>Noch keine Fertigprodukte angelegt.</p>
      ) : (
        <>
          <h3>Parameter</h3>
          <table>
            <thead>
              <tr>
                <th>Produkt</th>
                <th>Einheit</th>
                <th>Anfangsbestand</th>
                <th>Min</th>
                <th>Max</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>{p.number} {p.name}</td>
                  <td>{p.unit}</td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      style={{ width: 90 }}
                      value={p.opening_stock}
                      onChange={(e) => setParam(p.id, 'opening_stock', Number(e.target.value))}
                      onBlur={(e) => saveParam(p.id, 'opening_stock', Number(e.target.value) || 0)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      style={{ width: 90 }}
                      value={p.min_stock}
                      onChange={(e) => setParam(p.id, 'min_stock', Number(e.target.value))}
                      onBlur={(e) => saveParam(p.id, 'min_stock', Number(e.target.value) || 0)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      style={{ width: 90 }}
                      placeholder="unbegrenzt"
                      value={p.max_stock ?? ''}
                      onChange={(e) =>
                        setParam(p.id, 'max_stock', e.target.value === '' ? null : Number(e.target.value))
                      }
                      onBlur={(e) =>
                        saveParam(p.id, 'max_stock', e.target.value === '' ? null : Number(e.target.value))
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>Endbestand pro Monat</h3>
          <p>Rot: Rückstand, Orange: unter Min, Gelb: über Max, Grün: im Korridor</p>
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Produkt</th>
                  {MONTHS.map((m) => (
                    <th key={m}>{label(m)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>{p.number} {p.name}</td>
                    {(results[p.id] ?? []).map((r) => (
                      <td
                        key={r.month}
                        style={{ ...STYLE[r.status], textAlign: 'right', fontWeight: 'bold' }}
                      >
                        {r.closingStock}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
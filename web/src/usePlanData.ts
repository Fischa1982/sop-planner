import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import { nextMonths, projectStock } from './core/plan'
import type { MonthResult } from './core/plan'
import { key } from './shared'

export type Product = {
  id: string
  number: string
  name: string
  unit: string
  opening_stock: number
  min_stock: number
  max_stock: number | null
}

type Field = 'opening_stock' | 'min_stock' | 'max_stock'

type ParamRow = {
  product_id: string
  opening_stock: number
  min_stock: number
  max_stock: number | null
}

const toNum = (v: number | string | null): number | null => (v === null ? null : Number(v))

export const MONTHS = nextMonths(12)

export function usePlanData(scenarioId: string) {
  const [products, setProducts] = useState<Product[]>([])
  const [values, setValues] = useState<Record<string, number>>({})
  const [error, setError] = useState('')

  useEffect(() => {
    async function load() {
      setError('')
      const [prod, params, plan] = await Promise.all([
        supabase
          .from('products')
          .select('id, number, name, unit, opening_stock, min_stock, max_stock')
          .eq('type', 'finished_good')
          .order('number'),
        supabase
          .from('scenario_products')
          .select('product_id, opening_stock, min_stock, max_stock')
          .eq('scenario_id', scenarioId),
        supabase
          .from('plan_entries')
          .select('product_id, month, discipline, quantity')
          .eq('scenario_id', scenarioId),
      ])
      const failed = prod.error ?? params.error ?? plan.error
      if (failed) {
        setError(failed.message)
        return
      }

      const byProduct: Record<string, ParamRow> = {}
      for (const r of (params.data ?? []) as ParamRow[]) byProduct[r.product_id] = r

      setProducts(
        (prod.data ?? []).map((p) => {
          // Szenario-Parameter haben Vorrang, sonst die Standardwerte des Produkts
          const src = byProduct[p.id] ?? p
          return {
            id: p.id,
            number: p.number,
            name: p.name,
            unit: p.unit,
            opening_stock: Number(src.opening_stock),
            min_stock: Number(src.min_stock),
            max_stock: toNum(src.max_stock),
          }
        }),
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

  function setValue(productId: string, month: string, discipline: string, quantity: number) {
    setValues((v) => ({ ...v, [key(productId, month, discipline)]: quantity }))
  }

  async function saveValue(productId: string, month: string, discipline: string, quantity: number) {
    setError('')
    const { error } = await supabase.from('plan_entries').upsert(
      { scenario_id: scenarioId, product_id: productId, month, discipline, quantity },
      { onConflict: 'scenario_id,product_id,month,discipline' },
    )
    if (error) setError(error.message)
  }

  function setParam(productId: string, field: Field, value: number | null) {
    setProducts((ps) => ps.map((p) => (p.id === productId ? { ...p, [field]: value } : p)))
  }

  async function saveParam(productId: string, field: Field, value: number | null) {
    setError('')
    const p = products.find((x) => x.id === productId)
    if (!p) return
    const { error } = await supabase.from('scenario_products').upsert(
      {
        scenario_id: scenarioId,
        product_id: productId,
        opening_stock: p.opening_stock,
        min_stock: p.min_stock,
        max_stock: p.max_stock,
        [field]: value,
      },
      { onConflict: 'scenario_id,product_id' },
    )
    if (error) setError(error.message)
  }

  return { products, values, results, error, setValue, saveValue, setParam, saveParam }
}
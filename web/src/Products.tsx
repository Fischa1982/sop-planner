import { useEffect, useState } from 'react'
import { supabase } from './supabase'

type Product = {
  id: string
  number: string
  name: string
  type: 'finished_good' | 'assembly' | 'raw_material'
  unit: string
  opening_stock: number
  min_stock: number
  max_stock: number | null
}

const TYPE_LABELS: Record<Product['type'], string> = {
  finished_good: 'Fertigprodukt',
  assembly: 'Baugruppe',
  raw_material: 'Rohmaterial',
}

const emptyForm = {
  number: '',
  name: '',
  type: 'finished_good',
  unit: 'Stück',
  opening_stock: 0,
  min_stock: 0,
  max_stock: '',
}

export default function Products() {
  const [products, setProducts] = useState<Product[]>([])
  const [error, setError] = useState('')
  const [form, setForm] = useState(emptyForm)

  async function load() {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('number')
    if (error) setError(error.message)
    else setProducts(data as Product[])
  }

  useEffect(() => {
    load()
  }, [])

  async function add() {
    setError('')
    const { error } = await supabase
      .from('products')
      .insert({
        ...form,
        opening_stock: Number(form.opening_stock),
        min_stock: Number(form.min_stock),
        max_stock: form.max_stock === '' ? null : Number(form.max_stock),
    })
    if (error) {
      setError(error.message)
    } else {
      setForm({ ...emptyForm, type: form.type, unit: form.unit })
      load()
    }
  }

  async function remove(id: string) {
    setError('')
    const { error } = await supabase.from('products').delete().eq('id', id)
    if (error) setError(error.message)
    else load()
  }

  return (
    <div>
      <h2>Produkte</h2>
      {error && <p>{error}</p>}

      <div>
        <input
          placeholder="Nummer"
          value={form.number}
          onChange={(e) => setForm({ ...form, number: e.target.value })}
        />
        <input
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <select
          value={form.type}
          onChange={(e) => setForm({ ...form, type: e.target.value })}
        >
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <input
          placeholder="Einheit"
          value={form.unit}
          onChange={(e) => setForm({ ...form, unit: e.target.value })}
        />
        <input
          type="number"
          min="0"
          placeholder="Anfangsbestand"
          value={form.opening_stock}
          onChange={(e) => setForm({ ...form, opening_stock: Number(e.target.value) })}
        />
        <input
          type="number"
          min="0"
          placeholder="Mindestbestand"
          value={form.min_stock}
          onChange={(e) => setForm({ ...form, min_stock: Number(e.target.value) })}
        />
        <input
          type="number"
          min="0"
          placeholder="Maximalbestand (leer = unbegrenzt)"
          value={form.max_stock}
          onChange={(e) => setForm({ ...form, max_stock: e.target.value })}
        />
        <button onClick={add} disabled={!form.number || !form.name}>
          Anlegen
        </button>
      </div>

      <table>
        <thead>
          <tr>
            <th>Nummer</th><th>Name</th><th>Typ</th><th>Einheit</th><th>Anfangsbestand</th><th>Min</th><th>Max</th><th></th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td>{p.number}</td>
              <td>{p.name}</td>
              <td>{TYPE_LABELS[p.type]}</td>
              <td>{p.unit}</td>
              <td>{p.opening_stock}</td>
              <td>{p.min_stock}</td>
              <td>{p.max_stock ?? '-'}</td>
              <td><button onClick={() => remove(p.id)}>Löschen</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
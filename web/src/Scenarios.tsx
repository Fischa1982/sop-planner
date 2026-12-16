import { useEffect, useState } from 'react'
import { supabase } from './supabase'

type Scenario = { id: string; name: string; description: string | null }

type Props = {
  selectedId: string | null
  onSelect: (id: string | null) => void
}

export default function Scenarios({ selectedId, onSelect }: Props) {
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')

  async function load() {
    const { data, error } = await supabase
      .from('scenarios')
      .select('id, name, description')
      .order('created_at')
    if (error) {
      setError(error.message)
      return
    }
    const list = data as Scenario[]
    setScenarios(list)
    if (list.length === 0) onSelect(null)
    else if (!list.some((s) => s.id === selectedId)) onSelect(list[0].id)
  }

  useEffect(() => {
    load()
  }, [])

  async function add() {
    setError('')
    const { data, error } = await supabase
      .from('scenarios')
      .insert({ name, description: description || null })
      .select('id')
      .single()
    if (error) {
      setError(error.message)
      return
    }
    setName('')
    setDescription('')
    await load()
    onSelect(data.id)
  }

  async function remove(id: string) {
    if (!window.confirm('Szenario und alle zugehörigen Plandaten löschen?')) return
    setError('')
    const { error } = await supabase.from('scenarios').delete().eq('id', id)
    if (error) setError(error.message)
    else load()
  }

  return (
    <div>
      <h2>Szenarien</h2>
      {error && <p>{error}</p>}

      {scenarios.length === 0 ? (
        <p>Noch kein Szenario. Lege zum Beispiel "Basis" an.</p>
      ) : (
        <div>
          <select
            value={selectedId ?? ''}
            onChange={(e) => onSelect(e.target.value)}
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          {selectedId && (
            <button onClick={() => remove(selectedId)}>Löschen</button>
          )}
        </div>
      )}

      <div>
        <input
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          placeholder="Beschreibung (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <button onClick={add} disabled={!name}>Anlegen</button>
      </div>
    </div>
  )
}
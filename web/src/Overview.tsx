import { useState } from 'react'
import type { Scenario } from './shared'

type Props = {
  scenarios: Scenario[]
  onOpen: (id: string) => void
  onCreate: (name: string, copyFromId: string | null) => Promise<string>
}

export default function Overview({ scenarios, onOpen, onCreate }: Props) {
  const current = scenarios[0]
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [copy, setCopy] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function startCreate() {
    const month = new Date().toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })
    setName(`S&OP ${month}`)
    setError('')
    setOpen(true)
  }

  async function create() {
    setBusy(true)
    setError('')
    const message = await onCreate(name.trim(), copy && current ? current.id : null)
    setBusy(false)
    if (message) setError(message)
    else setOpen(false)
  }

  return (
    <div>
      <h2>Übersicht</h2>

      <div style={{ textAlign: 'center', margin: '24px 0' }}>
        {!open ? (
          <button onClick={startCreate} style={{ fontSize: 18, padding: '12px 24px' }}>
            Neues S&OP Szenario
          </button>
        ) : (
          <div>
            <input
              placeholder="Name des Szenarios"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {current && (
              <p>
                <label>
                  <input
                    type="checkbox"
                    checked={copy}
                    onChange={(e) => setCopy(e.target.checked)}
                  />{' '}
                  Plan aus dem aktuellen Szenario übernehmen ({current.name})
                </label>
              </p>
            )}
            <button onClick={create} disabled={busy || !name.trim()}>
              Anlegen
            </button>{' '}
            <button onClick={() => setOpen(false)} disabled={busy}>
              Abbrechen
            </button>
            {error && <p>{error}</p>}
          </div>
        )}
      </div>

      <h3>Letzte Planungsszenarien</h3>
      {scenarios.length === 0 ? (
        <p>Noch kein Szenario. Lege mit dem Button oben das erste an.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Szenario</th>
              <th>Erstellt</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {scenarios.slice(0, 5).map((s, i) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{new Date(s.created_at).toLocaleDateString('de-DE')}</td>
                <td>{i === 0 ? 'Aktuell (bearbeitbar)' : 'Archiv (nur lesen)'}</td>
                <td>
                  <button onClick={() => onOpen(s.id)}>{i === 0 ? 'Bearbeiten' : 'Ansehen'}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {scenarios.length > 5 && <p>Ältere Szenarien findest du in der Szenarioauswahl der Views.</p>}
    </div>
  )
}
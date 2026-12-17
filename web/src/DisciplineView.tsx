import { MONTHS, usePlanData } from './usePlanData'
import { key, label } from './shared'

type Props = {
  scenarioId: string
  discipline: 'demand' | 'production'
  title: string
  readOnly: boolean
}

export default function DisciplineView({ scenarioId, discipline, title, readOnly }: Props) {
  const { products, values, error, setValue, saveValue } = usePlanData(scenarioId)

  return (
    <div>
      <h2>{title}</h2>
      {error && <p>{error}</p>}

      {products.length === 0 ? (
        <p>Noch keine Fertigprodukte angelegt.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Produkt</th>
                <th>Einheit</th>
                {MONTHS.map((m) => (
                  <th key={m}>{label(m)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>{p.number} {p.name}</td>
                  <td>{p.unit}</td>
                  {MONTHS.map((m) => {
                    const k = key(p.id, m, discipline)
                    return (
                      <td key={m}>
                        <input
                          type="number"
                          min="0"
                          style={{ width: 70 }}
                          disabled={readOnly}
                          value={values[k] ?? ''}
                          onChange={(e) => setValue(p.id, m, discipline, Number(e.target.value))}
                          onBlur={(e) => {
                            if (readOnly) return
                            const n = Number(e.target.value) || 0
                            if (n === 0 && values[k] === undefined) return
                            saveValue(p.id, m, discipline, n)
                          }}
                        />
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
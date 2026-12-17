import { MONTHS, usePlanData } from './usePlanData'
import { label, STYLE } from './shared'

export default function Inventory({
  scenarioId,
  readOnly = false,
}: {
  scenarioId: string
  readOnly?: boolean
}) {
  const { products, results, error, setParam, saveParam } = usePlanData(scenarioId)

  return (
    <div>
      <h2>Bestand</h2>
      {error && <p>{error}</p>}

      {products.length === 0 ? (
        <p>Noch keine Fertigprodukte angelegt.</p>
      ) : (
        <>
          <h3>Parameter dieses Szenarios</h3>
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
                      disabled={readOnly}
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
                      disabled={readOnly}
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
                      disabled={readOnly}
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
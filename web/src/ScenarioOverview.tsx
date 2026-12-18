import { detectConflicts } from './core/plan'
import type { ConflictKind } from './core/plan'
import { MONTHS, usePlanData } from './usePlanData'
import { key, label, STYLE } from './shared'

type Target = 'demand' | 'production' | 'inventory'
type Look = { background: string; color: string }

type Props = {
  scenarioId: string
  scenarioName: string
  isCurrent: boolean
  onNavigate: (page: Target) => void
}

const GREY: Look = { background: '#e5e7eb', color: '#374151' }

const KIND: Record<ConflictKind, { area: string; page: Target; text: string }> = {
  shortage: { area: 'Produktion', page: 'production', text: 'Bedarf nicht gedeckt (Rückstand)' },
  below_min: { area: 'Bestand', page: 'inventory', text: 'Mindestbestand unterschritten' },
  overstock: { area: 'Bestand', page: 'inventory', text: 'Maximalbestand überschritten' },
}

const ORDER: Record<ConflictKind, number> = { shortage: 0, below_min: 1, overstock: 2 }

function gapText(kind: ConflictKind, gap: number, unit: string) {
  if (kind === 'shortage') return `${gap} ${unit} fehlen`
  if (kind === 'below_min') return `bis ${gap} ${unit} unter Min`
  return `bis ${gap} ${unit} über Max`
}

export default function ScenarioOverview({ scenarioId, scenarioName, isCurrent, onNavigate }: Props) {
  const { products, values, results, error } = usePlanData(scenarioId)

  const conflicts = products
    .flatMap((p) =>
      detectConflicts(results[p.id] ?? [], { min: p.min_stock, max: p.max_stock }).map((c) => ({
        ...c,
        product: p,
      })),
    )
    .sort((a, b) => ORDER[a.kind] - ORDER[b.kind])

  const count = (kind: ConflictKind) => conflicts.filter((c) => c.kind === kind).length
  const withoutPlan = (discipline: 'demand' | 'production') =>
    products.filter((p) => MONTHS.every((m) => values[key(p.id, m, discipline)] === undefined)).length

  const shortage = count('shortage')
  const belowMin = count('below_min')
  const overstock = count('overstock')
  const stockConflicts = belowMin + overstock
  const noDemand = withoutPlan('demand')
  const noProduction = withoutPlan('production')
  const areaCount = new Set(conflicts.map((c) => KIND[c.kind].area)).size

  const worst: Look =
    shortage > 0
      ? STYLE.shortage
      : belowMin > 0
        ? STYLE.below_min
        : overstock > 0
          ? STYLE.overstock
          : STYLE.ok

  const rows: { area: string; page: Target | null; look: Look; status: string; note: string }[] = [
    {
      area: 'Bedarf',
      page: 'demand',
      look: noDemand > 0 ? GREY : STYLE.ok,
      status: noDemand > 0 ? 'Hinweis' : 'OK',
      note: noDemand > 0 ? `${noDemand} Produkt(e) ohne Bedarfsplan` : 'Bedarf für alle Produkte geplant',
    },
    {
      area: 'Produktion',
      page: 'production',
      look: shortage > 0 ? STYLE.shortage : noProduction > 0 ? GREY : STYLE.ok,
      status: shortage > 0 ? `${shortage} Konflikt(e)` : noProduction > 0 ? 'Hinweis' : 'OK',
      note:
        shortage > 0
          ? 'Bedarf wird nicht gedeckt. Kapazität wird noch nicht geprüft.'
          : noProduction > 0
            ? `${noProduction} Produkt(e) ohne Produktionsplan. Kapazität wird noch nicht geprüft.`
            : 'Bedarf gedeckt. Kapazität wird noch nicht geprüft.',
    },
    {
      area: 'Bestand',
      page: 'inventory',
      look: belowMin > 0 ? STYLE.below_min : overstock > 0 ? STYLE.overstock : STYLE.ok,
      status: stockConflicts > 0 ? `${stockConflicts} Konflikt(e)` : 'OK',
      note:
        stockConflicts > 0
          ? `${belowMin} Produkt(e) unter Min, ${overstock} über Max`
          : 'Alle Bestände im Korridor',
    },
    {
      area: 'Finance',
      page: null,
      look: GREY,
      status: 'offen',
      note: 'Noch nicht geprüft (kommt später)',
    },
  ]

  return (
    <div>
      <h2>Szenario: {scenarioName}</h2>
      <p>{isCurrent ? 'Aktuelles Szenario (bearbeitbar)' : 'Archiv (nur lesen)'}</p>
      {error && <p>{error}</p>}

      {products.length === 0 ? (
        <p>Noch keine Fertigprodukte angelegt.</p>
      ) : (
        <>
          <p style={{ ...worst, padding: 8, fontWeight: 'bold' }}>
            {conflicts.length > 0
              ? `⚠ ${conflicts.length} Konflikt(e) in ${areaCount} Bereich(en)`
              : '✓ Keine Konflikte'}
          </p>

          <h3>Bereiche</h3>
          <table>
            <thead>
              <tr>
                <th>Bereich</th>
                <th>Status</th>
                <th>Details</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const target = r.page
                return (
                  <tr key={r.area}>
                    <td>{r.area}</td>
                    <td style={{ ...r.look, fontWeight: 'bold' }}>{r.status}</td>
                    <td>{r.note}</td>
                    <td>{target && <button onClick={() => onNavigate(target)}>Öffnen</button>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <h3>Konflikte</h3>
          {conflicts.length === 0 ? (
            <p>Keine Konflikte in diesem Szenario.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th>Bereich</th>
                    <th>Konflikt</th>
                    <th>Produkt</th>
                    <th>Ab</th>
                    <th>Monate</th>
                    <th>Abweichung</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {conflicts.map((c) => (
                    <tr key={`${c.product.id}|${c.kind}`}>
                      <td style={{ ...STYLE[c.kind], fontWeight: 'bold' }}>{KIND[c.kind].area}</td>
                      <td>{KIND[c.kind].text}</td>
                      <td>{c.product.number} {c.product.name}</td>
                      <td>{label(c.firstMonth)}</td>
                      <td>{c.months}</td>
                      <td>{gapText(c.kind, c.worstGap, c.product.unit)}</td>
                      <td>
                        <button onClick={() => onNavigate(KIND[c.kind].page)}>Zum Bereich</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
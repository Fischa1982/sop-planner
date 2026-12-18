import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Scenario } from './shared'
import Login from './Login'
import Overview from './Overview'
import Products from './Products'
import DisciplineView from './DisciplineView'
import Inventory from './Inventory'
import ScenarioOverview from './ScenarioOverview'

type Page = 'overview' | 'scenario' | 'products' | 'demand' | 'production' | 'inventory' | 'finance'

const NAV: [Page, string][] = [
  ['overview', 'Übersicht'],
  ['scenario', 'Szenario'],
  ['products', 'Produkte'],
  ['demand', 'Bedarf'],
  ['production', 'Produktion'],
  ['inventory', 'Bestand'],
  ['finance', 'Finance'],
]

const SCENARIO_PAGES: Page[] = ['scenario', 'demand', 'production', 'inventory']

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState<Page>('overview')
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [scenarioId, setScenarioId] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) loadScenarios()
  }, [session])

  async function loadScenarios(selectId?: string) {
    const { data, error } = await supabase
      .from('scenarios')
      .select('id, name, description, created_at')
      .order('created_at', { ascending: false })
    if (error) {
      setError(error.message)
      return
    }
    const list = data as Scenario[]
    setScenarios(list)
    setScenarioId((cur) => selectId ?? (list.some((s) => s.id === cur) ? cur : (list[0]?.id ?? null)))
  }

  async function createScenario(name: string, copyFromId: string | null): Promise<string> {
    if (!name) return 'Bitte einen Namen eingeben.'
    const { data, error } = await supabase.rpc('create_scenario', {
      p_name: name,
      p_copy_from: copyFromId,
    })
    if (error) return error.message
    await loadScenarios(data as string)
    setPage('scenario')
    return ''
  }

  if (loading) return <p>Lädt...</p>
  if (!session) return <Login />

  const current = scenarios[0]
  const selected = scenarios.find((s) => s.id === scenarioId)
  const readOnly = !!selected && selected.id !== current?.id

  return (
    <div>
      <header style={{ borderBottom: '1px solid #888', marginBottom: 16, paddingBottom: 8 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <strong style={{ fontSize: 20, cursor: 'pointer' }} onClick={() => setPage('overview')}>
            S&OP Planner
          </strong>
          <span>
            {session.user.email} <button onClick={() => supabase.auth.signOut()}>Abmelden</button>
          </span>
        </div>

        <nav style={{ marginTop: 8 }}>
          {NAV.map(([id, text]) => (
            <button
              key={id}
              onClick={() => setPage(id)}
              disabled={page === id}
              style={{ marginRight: 4 }}
            >
              {text}
            </button>
          ))}
        </nav>

        {SCENARIO_PAGES.includes(page) && selected && (
          <p>
            Szenario:{' '}
            <select value={selected.id} onChange={(e) => setScenarioId(e.target.value)}>
              {scenarios.map((s, i) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {i === 0 ? ' (aktuell)' : ''}
                </option>
              ))}
            </select>{' '}
            <strong>{readOnly ? 'Archiv, nur lesen' : 'bearbeitbar'}</strong>
          </p>
        )}
      </header>

      {error && <p>{error}</p>}

      {page === 'overview' && (
        <Overview
          scenarios={scenarios}
          onOpen={(id) => {
            setScenarioId(id)
            setPage('scenario')
          }}
          onCreate={createScenario}
        />
      )}

      {page === 'products' && <Products />}

      {page === 'finance' && (
        <div>
          <h2>Finance</h2>
          <p>Kommt später: Preise, Kosten, Deckungsbeitrag und Cashflow.</p>
        </div>
      )}

      {SCENARIO_PAGES.includes(page) && !scenarioId && (
        <p>Lege zuerst auf der Übersicht ein Szenario an.</p>
      )}
      {scenarioId && selected && page === 'scenario' && (
        <ScenarioOverview
          scenarioId={scenarioId}
          scenarioName={selected.name}
          isCurrent={!readOnly}
          onNavigate={setPage}
        />
      )}
      {scenarioId && page === 'demand' && (
        <DisciplineView scenarioId={scenarioId} discipline="demand" title="Bedarf" readOnly={readOnly} />
      )}
      {scenarioId && page === 'production' && (
        <DisciplineView
          scenarioId={scenarioId}
          discipline="production"
          title="Produktion"
          readOnly={readOnly}
        />
      )}
      {scenarioId && page === 'inventory' && (
        <Inventory scenarioId={scenarioId} readOnly={readOnly} />
      )}
    </div>
  )
}
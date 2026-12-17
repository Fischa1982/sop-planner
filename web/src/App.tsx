import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import Login from './Login'
import Scenarios from './Scenarios'
import Planning from './Planning'
import Inventory from './Inventory'
import Products from './Products'

type Tab = 'plan' | 'inventory' | 'master'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [scenarioId, setScenarioId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('plan')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  if (loading) return <p>Lädt...</p>
  if (!session) return <Login />

  return (
    <div>
      <h1>S&OP Planner</h1>
      <p>Angemeldet als {session.user.email}</p>
      <button onClick={() => supabase.auth.signOut()}>Abmelden</button>

      <Scenarios selectedId={scenarioId} onSelect={setScenarioId} />

      <div>
        <button onClick={() => setTab('plan')} disabled={tab === 'plan'}>
          Planung
        </button>
        <button onClick={() => setTab('inventory')} disabled={tab === 'inventory'}>
          Bestand
        </button>
        <button onClick={() => setTab('master')} disabled={tab === 'master'}>
          Produkte
        </button>
      </div>

      {tab === 'master' && <Products />}
      {tab !== 'master' && !scenarioId && <p>Lege zuerst ein Szenario an.</p>}
      {scenarioId && tab === 'plan' && <Planning scenarioId={scenarioId} />}
      {scenarioId && tab === 'inventory' && <Inventory scenarioId={scenarioId} />}
    </div>
  )
}
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import Login from './Login'
import Products from './Products'
import Scenarios from './Scenarios'
import Planning from './Planning'

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [scenarioId, setScenarioId] = useState<string | null>(null)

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
      {scenarioId && <Planning scenarioId={scenarioId} />}
      <Products />
    </div>
  )
}
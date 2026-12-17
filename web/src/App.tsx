import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Scenario } from './shared'
import Login from './Login'
import Overview from './Overview'
import Products from './Products'
import DisciplineView from './DisciplineView'
import Inventory from './Inventory'

type Page = 'overview' | 'products' | 'demand' | 'production' | 'inventory' | 'finance'

const NAV: [Page, string][] = [
  ['overview', 'Übersicht'],
  ['products', 'Produkte'],
  ['demand', 'Bedarf'],
  ['production', 'Produktion'],
  ['inventory', 'Bestand'],
  ['finance', 'Finance'],
]

const SCENARIO_PAGES: Page[] = ['demand', 'production', 'inventory']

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
    setPage('demand')
    return ''
  }
}
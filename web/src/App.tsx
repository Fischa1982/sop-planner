import { useEffect, useState } from 'react'

export default function App() {
  const [status, setStatus] = useState('prüfe...')

  useEffect(() => {
    fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
    })
      .then((r) => setStatus(r.ok ? 'Supabase verbunden' : 'Fehler: ' + r.status))
      .catch(() => setStatus('Keine Verbindung'))
  }, [])

  return <h1>S&OP Planner: {status}</h1>
}
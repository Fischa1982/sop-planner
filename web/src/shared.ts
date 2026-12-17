import type { Status } from './core/plan'

export const key = (productId: string, month: string, discipline: string) =>
  `${productId}|${month}|${discipline}`

export const label = (month: string) =>
  new Date(month).toLocaleDateString('de-DE', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  })

export const STYLE: Record<Status, { background: string; color: string }> = {
  ok: { background: '#dcfce7', color: '#166534' },
  shortage: { background: '#fecaca', color: '#991b1b' },
  below_min: { background: '#fed7aa', color: '#9a3412' },
  overstock: { background: '#fef08a', color: '#854d0e' },
}

export type Scenario = {
  id: string
  name: string
  description: string | null
  created_at: string
}
import type { ExecutiveSummary } from '../types/executive'

export interface LiveSyncResult {
  checkedAt: string
  totalChecked: number
  matchedCount: number
  mismatches: string[]
  sourceEndpoints: string[]
}

interface CecTicketRow {
  area_name: string
  cand_name: string
  ticket_num: number
  ticket_percent: number
  is_victor: string
}

const ENDPOINTS = [
  'https://db.cec.gov.tw/static/elections/data/tickets/ELC/C1/00/05cc7b904c7a30cc7c88d5b10898c98e/C/00_000_00_000_0000.json',
  'https://db.cec.gov.tw/static/elections/data/tickets/ELC/C2/00/63615098f5afa8ec53159c4a86fc01d3/C/00_000_00_000_0000.json',
  'https://db.cec.gov.tw/static/elections/data/tickets/ELC/C2/00/1275d73551f2c0caf202e803b1766057/C/00_000_00_000_0000.json',
]

export async function verifyWithLiveCec(summaries: ExecutiveSummary[]): Promise<LiveSyncResult> {
  const liveVictors = new Map<string, CecTicketRow>()

  const payloads = await Promise.all(
    ENDPOINTS.map(async (url) => {
      const res = await fetch(url, { mode: 'cors' })
      if (!res.ok) {
        throw new Error(`中選會端點回應錯誤 (${res.status})`)
      }
      return (await res.json()) as Record<string, CecTicketRow[]>
    }),
  )

  for (const data of payloads) {
    const rows = data['00_000_00_000_0000'] ?? []
    for (const row of rows) {
      if (row.is_victor === '*') {
        liveVictors.set(row.area_name, row)
      }
    }
  }

  let matchedCount = 0
  const mismatches: string[] = []

  for (const exec of summaries) {
    const live = liveVictors.get(exec.cityName)
    if (!live) {
      mismatches.push(`${exec.cityName}：中選會即時端點未回傳當選人資料`)
      continue
    }
    if (
      live.cand_name === exec.name &&
      Number(live.ticket_num) === exec.latestVotes &&
      Math.abs(Number(live.ticket_percent) - exec.latestVotePercent) < 0.01
    ) {
      matchedCount++
    } else {
      mismatches.push(
        `${exec.cityName}：本機(${exec.name} ${exec.latestVotes}) vs 中選會(${live.cand_name} ${live.ticket_num})`,
      )
    }
  }

  return {
    checkedAt: new Date().toISOString(),
    totalChecked: summaries.length,
    matchedCount,
    mismatches,
    sourceEndpoints: ENDPOINTS,
  }
}

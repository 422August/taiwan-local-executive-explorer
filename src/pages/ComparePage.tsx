import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar } from 'react-chartjs-2'
import { getElectionsByYear, getExecutiveProfile } from '../services/dataClient'
import { updatePageSeo } from '../utils/seo'
import {
  POLICY_CATEGORIES,
  type ElectionCycleEntry,
  type ElectionsByYear,
  type ExecutiveProfile,
} from '../types/executive'

export function ComparePage() {
  const [byYear, setByYear] = useState<ElectionsByYear>({})
  const [year, setYear] = useState<string>('2026')
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(['taipei', 'new-taipei', 'kaohsiung'])
  const [profiles, setProfiles] = useState<ExecutiveProfile[]>([])
  const [loading, setLoading] = useState(true)

  const availableYears = Object.keys(byYear).sort((a, b) => Number(b) - Number(a))

  useEffect(() => {
    updatePageSeo(
      `${year} 年跨縣市首長比較｜台灣地方首長選舉資料`,
      `並列比較 ${year} 年台灣各縣市長得票數、得票率、投票率與政見領域。`,
    )
  }, [year])

  useEffect(() => {
    getElectionsByYear().then((data) => {
      setByYear(data)
      const yrs = Object.keys(data).sort((a, b) => Number(b) - Number(a))
      if (yrs.length > 0) setYear(yrs[0])
      setLoading(false)
    })
  }, [])

  const entries: ElectionCycleEntry[] = byYear[year] ?? []

  useEffect(() => {
    if (!entries.length) return
    const valid = entries.map((e) => e.profileSlug)
    const defaults = entries.slice(0, 3).map((e) => e.profileSlug)
    setSelectedSlugs((prev) => {
      const kept = prev.filter((s) => valid.includes(s))
      return kept.length >= 2 ? kept : defaults
    })
  }, [year, entries.length])

  useEffect(() => {
    if (!selectedSlugs.length) {
      setProfiles([])
      return
    }
    Promise.all(selectedSlugs.map((s) => getExecutiveProfile(s))).then(setProfiles)
  }, [selectedSlugs])

  const toggleSlug = (slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.length > 1 ? prev.filter((s) => s !== slug) : prev
      }
      if (prev.length >= 4) return [...prev.slice(1), slug]
      return [...prev, slug]
    })
  }

  const yrNum = Number(year)
  const raceForYear = (p: ExecutiveProfile) =>
    p.elections.find((r) => r.electionYear === yrNum && (r.subjectId === 'C1' || r.subjectId === 'C2')) ??
    p.elections[0]

  const chartData = {
    labels: profiles.map((p) => `${p.cityName} ${p.name}`),
    datasets: [
      {
        label: `${year} 當選得票率 (%)`,
        data: profiles.map((p) => raceForYear(p)?.votePercent ?? 0),
        backgroundColor: '#dafa9c',
        borderRadius: 6,
      },
      {
        label: `${year} 選區投票率 (%)`,
        data: profiles.map((p) => raceForYear(p)?.turnoutPercent ?? 0),
        backgroundColor: '#8f8f8f',
        borderRadius: 6,
      },
    ],
  }

  return (
    <section className="section" style={{ '--h': 2 } as React.CSSProperties} aria-labelledby="compare-h">
      <div className="wrap space-y-6">
        <div
          className="p-6 sm:p-8"
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 'var(--r-lg)',
          }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Link to="/" className="link t-label" style={{ color: 'var(--muted)' }}>
                ← 返回全台總覽
              </Link>
              <h1 id="compare-h" className="mt-2 t-h2" style={{ color: 'var(--ink)' }}>
                {year} 年跨縣市首長比較
              </h1>
            </div>

            <div
              className="inline-flex rounded-xl p-1 self-start"
              style={{ background: 'var(--bg)', border: '1px solid var(--line)' }}
            >
              {availableYears.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setYear(y)}
                  className="tabular-nums rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer"
                  style={{
                    background: year === y ? 'var(--accent)' : 'transparent',
                    color: year === y ? 'var(--accent-ink)' : 'var(--muted)',
                  }}
                >
                  {y}
                </button>
              ))}
            </div>
          </div>

          <div
            className="mt-5 pt-5 flex flex-wrap gap-1.5"
            style={{ borderTop: '1px solid var(--line)' }}
          >
            {loading ? (
              <span className="t-small" style={{ color: 'var(--muted)' }}>
                載入縣市名單中…
              </span>
            ) : (
              entries.map((item) => {
                const active = selectedSlugs.includes(item.profileSlug)
                return (
                  <button
                    key={item.profileSlug}
                    type="button"
                    onClick={() => toggleSlug(item.profileSlug)}
                    className="rounded-full px-3 py-1 text-sm font-medium transition-colors cursor-pointer"
                    style={{
                      background: active ? 'var(--ink)' : 'var(--bg)',
                      color: active ? 'var(--bg)' : 'var(--muted)',
                      border: '1px solid var(--line)',
                    }}
                  >
                    {item.cityName} · {item.name}
                  </button>
                )
              })
            )}
          </div>
        </div>

        {profiles.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div
              className="lg:col-span-5 p-6"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 'var(--r-lg)',
              }}
            >
              <h2 className="t-card mb-4" style={{ color: 'var(--ink)' }}>
                {year} 年得票率與投票率比較
              </h2>
              <div className="h-64">
                <Bar
                  data={chartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: {
                        position: 'bottom',
                        labels: { color: '#ffffff' },
                      },
                    },
                    scales: {
                      y: {
                        min: 0,
                        max: 100,
                        ticks: { color: '#8f8f8f' },
                        grid: { color: 'rgba(255,255,255,0.1)' },
                        border: { display: false },
                      },
                      x: {
                        ticks: { color: '#ffffff' },
                        grid: { display: false },
                        border: { display: false },
                      },
                    },
                  }}
                />
              </div>
            </div>

            <div
              className="lg:col-span-7 overflow-x-auto"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 'var(--r-lg)',
              }}
            >
              <table className="w-full text-left text-sm">
                <thead style={{ borderBottom: '1px solid var(--line)', color: 'var(--muted)' }}>
                  <tr>
                    <th className="py-3.5 px-4 font-medium">比較項目</th>
                    {profiles.map((p) => (
                      <th key={p.slug} className="py-3.5 px-4">
                        <Link
                          to={`/executive/${p.slug}?year=${year}`}
                          className="link inline-flex items-center gap-2 font-editorial text-base"
                          style={{ color: 'var(--ink)' }}
                        >
                          {p.photoUrl && (
                            <img
                              src={p.photoUrl}
                              alt={p.name}
                              className="h-7 w-7 rounded-full object-cover object-top"
                              style={{ border: '1px solid var(--line)' }}
                            />
                          )}
                          <span>
                            {p.cityName} · {p.name}
                          </span>
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--line)' }}>
                    <td className="py-3 px-4" style={{ color: 'var(--muted)' }}>所屬政黨</td>
                    {profiles.map((p) => (
                      <td key={p.slug} className="py-3 px-4">{p.partyName}</td>
                    ))}
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--line)' }}>
                    <td className="py-3 px-4" style={{ color: 'var(--muted)' }}>{year} 當選票數</td>
                    {profiles.map((p) => (
                      <td key={p.slug} className="py-3 px-4 tabular-nums font-medium">
                        {(raceForYear(p)?.votes ?? 0).toLocaleString('zh-TW')} 票
                      </td>
                    ))}
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--line)' }}>
                    <td className="py-3 px-4" style={{ color: 'var(--muted)' }}>{year} 得票率 / 投票率</td>
                    {profiles.map((p) => {
                      const r = raceForYear(p)
                      return (
                        <td key={p.slug} className="py-3 px-4 tabular-nums">
                          {r ? `${r.votePercent.toFixed(2)}% / ${r.turnoutPercent?.toFixed(2) ?? '—'}%` : '—'}
                        </td>
                      )
                    })}
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--line)' }}>
                    <td className="py-3 px-4" style={{ color: 'var(--muted)' }}>{year} 政見數</td>
                    {profiles.map((p) => {
                      const pols = raceForYear(p)?.policies ?? []
                      return (
                        <td key={p.slug} className="py-3 px-4 font-medium">
                          {pols.length > 0 ? `${pols.length} 項` : '—'}
                        </td>
                      )
                    })}
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--line)' }}>
                    <td className="py-3 px-4" style={{ color: 'var(--muted)' }}>{year} 涵蓋政見領域</td>
                    {profiles.map((p) => {
                      const pols = raceForYear(p)?.policies ?? []
                      const cats = POLICY_CATEGORIES.filter((c) => pols.some((pol) => pol.category === c))
                      return (
                        <td key={p.slug} className="py-3 px-4 text-sm" style={{ color: 'var(--muted)' }}>
                          {cats.length ? cats.join('、') : '—'}
                        </td>
                      )
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 px-4" style={{ color: 'var(--muted)' }}>政府開放平台資料集</td>
                    {profiles.map((p) => (
                      <td key={p.slug} className="py-3 px-4 tabular-nums">
                        {p.officialDocCount} 筆
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

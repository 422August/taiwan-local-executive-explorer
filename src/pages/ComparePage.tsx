import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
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

  if (loading) {
    return <div className="h-64 rounded-2xl bg-stone-200/70 animate-pulse" />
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
        backgroundColor: '#1B3B5A',
        borderRadius: 6,
      },
      {
        label: `${year} 選區投票率 (%)`,
        data: profiles.map((p) => raceForYear(p)?.turnoutPercent ?? 0),
        backgroundColor: '#D97706',
        borderRadius: 6,
      },
    ],
  }

  return (
    <div className="space-y-7">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-[#111315] no-underline"
        >
          <ArrowLeft className="h-4 w-4" /> 返回全台總覽
        </Link>
      </div>

      <div className="rounded-2xl border border-[#E0DBD1] bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-[#111315]">
              {year} 年跨縣市首長比較
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              點選下方縣市可並列比較至多 4 位首長（目前已選{' '}
              <span className="tabular-nums font-semibold text-[#111315]">
                {selectedSlugs.length}
              </span>{' '}
              / 4 位）。
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-[#F5F3EE] p-1 border border-[#E0DBD1] self-start">
            {availableYears.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setYear(y)}
                className={`tabular-nums rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
                  year === y ? 'bg-[#111315] text-white' : 'text-stone-600 hover:text-[#111315]'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-stone-100 flex flex-wrap gap-1.5">
          {entries.map((item) => {
            const active = selectedSlugs.includes(item.profileSlug)
            return (
              <button
                key={item.profileSlug}
                type="button"
                onClick={() => toggleSlug(item.profileSlug)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#111315] text-white'
                    : 'bg-[#F5F3EE] text-stone-700 hover:bg-stone-200'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: item.partyColor || '#6B7280' }}
                />
                {item.cityName} · {item.name}
              </button>
            )
          })}
        </div>
      </div>

      {profiles.length > 0 && (
        <>
          <div className="rounded-xl border border-[#E0DBD1] bg-white p-6">
            <h2 className="text-sm font-semibold text-[#111315] mb-4">
              {year} 年得票率與選區投票率比較
            </h2>
            <div className="h-64">
              <Bar
                data={chartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { position: 'bottom' },
                  },
                  scales: {
                    y: { min: 0, max: 100, grid: { color: '#ECE7DD' }, border: { display: false } },
                    x: { grid: { display: false }, border: { display: false } },
                  },
                }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#E0DBD1] bg-white overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F3EE] border-b border-[#E0DBD1] text-xs font-semibold text-stone-600">
                <tr>
                  <th className="py-3.5 px-4">比較項目</th>
                  {profiles.map((p) => (
                    <th key={p.slug} className="py-3.5 px-4">
                      <Link
                        to={`/executive/${p.slug}?year=${year}`}
                        className="inline-flex items-center gap-2 font-editorial text-base font-bold text-[#111315] hover:text-[#1B3B5A] hover:underline"
                      >
                        {p.photoUrl && (
                          <img
                            src={p.photoUrl}
                            alt={p.name}
                            className="h-7 w-7 rounded-full object-cover object-top border border-[#E0DBD1]"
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
              <tbody className="divide-y divide-stone-100">
                <tr>
                  <td className="py-3 px-4 text-stone-500">所屬政黨</td>
                  {profiles.map((p) => (
                    <td key={p.slug} className="py-3 px-4">{p.partyName}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-stone-500">{year} 當選票數</td>
                  {profiles.map((p) => (
                    <td key={p.slug} className="py-3 px-4 tabular-nums font-bold">
                      {(raceForYear(p)?.votes ?? 0).toLocaleString('zh-TW')} 票
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-stone-500">{year} 得票率 / 投票率</td>
                  {profiles.map((p) => {
                    const r = raceForYear(p)
                    return (
                      <td key={p.slug} className="py-3 px-4 tabular-nums">
                        {r ? `${r.votePercent.toFixed(2)}% / ${r.turnoutPercent?.toFixed(2) ?? '—'}%` : '—'}
                      </td>
                    )
                  })}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-stone-500">{year} 政見數</td>
                  {profiles.map((p) => {
                    const pols = raceForYear(p)?.policies ?? []
                    return (
                      <td key={p.slug} className="py-3 px-4 font-medium">
                        {pols.length > 0 ? `${pols.length} 項` : '—'}
                      </td>
                    )
                  })}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-stone-500">{year} 涵蓋政見領域</td>
                  {profiles.map((p) => {
                    const pols = raceForYear(p)?.policies ?? []
                    const cats = POLICY_CATEGORIES.filter((c) => pols.some((pol) => pol.category === c))
                    return (
                      <td key={p.slug} className="py-3 px-4 text-xs text-stone-700">
                        {cats.length ? cats.join('、') : '—'}
                      </td>
                    )
                  })}
                </tr>
                <tr>
                  <td className="py-3 px-4 text-stone-500">政府開放平台資料集</td>
                  {profiles.map((p) => (
                    <td key={p.slug} className="py-3 px-4 tabular-nums">
                      {p.officialDocCount} 筆
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

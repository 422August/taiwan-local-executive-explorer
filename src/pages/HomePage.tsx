import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, LayoutGrid, Table as TableIcon, X } from 'lucide-react'
import { getElectionsByYear } from '../services/dataClient'
import type { ElectionsByYear } from '../types/executive'
import { ExecutiveCard } from '../components/ExecutiveCard'
import { updatePageSeo } from '../utils/seo'

type SortKey = 'default' | 'votes_desc' | 'percent_desc' | 'turnout_desc'
type ViewMode = 'cards' | 'table'

export function HomePage() {
  const navigate = useNavigate()
  const [byYear, setByYear] = useState<ElectionsByYear>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [partyFilter, setPartyFilter] = useState<string>('全部')
  const [yearFilter, setYearFilter] = useState<string>('2026')
  const [cityTypeFilter, setCityTypeFilter] = useState<string>('全部')
  const [sortBy, setSortBy] = useState<SortKey>('default')
  const [viewMode, setViewMode] = useState<ViewMode>('cards')

  const availableYears = useMemo(
    () => Object.keys(byYear).sort((a, b) => Number(b) - Number(a)),
    [byYear],
  )

  const loadData = async () => {
    setLoading(true)
    setError(null)
    try {
      const cycles = await getElectionsByYear()
      setByYear(cycles)
      const yrs = Object.keys(cycles).sort((a, b) => Number(b) - Number(a))
      if (yrs.length > 0) setYearFilter(yrs[0])
    } catch (e) {
      setError(e instanceof Error ? e.message : '資料載入失敗')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  useEffect(() => {
    updatePageSeo(
      `${yearFilter} 縣市長選舉｜台灣地方首長選舉資料`,
      `${yearFilter} 年台灣 22 縣市長選舉得票數、得票率、投票率與官方選舉公報政見紀錄。`,
    )
  }, [yearFilter])

  const currentYearEntries = useMemo(() => byYear[yearFilter] ?? [], [byYear, yearFilter])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = currentYearEntries.filter((e) => {
      if (q) {
        const matchText = `${e.cityName} ${e.name} ${e.partyName} ${e.title}`.toLowerCase()
        if (!matchText.includes(q)) return false
      }
      if (partyFilter !== '全部' && e.partyName !== partyFilter) return false
      if (cityTypeFilter !== '全部' && e.cityType !== cityTypeFilter) return false
      return true
    })

    if (sortBy === 'votes_desc') {
      return [...list].sort((a, b) => b.votes - a.votes)
    }
    if (sortBy === 'percent_desc') {
      return [...list].sort((a, b) => b.votePercent - a.votePercent)
    }
    if (sortBy === 'turnout_desc') {
      return [...list].sort((a, b) => (b.turnoutPercent ?? 0) - (a.turnoutPercent ?? 0))
    }
    return list
  }, [currentYearEntries, search, partyFilter, cityTypeFilter, sortBy])

  const partyDistribution = useMemo(() => {
    const counts = new Map<string, { count: number; color: string }>()
    for (const e of currentYearEntries) {
      const prev = counts.get(e.partyName)
      counts.set(e.partyName, {
        count: (prev?.count ?? 0) + 1,
        color: e.partyColor || '#6B7280',
      })
    }
    return Array.from(counts.entries()).sort((a, b) => b[1].count - a[1].count)
  }, [currentYearEntries])

  const avgTurnout = useMemo(() => {
    const vals = currentYearEntries
      .map((e) => e.turnoutPercent)
      .filter((v): v is number => v !== null)
    if (!vals.length) return null
    return vals.reduce((a, b) => a + b, 0) / vals.length
  }, [currentYearEntries])

  const totalWinnerVotes = useMemo(
    () => currentYearEntries.reduce((acc, e) => acc + e.votes, 0),
    [currentYearEntries],
  )

  const hasActiveFilters =
    search.trim() !== '' ||
    partyFilter !== '全部' ||
    cityTypeFilter !== '全部' ||
    sortBy !== 'default'

  const resetFilters = () => {
    setSearch('')
    setPartyFilter('全部')
    setCityTypeFilter('全部')
    setSortBy('default')
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-48 rounded-2xl bg-stone-200/70 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-60 rounded-xl bg-stone-200/70 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-300 bg-red-50 p-6 text-sm text-red-900 space-y-3">
        <p className="font-semibold">資料載入失敗：{error}</p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="rounded-lg bg-red-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-900 cursor-pointer"
        >
          重新載入
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-7">
      {/* Editorial Masthead Hero */}
      <section className="rounded-2xl border border-[#E0DBD1] bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-[#111315]">
              {yearFilter} 縣市長選舉
            </h1>
            <p className="mt-1.5 text-sm text-stone-600">
              彙整全台 22 縣市當選得票、投票率、官方選舉公報政見與歷任經歷。
            </p>
          </div>

          {/* Dynamic 4-Year Cycle Segmented Pill Switcher */}
          <div className="inline-flex rounded-xl bg-[#F5F3EE] p-1 border border-[#E0DBD1] self-start">
            {availableYears.map((yr) => {
              const active = yr === yearFilter
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => {
                    setYearFilter(yr)
                    setPartyFilter('全部')
                  }}
                  className={`tabular-nums rounded-lg px-4 py-2 text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#111315] text-white shadow-sm'
                      : 'text-stone-600 hover:text-[#111315]'
                  }`}
                >
                  {yr} 年
                </button>
              )
            })}
          </div>
        </div>

        {/* Full-Width Proportional Party Seat Bar */}
        <div className="mt-6 pt-6 border-t border-stone-100 space-y-3">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-stone-100 gap-0.5">
            {partyDistribution.map(([party, info]) => (
              <button
                key={party}
                type="button"
                title={`${party}：${info.count} 席`}
                onClick={() => setPartyFilter(partyFilter === party ? '全部' : party)}
                style={{
                  width: `${(info.count / Math.max(1, currentYearEntries.length)) * 100}%`,
                  backgroundColor: info.color,
                }}
                className="h-full transition-opacity hover:opacity-85 cursor-pointer"
              />
            ))}
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {partyDistribution.map(([party, info]) => {
                const active = partyFilter === party
                return (
                  <button
                    key={party}
                    type="button"
                    onClick={() => setPartyFilter(active ? '全部' : party)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#111315] bg-[#111315] text-white'
                        : 'border-[#E0DBD1] bg-white text-stone-700 hover:border-[#111315]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: info.color }}
                    />
                    <span>{party.replace('及未經政黨推薦', '')}</span>
                    <span className="tabular-nums font-bold">{info.count}</span>
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs text-stone-500 border-t border-stone-100 pt-3 md:border-t-0 md:pt-0">
              <div>
                <span>縣市席次</span>
                <span className="ml-2 tabular-nums text-sm font-bold text-[#111315]">
                  {currentYearEntries.length}
                </span>
              </div>
              <div className="h-4 w-px bg-stone-200 hidden sm:block" />
              <div>
                <span>平均投票率</span>
                <span className="ml-2 tabular-nums text-sm font-bold text-[#111315]">
                  {avgTurnout !== null ? `${avgTurnout.toFixed(2)}%` : '—'}
                </span>
              </div>
              <div className="h-4 w-px bg-stone-200 hidden sm:block" />
              <div>
                <span>當選人總得票</span>
                <span className="ml-2 tabular-nums text-sm font-bold text-[#111315]">
                  {totalWinnerVotes.toLocaleString('zh-TW')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter & View Toolbar */}
      <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜尋縣市或首長姓名..."
              className="w-full rounded-xl border border-[#E0DBD1] bg-white pl-10 pr-8 py-2 text-sm text-[#111315] placeholder:text-stone-400 focus:border-[#111315] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                aria-label="清除搜尋"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-2.5 text-stone-400 hover:text-[#111315] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="inline-flex rounded-xl border border-[#E0DBD1] bg-white p-1">
            {[
              { val: '全部', label: '全部' },
              { val: '直轄市', label: '六都' },
              { val: '縣市', label: '16 縣市' },
            ].map((lv) => (
              <button
                key={lv.val}
                type="button"
                onClick={() => setCityTypeFilter(lv.val)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  cityTypeFilter === lv.val
                    ? 'bg-[#111315] text-white'
                    : 'text-stone-600 hover:text-[#111315]'
                }`}
              >
                {lv.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
          <span className="text-xs text-stone-600 tabular-nums">
            {filtered.length} / {currentYearEntries.length} 縣市
          </span>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl border border-[#E0DBD1] bg-white px-3 py-2 text-xs font-semibold text-[#1B3B5A] hover:border-[#111315] transition-colors cursor-pointer"
            >
              重設篩選
            </button>
          )}

          <select
            aria-label="排序方式"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="rounded-xl border border-[#E0DBD1] bg-white px-3 py-2 text-xs font-semibold text-[#111315] focus:border-[#111315] focus:outline-none"
          >
            <option value="default">排序：縣市順序</option>
            <option value="percent_desc">排序：得票率高→低</option>
            <option value="votes_desc">排序：得票數高→低</option>
            <option value="turnout_desc">排序：投票率高→低</option>
          </select>

          <div className="inline-flex rounded-xl border border-[#E0DBD1] bg-white p-1">
            <button
              type="button"
              aria-label="卡片檢視"
              onClick={() => setViewMode('cards')}
              className={`rounded-lg p-1.5 cursor-pointer ${
                viewMode === 'cards' ? 'bg-[#111315] text-white' : 'text-stone-500 hover:text-[#111315]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="表格檢視"
              onClick={() => setViewMode('table')}
              className={`rounded-lg p-1.5 cursor-pointer ${
                viewMode === 'table' ? 'bg-[#111315] text-white' : 'text-stone-500 hover:text-[#111315]'
              }`}
            >
              <TableIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Content: Cards or Data Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E0DBD1] bg-white p-10 text-center space-y-3">
          <p className="text-sm text-stone-600">無符合條件的縣市長資料</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg bg-[#111315] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B3B5A] transition-colors cursor-pointer"
            >
              清除所有篩選
            </button>
          )}
        </div>
      ) : viewMode === 'cards' ? (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((entry) => (
            <ExecutiveCard key={`${entry.electionYear}-${entry.citySlug}`} entry={entry} />
          ))}
        </section>
      ) : (
        <section className="rounded-xl border border-[#E0DBD1] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F3EE] text-xs font-semibold text-stone-600 border-b border-[#E0DBD1]">
                <tr>
                  <th className="py-3 px-4">縣市</th>
                  <th className="py-3 px-4">當選人</th>
                  <th className="py-3 px-4">政黨</th>
                  <th className="py-3 px-4 text-right">{yearFilter} 得票數</th>
                  <th className="py-3 px-4 text-right">得票率</th>
                  <th className="py-3 px-4 text-right">投票率</th>
                  <th className="py-3 px-4 text-right">政見</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filtered.map((entry) => (
                  <tr
                    key={`${entry.electionYear}-${entry.citySlug}`}
                    tabIndex={0}
                    onClick={() => navigate(`/executive/${entry.profileSlug}?year=${entry.electionYear}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        navigate(`/executive/${entry.profileSlug}?year=${entry.electionYear}`)
                      }
                    }}
                    className="hover:bg-[#F5F3EE]/70 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-semibold text-[#111315]">
                      {entry.cityName}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {entry.photoUrl ? (
                          <img
                            src={entry.photoUrl}
                            alt={entry.name}
                            className="h-8 w-8 rounded-full object-cover object-top border border-[#E0DBD1]"
                          />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-xs font-bold text-stone-600">
                            {entry.name.slice(0, 1)}
                          </div>
                        )}
                        <span className="font-bold text-[#111315]">{entry.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-stone-700">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: entry.partyColor || '#6B7280' }}
                        />
                        {entry.partyName.replace('及未經政黨推薦', '')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium">
                      {entry.votes.toLocaleString('zh-TW')}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-[#111315]">
                      {entry.votePercent.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-stone-600">
                      {entry.turnoutPercent !== null ? `${entry.turnoutPercent.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right text-xs text-stone-600">
                      {entry.policyCount > 0 ? `${entry.policyCount} 項` : entry.hasBulletin ? '圖檔' : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}

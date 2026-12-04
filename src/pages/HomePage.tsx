import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, LayoutGrid, Table as TableIcon, X } from 'lucide-react'
import { getElectionsByYear } from '../services/dataClient'
import type { ElectionCycleEntry, ElectionsByYear } from '../types/executive'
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
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)

  const chaptersRef = useRef<HTMLElement | null>(null)
  const sourcesRef = useRef<HTMLElement | null>(null)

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

  // Mount kit moment & diagram when HomePage mounts
  useEffect(() => {
    let cancelled = false
    const mountKit = async () => {
      try {
        const momentsPath = './assets/moments/moments.js'
        const momentsMod = await import(/* @vite-ignore */ momentsPath)
        if (!cancelled && chaptersRef.current && momentsMod.mount) {
          momentsMod.mount(chaptersRef.current)
        }
      } catch {
        // Fallback handled by .mo-safe
      }
      try {
        const diagramPath = './assets/diagrams/diagram.js'
        const dgMod = await import(/* @vite-ignore */ diagramPath)
        if (!cancelled && sourcesRef.current && dgMod.default?.auto) {
          dgMod.default.auto(sourcesRef.current)
        }
      } catch {
        // Diagram optional fallback
      }
    }
    void mountKit()
    return () => {
      cancelled = true
    }
  }, [])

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

    if (sortBy === 'votes_desc') return [...list].sort((a, b) => b.votes - a.votes)
    if (sortBy === 'percent_desc') return [...list].sort((a, b) => b.votePercent - a.votePercent)
    if (sortBy === 'turnout_desc') {
      return [...list].sort((a, b) => (b.turnoutPercent ?? 0) - (a.turnoutPercent ?? 0))
    }
    return list
  }, [currentYearEntries, search, partyFilter, cityTypeFilter, sortBy])

  const activeEntry: ElectionCycleEntry | undefined = useMemo(() => {
    if (!filtered.length) return undefined
    return filtered.find((e) => e.profileSlug === selectedSlug) ?? filtered[0]
  }, [filtered, selectedSlug])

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

  const sourcesDiagramSpec = JSON.stringify({
    layout: 'hub',
    centre: { label: '台灣地方首長', sub: '22 縣市整合索引' },
    nodes: [
      { id: 'cec', label: '中選會資料庫', sub: 'db.cec.gov.tw' },
      { id: 'bulletin', label: '官方選舉公報', sub: 'bulletin.cec.gov.tw' },
      { id: 'datagov', label: '政府開放資料', sub: 'data.gov.tw' },
      { id: 'wikidata', label: 'Wikidata', sub: '公開肖像與連結' },
    ],
  })

  return (
    <>
      {/* Screen 1: Split Hero */}
      <section className="hero hero--split" data-enter aria-labelledby="hero-h">
        <div className="wrap">
          <div className="hero-text grid hero__grid">
            <div className="hero__text span-5">
              <p className="hero__kicker">
                <span className="dot" aria-hidden="true" />
                收錄 2014 至 2026 年共 4 屆地方選舉
              </p>
              <h1 id="hero-h">台灣 22 縣市長選舉與政見資料平台</h1>
              <p className="hero__lead">
                彙整六都與十六縣市長歷屆得票數、得票率、官方選舉公報政見與政府開放資料關聯，支援即時瀏覽與跨區比較。
              </p>
              <div className="btn-row">
                <Link className="btn btn--primary" to="/compare">
                  比較跨區首長
                </Link>
                <a className="btn btn--secondary" href="#overview">
                  瀏覽 22 縣市
                </a>
              </div>
            </div>

            <div className="hero__media span-6 start-7">
              <div className="hero__panel" role="img" aria-label="全台 22 縣市選舉席次與得票預覽">
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="t-label" style={{ color: 'var(--muted)' }}>
                      {yearFilter} 年地方首長席次分佈
                    </span>
                    <span className="t-label tabular-nums" style={{ color: 'var(--accent)' }}>
                      平均投票率 {avgTurnout !== null ? `${avgTurnout.toFixed(1)}%` : '—'}
                    </span>
                  </div>

                  <div
                    className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full gap-0.5"
                    style={{ background: 'var(--bg)' }}
                  >
                    {partyDistribution.map(([party, info]) => (
                      <div
                        key={party}
                        style={{
                          width: `${(info.count / Math.max(1, currentYearEntries.length)) * 100}%`,
                          backgroundColor: info.color,
                        }}
                      />
                    ))}
                  </div>
                </div>

                <ul className="rows" style={{ margin: 0 }}>
                  {(currentYearEntries.slice(0, 5) || []).map((entry) => (
                    <li key={`${entry.electionYear}-${entry.citySlug}`}>
                      <span className="rows__name">
                        {entry.cityName} · {entry.name}
                        <small className="block font-normal" style={{ color: 'var(--muted)' }}>
                          {entry.partyName.replace('及未經政黨推薦', '')}
                        </small>
                      </span>
                      <span className="rows__value tabular-nums" style={{ color: 'var(--accent)' }}>
                        {entry.votePercent.toFixed(2)}%
                      </span>
                    </li>
                  ))}
                  {loading && (
                    <li>
                      <span className="rows__name">資料載入中…</span>
                      <span className="rows__value">—</span>
                    </li>
                  )}
                </ul>
              </div>

              <div className="ly-float">
                <div className="ly-float__row">
                  <span className="ly-live">官方資料優先</span>
                  <span className="tabular-nums">{currentYearEntries.length || 22} 席</span>
                </div>
                <div className="ly-float__title">中選會計票與選舉公報對照</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Screen 2–3: Interactive 22-City Explorer (app-frame) */}
      <section className="section" id="overview" style={{ '--h': 2 } as React.CSSProperties} aria-labelledby="overview-h">
        <div className="wrap">
          <div className="grid">
            <div className="span-5">
              <h2 id="overview-h">{yearFilter} 年 22 縣市長總覽</h2>
            </div>
            <div className="span-6 start-7">
              <p className="t-body" style={{ color: 'var(--muted)' }}>
                依選舉屆別、政黨或六都十六縣市篩選，點擊任一縣市可預覽當選得票與政見摘要，或進入首長完整檔案。
              </p>
            </div>
          </div>

          {/* Controls Toolbar */}
          <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="inline-flex rounded-xl p-1"
                style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}
              >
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
                      className="tabular-nums rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer transition-colors"
                      style={{
                        background: active ? 'var(--accent)' : 'transparent',
                        color: active ? 'var(--accent-ink)' : 'var(--muted)',
                      }}
                    >
                      {yr} 年
                    </button>
                  )
                })}
              </div>

              <div className="relative min-w-[200px]">
                <Search
                  className="absolute left-3 top-2.5 h-4 w-4"
                  style={{ color: 'var(--muted)' }}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜尋縣市或首長姓名..."
                  className="w-full rounded-xl pl-9 pr-8 py-2 text-sm focus:outline-none"
                  style={{
                    background: 'var(--surface)',
                    border: '1px solid var(--line)',
                    color: 'var(--ink)',
                  }}
                />
                {search && (
                  <button
                    type="button"
                    aria-label="清除搜尋"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-2.5 cursor-pointer"
                    style={{ color: 'var(--muted)' }}
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div
                className="inline-flex rounded-xl p-1"
                style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}
              >
                {[
                  { val: '全部', label: '全部' },
                  { val: '直轄市', label: '六都' },
                  { val: '縣市', label: '16 縣市' },
                ].map((lv) => {
                  const active = cityTypeFilter === lv.val
                  return (
                    <button
                      key={lv.val}
                      type="button"
                      onClick={() => setCityTypeFilter(lv.val)}
                      className="rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer transition-colors"
                      style={{
                        background: active ? 'var(--ink)' : 'transparent',
                        color: active ? 'var(--bg)' : 'var(--muted)',
                      }}
                    >
                      {lv.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="t-label tabular-nums" style={{ color: 'var(--muted)' }}>
                {filtered.length} / {currentYearEntries.length} 縣市 · 總得票{' '}
                {totalWinnerVotes.toLocaleString('zh-TW')}
              </span>

              <select
                aria-label="排序方式"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="rounded-xl px-3 py-2 text-sm font-medium focus:outline-none"
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  color: 'var(--ink)',
                }}
              >
                <option value="default">排序：縣市順序</option>
                <option value="percent_desc">排序：得票率高→低</option>
                <option value="votes_desc">排序：得票數高→低</option>
                <option value="turnout_desc">排序：投票率高→低</option>
              </select>

              <div
                className="inline-flex rounded-xl p-1"
                style={{ background: 'var(--surface)', border: '1px solid var(--line)' }}
              >
                <button
                  type="button"
                  aria-label="卡片檢視"
                  onClick={() => setViewMode('cards')}
                  className="rounded-lg p-1.5 cursor-pointer"
                  style={{
                    background: viewMode === 'cards' ? 'var(--ink)' : 'transparent',
                    color: viewMode === 'cards' ? 'var(--bg)' : 'var(--muted)',
                  }}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="表格檢視"
                  onClick={() => setViewMode('table')}
                  className="rounded-lg p-1.5 cursor-pointer"
                  style={{
                    background: viewMode === 'table' ? 'var(--ink)' : 'transparent',
                    color: viewMode === 'table' ? 'var(--bg)' : 'var(--muted)',
                  }}
                >
                  <TableIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Party Filter Pills */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {partyDistribution.map(([party, info]) => {
              const active = partyFilter === party
              return (
                <button
                  key={party}
                  type="button"
                  onClick={() => setPartyFilter(active ? '全部' : party)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium transition-colors cursor-pointer"
                  style={{
                    background: active ? 'var(--ink)' : 'var(--surface)',
                    color: active ? 'var(--bg)' : 'var(--ink)',
                    border: '1px solid var(--line)',
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: info.color }}
                  />
                  <span>{party.replace('及未經政黨推薦', '')}</span>
                  <span className="tabular-nums font-medium">{info.count}</span>
                </button>
              )
            })}
          </div>

          {/* App Frame: List + Detail / Grid */}
          <div className="app ui fill" role="region" aria-label="22 縣市長互動瀏覽視窗">
            {/* Left List Pane */}
            <div className="app__pane app__pane--list">
              <div
                className="px-4 py-3 flex items-center justify-between"
                style={{ borderBottom: '1px solid var(--line)' }}
              >
                <span className="t-label" style={{ color: 'var(--muted)' }}>
                  縣市列表
                </span>
                <span className="t-label tabular-nums" style={{ color: 'var(--muted)' }}>
                  {filtered.length} 筆
                </span>
              </div>
              <div className="app__scroll p-2 space-y-1">
                {loading && (
                  <div className="p-4 text-sm" style={{ color: 'var(--muted)' }}>
                    載入選舉資料中…
                  </div>
                )}
                {error && (
                  <div className="p-4 text-sm text-red-400 space-y-2">
                    <p>載入失敗：{error}</p>
                    <button
                      type="button"
                      onClick={() => void loadData()}
                      className="btn btn--secondary"
                    >
                      重新載入
                    </button>
                  </div>
                )}
                {!loading &&
                  !error &&
                  filtered.map((entry) => {
                    const isSelected = activeEntry?.profileSlug === entry.profileSlug
                    return (
                      <button
                        key={`${entry.electionYear}-${entry.citySlug}`}
                        type="button"
                        onClick={() => setSelectedSlug(entry.profileSlug)}
                        className="w-full text-left px-3 py-2.5 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        style={{
                          background: isSelected ? 'var(--bg)' : 'transparent',
                          border: isSelected ? '1px solid var(--line)' : '1px solid transparent',
                        }}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: entry.partyColor || '#6B7280' }}
                            />
                            <span className="text-sm font-medium truncate" style={{ color: 'var(--ink)' }}>
                              {entry.cityName} · {entry.name}
                            </span>
                          </div>
                          <div className="text-xs pl-4 truncate" style={{ color: 'var(--muted)' }}>
                            {entry.partyName.replace('及未經政黨推薦', '')}
                          </div>
                        </div>
                        <span
                          className="tabular-nums text-sm font-medium shrink-0"
                          style={{ color: isSelected ? 'var(--accent)' : 'var(--ink)' }}
                        >
                          {entry.votePercent.toFixed(1)}%
                        </span>
                      </button>
                    )
                  })}
              </div>
            </div>

            {/* Right Content Pane */}
            <div className="app__pane app__pane--open">
              {activeEntry && (
                <div
                  className="px-5 py-4 flex flex-wrap items-center justify-between gap-4"
                  style={{ borderBottom: '1px solid var(--line)', background: 'var(--bg)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {activeEntry.photoUrl ? (
                      <img
                        src={activeEntry.photoUrl}
                        alt={activeEntry.name}
                        className="h-12 w-12 rounded-lg object-cover object-top shrink-0"
                        style={{ border: '1px solid var(--line)' }}
                      />
                    ) : (
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-lg font-editorial text-lg shrink-0"
                        style={{ border: '1px solid var(--line)', color: 'var(--muted)' }}
                      >
                        {activeEntry.name.slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="t-label" style={{ color: 'var(--muted)' }}>
                        {activeEntry.cityName} · {activeEntry.partyName.replace('及未經政黨推薦', '')}
                      </div>
                      <div className="t-card truncate" style={{ color: 'var(--ink)' }}>
                        {activeEntry.name} — {activeEntry.votes.toLocaleString('zh-TW')} 票（
                        {activeEntry.votePercent.toFixed(2)}%）
                      </div>
                    </div>
                  </div>
                  <Link
                    to={`/executive/${activeEntry.profileSlug}?year=${activeEntry.electionYear}`}
                    className="btn btn--secondary"
                  >
                    查看完整檔案
                  </Link>
                </div>
              )}

              <div className="app__scroll p-5">
                {filtered.length === 0 ? (
                  <div className="p-8 text-center text-base" style={{ color: 'var(--muted)' }}>
                    無符合條件的縣市資料
                  </div>
                ) : viewMode === 'cards' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filtered.map((entry) => (
                      <ExecutiveCard
                        key={`${entry.electionYear}-${entry.citySlug}`}
                        entry={entry}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead style={{ borderBottom: '1px solid var(--line)', color: 'var(--muted)' }}>
                        <tr>
                          <th className="py-2.5 px-3 font-medium">縣市</th>
                          <th className="py-2.5 px-3 font-medium">當選人</th>
                          <th className="py-2.5 px-3 font-medium">政黨</th>
                          <th className="py-2.5 px-3 text-right font-medium">得票數</th>
                          <th className="py-2.5 px-3 text-right font-medium">得票率</th>
                          <th className="py-2.5 px-3 text-right font-medium">投票率</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((entry) => (
                          <tr
                            key={`${entry.electionYear}-${entry.citySlug}`}
                            onClick={() =>
                              navigate(`/executive/${entry.profileSlug}?year=${entry.electionYear}`)
                            }
                            className="cursor-pointer transition-colors hover:opacity-80"
                            style={{ borderBottom: '1px solid var(--line)' }}
                          >
                            <td className="py-3 px-3 font-medium">{entry.cityName}</td>
                            <td className="py-3 px-3 font-medium">{entry.name}</td>
                            <td className="py-3 px-3" style={{ color: 'var(--muted)' }}>
                              {entry.partyName.replace('及未經政黨推薦', '')}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums">
                              {entry.votes.toLocaleString('zh-TW')}
                            </td>
                            <td
                              className="py-3 px-3 text-right tabular-nums font-medium"
                              style={{ color: 'var(--accent)' }}
                            >
                              {entry.votePercent.toFixed(2)}%
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums" style={{ color: 'var(--muted)' }}>
                              {entry.turnoutPercent !== null ? `${entry.turnoutPercent.toFixed(1)}%` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Screen 4–5: Pinned Chapters Moment on Inverse Band */}
      <section
        ref={chaptersRef}
        className="section ground-inverse"
        id="chapters"
        style={{ '--h': 2 } as React.CSSProperties}
        data-moment="pinned-chapters"
        aria-labelledby="chapters-h"
      >
        <div className="wrap mo-pc__grid">
          <div className="mo-pc__text">
            <h2 id="chapters-h">三層公開資料核對流程</h2>
            <ol className="mo-pc__steps">
              <li className="mo-pc__step">
                <h3>中選會得票與投票率統計</h3>
                <p>
                  串接中央選舉委員會選舉資料庫，彙整 2014 至 2026 年各縣市當選人得票數、得票率與選區投票率。
                </p>
                <figure className="mo-pc__visual">
                  <div className="flex items-center justify-between">
                    <span className="t-label" style={{ color: 'var(--p-muted)' }}>
                      STEP 01 · 中選會資料庫
                    </span>
                    <span className="t-label" style={{ color: 'var(--p-accent)' }}>
                      官方確認資料
                    </span>
                  </div>
                  <div className="my-6 space-y-3">
                    <div className="t-h3">2014 – 2026 四屆地方首長選舉</div>
                    <p className="t-body" style={{ color: 'var(--p-muted)' }}>
                      涵蓋 6 直轄市與 16 縣市，支援瀏覽器端 CORS 即時核對中選會靜態 JSON 計票紀錄。
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-4 pt-4" style={{ borderTop: '1px solid rgba(255,255,255,0.12)' }}>
                    <div>
                      <div className="t-label" style={{ color: 'var(--p-muted)' }}>收錄縣市</div>
                      <div className="t-h3 tabular-nums">22</div>
                    </div>
                    <div>
                      <div className="t-label" style={{ color: 'var(--p-muted)' }}>選舉屆別</div>
                      <div className="t-h3 tabular-nums">4 屆</div>
                    </div>
                    <div>
                      <div className="t-label" style={{ color: 'var(--p-muted)' }}>資料層級</div>
                      <div className="t-h3">官方</div>
                    </div>
                  </div>
                </figure>
              </li>

              <li className="mo-pc__step">
                <h3>官方選舉公報政見原件</h3>
                <p>
                  收錄中選會選舉公報文字與掃描公報連結；圖片式公報絕不臆測轉錄，直接提供原件查閱。
                </p>
                <figure className="mo-pc__visual">
                  <div className="flex items-center justify-between">
                    <span className="t-label" style={{ color: 'var(--p-muted)' }}>
                      STEP 02 · 官方選舉公報
                    </span>
                    <span className="t-label" style={{ color: 'var(--p-accent)' }}>
                      官方文件中的政見
                    </span>
                  </div>
                  <div className="my-6 space-y-3">
                    <div className="t-h3">保留原文與掃描公報原件</div>
                    <p className="t-body" style={{ color: 'var(--p-muted)' }}>
                      每一項政見皆標示所屬選舉年度與公報頁次，文字型公報提供完整條列，圖檔型公報附原始連結。
                    </p>
                  </div>
                  <div className="pt-4 t-label" style={{ borderTop: '1px solid rgba(255,255,255,0.12)', color: 'var(--p-muted)' }}>
                    來源：bulletin.cec.gov.tw · 嚴禁編造或臆測文字
                  </div>
                </figure>
              </li>

              <li className="mo-pc__step">
                <h3>政府開放資料施政關聯</h3>
                <p>
                  依政見主題比對 data.gov.tw 公開資料集，僅呈現主題相關性，絕不宣稱政見已完成或判定履行率。
                </p>
                <figure className="mo-pc__visual">
                  <div className="flex items-center justify-between">
                    <span className="t-label" style={{ color: 'var(--p-muted)' }}>
                      STEP 03 · 政府資料開放平台
                    </span>
                    <span className="t-label" style={{ color: 'var(--p-accent)' }}>
                      主題關聯比對
                    </span>
                  </div>
                  <div className="my-6 space-y-3">
                    <div className="t-h3">政見主題與公開施政資料集對照</div>
                    <p className="t-body" style={{ color: 'var(--p-muted)' }}>
                      自動媒合縣市政府於 data.gov.tw 發布的交通、社福、教育與環境資料集，供公民自行查證。
                    </p>
                  </div>
                  <div className="pt-4 t-label" style={{ borderTop: '1px solid rgba(255,255,255,0.12)', color: 'var(--p-muted)' }}>
                    來源：data.gov.tw · 僅供主題比對參考
                  </div>
                </figure>
              </li>
            </ol>
          </div>
          <div className="mo-pc__visuals frame" />
        </div>
      </section>

      {/* Screen 6: Data Sources & Diagram */}
      <section
        ref={sourcesRef}
        className="section"
        id="sources"
        style={{ '--h': 1 } as React.CSSProperties}
        aria-labelledby="sources-h"
      >
        <div className="wrap grid grid--middle">
          <div className="span-5">
            <h2 id="sources-h">資料來源分級與驗證原則</h2>
            <p className="t-body mt-4" style={{ color: 'var(--muted)' }}>
              介面明確標註每一筆資料的來源層級，純前端靜態部署於 GitHub Pages 與 Vercel，不設私有資料庫。
            </p>
            <ul className="rows mt-6">
              <li>
                <span className="rows__name">官方確認資料</span>
                <span className="rows__value" style={{ color: 'var(--accent)' }}>中選會計票</span>
              </li>
              <li>
                <span className="rows__name">官方文件中的政見</span>
                <span className="rows__value">選舉公報</span>
              </li>
              <li>
                <span className="rows__name">第三方整理資料</span>
                <span className="rows__value">Wikidata</span>
              </li>
              <li>
                <span className="rows__name">資料尚未取得</span>
                <span className="rows__value" style={{ color: 'var(--muted)' }}>保留空缺標示</span>
              </li>
            </ul>
          </div>

          <div className="span-6 start-7">
            <div className="card m-nolift">
              <div className="panel">
                <div className="dg" data-diagram={sourcesDiagramSpec} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Screen 7: Open FAQ */}
      <section className="section" id="faq" style={{ '--h': 1 } as React.CSSProperties} aria-labelledby="faq-h">
        <div className="wrap">
          <h2 id="faq-h">常見問題</h2>
          <div className="faq mt-8">
            <div className="faq__item">
              <h3 className="t-card">資料更新頻率與 2026 年選舉支援方式為何？</h3>
              <p className="t-body" style={{ color: 'var(--muted)' }}>
                平台透過自動化腳本定期同步中選會資料庫與選舉公報，並內建瀏覽器端即時核對機制，可直接比對中選會公開 JSON。
              </p>
            </div>
            <div className="faq__item">
              <h3 className="t-card">為什麼部分縣市長沒有文字政見？</h3>
              <p className="t-body" style={{ color: 'var(--muted)' }}>
                早期或特定縣市選舉公報為掃描圖檔，平台不以 OCR 臆測文字，而是直接標示為「附公報原件」並提供官方公報連結。
              </p>
            </div>
            <div className="faq__item">
              <h3 className="t-card">政見與政府開放資料的關聯代表政見達成嗎？</h3>
              <p className="t-body" style={{ color: 'var(--muted)' }}>
                不代表。施政資料集關聯僅依關鍵字與施政領域進行主題媒合，平台絕不對任何政見作履行率或達成度判定。
              </p>
            </div>
            <div className="faq__item">
              <h3 className="t-card">可以自由使用或部署這份資料與程式碼嗎？</h3>
              <p className="t-body" style={{ color: 'var(--muted)' }}>
                本專案採 GPL-3.0 授權開源釋出，純前端靜態架構可直接建置並部署至 GitHub Pages 或 Vercel。
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

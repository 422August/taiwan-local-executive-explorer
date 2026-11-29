import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { getExecutiveProfile } from '../services/dataClient'
import type { ExecutiveProfile } from '../types/executive'
import { ElectionChart } from '../components/ElectionChart'
import { CareerTimeline } from '../components/CareerTimeline'
import { PolicySection } from '../components/PolicySection'
import { PolicyGovernanceLinks } from '../components/PolicyGovernanceLinks'

export function ExecutiveDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const [searchParams] = useSearchParams()
  const requestedYear = Number(searchParams.get('year') || 0)

  const [profile, setProfile] = useState<ExecutiveProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedRaceIdx, setSelectedRaceIdx] = useState(0)

  useEffect(() => {
    if (!slug) return
    setLoading(true)
    setError(null)
    getExecutiveProfile(slug)
      .then((data) => {
        setProfile(data)
        if (requestedYear > 0) {
          const matchIdx = data.elections.findIndex(
            (r) =>
              r.electionYear === requestedYear &&
              (r.subjectId === 'C1' || r.subjectId === 'C2'),
          )
          setSelectedRaceIdx(matchIdx >= 0 ? matchIdx : 0)
        } else {
          setSelectedRaceIdx(0)
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : '載入失敗'))
      .finally(() => setLoading(false))
  }, [slug, requestedYear])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-52 rounded-2xl bg-stone-200/70 animate-pulse" />
        <div className="h-80 rounded-xl bg-stone-200/70 animate-pulse" />
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="rounded-xl border border-red-300 bg-red-50 p-6 space-y-3 text-sm text-red-900">
        <p className="font-semibold">無法取得首長資料：{error ?? '查無此資料'}</p>
        <Link to="/" className="inline-flex items-center gap-1 text-[#1B3B5A] underline">
          <ArrowLeft className="h-4 w-4" /> 返回全台總覽
        </Link>
      </div>
    )
  }

  const selectedRace = profile.elections[selectedRaceIdx] ?? profile.elections[0]

  return (
    <div className="space-y-8">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-[#111315]"
        >
          <ArrowLeft className="h-4 w-4" /> 返回全台總覽
        </Link>
      </div>

      {/* Editorial Dossier Header */}
      <section className="rounded-2xl border border-[#E0DBD1] bg-white p-6 sm:p-8">
        <div className="flex flex-col md:flex-row gap-6 sm:gap-8">
          <div className="shrink-0 flex flex-col items-start gap-2">
            {profile.photoUrl ? (
              <img
                src={profile.photoUrl}
                alt={profile.name}
                className="h-36 w-28 sm:h-44 sm:w-36 rounded-xl object-cover object-top border border-[#E0DBD1] bg-stone-100"
              />
            ) : (
              <div className="flex h-36 w-28 sm:h-44 sm:w-36 items-center justify-center rounded-xl border border-[#E0DBD1] bg-stone-100 font-editorial text-4xl font-bold text-stone-500">
                {profile.name.slice(0, 1)}
              </div>
            )}
            {profile.photoAttributionUrl && (
              <a
                href={profile.photoAttributionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-stone-400 hover:text-[#1B3B5A] hover:underline"
              >
                Wikimedia Commons <ExternalLink className="h-2.5 w-2.5" />
              </a>
            )}
          </div>

          <div className="flex-1 space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-bold uppercase tracking-widest text-[#1B3B5A]">
                  {profile.title}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-0.5 text-xs font-semibold text-stone-800">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: profile.partyColor || '#6B7280' }}
                  />
                  {profile.partyName}
                </span>
              </div>
              <h1 className="mt-1.5 font-editorial text-3xl sm:text-5xl font-bold text-[#111315]">
                {profile.name}
              </h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-stone-100 py-4 text-sm">
              <div>
                <div className="text-xs text-stone-500">最近當選任期</div>
                <div className="mt-0.5 font-semibold tabular-nums text-[#111315]">
                  {profile.termStart} ～ {profile.termEnd}
                </div>
              </div>
              <div>
                <div className="text-xs text-stone-500">出生年 / 最高學歷</div>
                <div className="mt-0.5 font-semibold tabular-nums text-[#111315]">
                  {profile.birthYear ? `${profile.birthYear} 年` : '未載明'} ·{' '}
                  {profile.education || '未載明'}
                </div>
              </div>
              <div>
                <div className="text-xs text-stone-500">公開參選次數</div>
                <div className="mt-0.5 font-semibold tabular-nums text-[#111315]">
                  {profile.elections.length} 次（{profile.electionYears.join('、')}）
                </div>
              </div>
            </div>

            {profile.termNote && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs sm:text-sm text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{profile.termNote}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {profile.socialLinks.length === 0 ? (
                <span className="text-xs text-stone-400">公開社群連結：沒有</span>
              ) : (
                profile.socialLinks.map((s) => (
                  <a
                    key={`${s.platform}-${s.url}`}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E0DBD1] bg-[#F5F3EE]/60 px-3 py-1 text-xs font-medium text-[#111315] hover:border-[#111315] hover:bg-white transition-colors"
                  >
                    {s.label} <ExternalLink className="h-3 w-3 text-stone-400" />
                  </a>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Sticky Election Switcher */}
      <div className="sticky top-16 z-20 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 bg-[#F5F3EE]/95 backdrop-blur-md border-b border-[#E0DBD1] py-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-xs font-semibold text-stone-500 shrink-0 mr-1">
            切換選舉紀錄：
          </span>
          {profile.elections.map((race, idx) => {
            const active = idx === selectedRaceIdx
            return (
              <button
                key={race.themeId}
                type="button"
                onClick={() => setSelectedRaceIdx(idx)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#111315] text-white'
                    : 'bg-white border border-[#E0DBD1] text-stone-700 hover:border-[#111315]'
                }`}
              >
                <span className="tabular-nums">{race.electionYear}</span> {race.office}
                {race.isElected ? ' · 當選' : ' · 未當選'}
              </button>
            )
          })}
        </div>
      </div>

      {/* 2-Column Editorial Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Main Column */}
        <div className="lg:col-span-8 space-y-10">
          {selectedRace && (
            <section className="space-y-5">
              <div className="border-t-2 border-[#111315] pt-4 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-2xl font-bold text-[#111315]">
                    {selectedRace.electionName}
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
                    投票日期：{selectedRace.voteDate} · 選舉區：{selectedRace.constituency} · 參選職務：
                    {selectedRace.office}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                    selectedRace.isElected
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {selectedRace.isElected && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {selectedRace.isElected ? '當選' : '未當選'}
                </span>
              </div>

              {/* 4-Metric Scoreboard */}
              <div className="rounded-xl border border-[#E0DBD1] bg-white p-5 grid grid-cols-2 sm:grid-cols-4 gap-5">
                <div>
                  <div className="text-xs text-stone-500">個人得票數</div>
                  <div className="mt-1 tabular-nums text-2xl font-bold text-[#111315]">
                    {selectedRace.votes.toLocaleString('zh-TW')}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">個人得票率</div>
                  <div className="mt-1 tabular-nums text-2xl font-bold text-[#1B3B5A]">
                    {selectedRace.votePercent.toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">選區投票率</div>
                  <div className="mt-1 tabular-nums text-2xl font-bold text-[#111315]">
                    {selectedRace.turnoutPercent !== null
                      ? `${selectedRace.turnoutPercent.toFixed(2)}%`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">選舉人數 / 有效票</div>
                  <div className="mt-1.5 tabular-nums text-sm font-semibold text-stone-700">
                    {selectedRace.electorate
                      ? selectedRace.electorate.toLocaleString('zh-TW')
                      : '—'}{' '}
                    /{' '}
                    {selectedRace.validVotes
                      ? selectedRace.validVotes.toLocaleString('zh-TW')
                      : '—'}
                  </div>
                </div>
              </div>

              <ElectionChart
                selectedRace={selectedRace}
                allRaces={profile.elections}
                executiveName={profile.name}
              />

              {/* Candidate Breakdown Table */}
              <div className="rounded-xl border border-[#E0DBD1] bg-white overflow-hidden">
                <div className="px-5 py-3.5 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#111315]">
                    同屆候選人得票明細
                  </h3>
                  <a
                    href={selectedRace.source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1B3B5A] hover:underline"
                  >
                    中選會原始資料 <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F5F3EE] text-xs font-semibold text-stone-600 border-b border-[#E0DBD1]">
                      <tr>
                        <th className="py-2.5 px-4">號次</th>
                        <th className="py-2.5 px-4">候選人</th>
                        <th className="py-2.5 px-4">推薦政黨</th>
                        <th className="py-2.5 px-4 text-right">得票數</th>
                        <th className="py-2.5 px-4 text-right">得票率</th>
                        <th className="py-2.5 px-4 text-center">結果</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {selectedRace.candidates.map((c) => {
                        const isTarget = c.name.includes(profile.name)
                        return (
                          <tr
                            key={`${c.candNo}-${c.name}`}
                            className={isTarget ? 'bg-[#1B3B5A]/5 font-semibold' : ''}
                          >
                            <td className="py-2.5 px-4 tabular-nums text-stone-500">
                              {c.candNo}
                            </td>
                            <td className="py-2.5 px-4 text-[#111315]">{c.name}</td>
                            <td className="py-2.5 px-4">
                              <span className="inline-flex items-center gap-1.5 text-xs">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: c.partyColor || '#6B7280' }}
                                />
                                {c.partyName}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums">
                              {c.votes.toLocaleString('zh-TW')}
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums">
                              {c.votePercent.toFixed(2)}%
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              {c.isElected ? (
                                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                                  當選
                                </span>
                              ) : (
                                <span className="text-xs text-stone-400">—</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {profile.recalls.length > 0 && (
                <div className="rounded-xl border border-[#E0DBD1] bg-white p-4 text-sm space-y-2">
                  <div className="font-semibold text-[#111315]">相關罷免案紀錄</div>
                  {profile.recalls.map((rc) => (
                    <div
                      key={rc.themeId}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-700"
                    >
                      <span>
                        {rc.title}（{rc.voteDate}）— 結果：<strong>{rc.result}</strong>
                      </span>
                      <a
                        href={rc.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1B3B5A] hover:underline"
                      >
                        中選會資料 <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Policy Platforms for Selected Election */}
          {selectedRace && (
            <section className="space-y-4">
              <div className="border-t-2 border-[#111315] pt-4">
                <h2 className="font-editorial text-2xl font-bold text-[#111315]">
                  選舉公報與政策政見
                </h2>
              </div>
              <PolicySection race={selectedRace} />
            </section>
          )}

          {/* Policy & Governance Document Links */}
          {selectedRace && (
            <section className="space-y-4">
              <div className="border-t-2 border-[#111315] pt-4">
                <h2 className="font-editorial text-2xl font-bold text-[#111315]">
                  政見與公開施政資訊關聯
                </h2>
              </div>
              <PolicyGovernanceLinks
                race={selectedRace}
                officialDocuments={profile.officialDocuments}
                cityName={profile.cityName}
              />
            </section>
          )}
        </div>

        {/* Right Sticky Career Timeline Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-32 space-y-4">
          <div className="border-t-2 border-[#111315] pt-4">
            <h2 className="font-editorial text-xl font-bold text-[#111315]">
              政治與公共經歷
            </h2>
          </div>
          <CareerTimeline items={profile.career} />
        </aside>
      </div>
    </div>
  )
}

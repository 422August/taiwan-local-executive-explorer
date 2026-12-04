import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import type { ElectionCycleEntry } from '../types/executive'

interface ExecutiveCardProps {
  entry: ElectionCycleEntry
}

export function ExecutiveCard({ entry }: ExecutiveCardProps) {
  const shortParty = entry.partyName.replace('及未經政黨推薦', '')

  return (
    <Link
      to={`/executive/${entry.profileSlug}?year=${entry.electionYear}`}
      className="group flex h-full flex-col justify-between rounded-xl border border-[#E0DBD1] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#111315] hover:shadow-[0_10px_28px_-14px_rgba(17,19,21,0.22)] active:scale-[0.99] no-underline text-inherit"
    >
      <div>
        <div className="flex items-start gap-4">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E0DBD1] bg-stone-100">
            {entry.photoUrl ? (
              <img
                src={entry.photoUrl}
                alt={entry.name}
                loading="lazy"
                className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.04]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-editorial text-2xl font-bold text-stone-500">
                {entry.name.slice(0, 1)}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wider text-stone-600">
                {entry.cityName} · {entry.cityType === '直轄市' ? '直轄市' : '縣市'}
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-stone-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#111315]" />
            </div>

            <h2 className="mt-0.5 font-editorial text-2xl font-bold text-[#111315] truncate group-hover:text-[#1B3B5A]">
              {entry.name}
            </h2>

            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.partyColor || '#6B7280' }}
              />
              <span className="truncate">{shortParty}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-stone-100">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-stone-500">
                {entry.electionYear} 年當選得票
              </div>
              <div className="tabular-nums text-lg font-bold text-[#111315]">
                {entry.votes.toLocaleString('zh-TW')}
                <span className="ml-1 text-xs font-normal text-stone-500">票</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-medium text-stone-500">得票率</div>
              <div className="tabular-nums text-2xl font-bold tracking-tight text-[#111315]">
                {entry.votePercent.toFixed(2)}
                <span className="text-sm font-semibold text-stone-500">%</span>
              </div>
            </div>
          </div>

          <div className="mt-2.5 h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, entry.votePercent)}%`,
                backgroundColor: entry.partyColor || '#1B3B5A',
              }}
            />
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-stone-600 tabular-nums">
            <span>
              任期 {entry.termStart.slice(0, 4)}–{entry.termEnd.slice(0, 4)}
            </span>
            {entry.turnoutPercent !== null && (
              <span>投票率 {entry.turnoutPercent.toFixed(1)}%</span>
            )}
          </div>

          {entry.termNote && (
            <p className="mt-2 rounded-md bg-amber-50/80 px-2.5 py-1.5 text-xs text-amber-900 border border-amber-200/80 line-clamp-2">
              {entry.termNote}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-600">
        <span>{entry.electionCount} 屆參選紀錄</span>
        <span className="font-semibold text-[#1B3B5A]">
          {entry.policyCount > 0
            ? `${entry.policyCount} 項政見`
            : entry.hasBulletin
              ? '附公報原件'
              : '—'}
        </span>
      </div>
    </Link>
  )
}

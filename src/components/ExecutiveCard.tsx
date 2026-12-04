import { Link } from 'react-router-dom'
import type { ElectionCycleEntry } from '../types/executive'

interface ExecutiveCardProps {
  entry: ElectionCycleEntry
}

export function ExecutiveCard({ entry }: ExecutiveCardProps) {
  const shortParty = entry.partyName.replace('及未經政黨推薦', '')

  return (
    <Link
      to={`/executive/${entry.profileSlug}?year=${entry.electionYear}`}
      className="card group flex flex-col justify-between p-5 no-underline text-inherit"
      style={{
        background: 'var(--bg)',
        border: '1px solid var(--line)',
        borderRadius: 'var(--r-md)',
      }}
    >
      <div>
        <div className="flex items-start gap-4">
          <div
            className="h-16 w-16 shrink-0 overflow-hidden"
            style={{
              borderRadius: 'var(--r-sm)',
              border: '1px solid var(--line)',
              background: 'var(--surface)',
            }}
          >
            {entry.photoUrl ? (
              <img
                src={entry.photoUrl}
                alt={entry.name}
                loading="lazy"
                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center font-editorial text-xl"
                style={{ color: 'var(--muted)' }}
              >
                {entry.name.slice(0, 1)}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="t-label" style={{ color: 'var(--muted)' }}>
                {entry.cityName} · {entry.cityType === '直轄市' ? '直轄市' : '縣市'}
              </span>
              <svg
                className="m-arrow shrink-0"
                viewBox="0 0 12 12"
                width="12"
                height="12"
                aria-hidden="true"
                style={{ color: 'var(--muted)' }}
              >
                <path className="m-arrow__stem" d="M1 6h8" stroke="currentColor" fill="none" />
                <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" stroke="currentColor" fill="none" />
              </svg>
            </div>

            <h3 className="mt-1 t-card truncate" style={{ color: 'var(--ink)' }}>
              {entry.name}
            </h3>

            <div className="mt-1.5 inline-flex items-center gap-1.5 t-label" style={{ color: 'var(--muted)' }}>
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.partyColor || '#6B7280' }}
              />
              <span className="truncate">{shortParty}</span>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3" style={{ borderTop: '1px solid var(--line)' }}>
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="t-label" style={{ color: 'var(--muted)' }}>
                {entry.electionYear} 年當選得票
              </div>
              <div className="tabular-nums text-base font-medium" style={{ color: 'var(--ink)' }}>
                {entry.votes.toLocaleString('zh-TW')} 票
              </div>
            </div>
            <div className="text-right">
              <div className="t-label" style={{ color: 'var(--muted)' }}>
                得票率
              </div>
              <div className="tabular-nums text-xl font-medium" style={{ color: 'var(--accent)' }}>
                {entry.votePercent.toFixed(2)}%
              </div>
            </div>
          </div>

          <div
            className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full"
            style={{ background: 'var(--surface)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, entry.votePercent)}%`,
                backgroundColor: entry.partyColor || 'var(--accent)',
              }}
            />
          </div>
        </div>
      </div>

      <div
        className="mt-3 pt-2.5 flex items-center justify-between t-label"
        style={{ borderTop: '1px solid var(--line)', color: 'var(--muted)' }}
      >
        <span>{entry.electionCount} 屆參選紀錄</span>
        <span style={{ color: 'var(--ink)' }}>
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

import { ExternalLink } from 'lucide-react'
import type { CareerItem } from '../types/executive'

interface CareerTimelineProps {
  items: CareerItem[]
}

export function CareerTimeline({ items }: CareerTimelineProps) {
  if (!items.length) {
    return (
      <div className="rounded-xl border border-[#E0DBD1] bg-white p-5 text-sm text-stone-500">
        尚無公開經歷
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-[#E0DBD1] bg-white p-5">
      <div className="relative pl-5 space-y-5 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-[#E0DBD1]">
        {items.map((item, idx) => (
          <div key={`${item.role}-${idx}`} className="relative">
            <span
              className={`absolute -left-[20px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${
                item.tier === 'official'
                  ? 'bg-[#111315]'
                  : item.tier === 'official_bulletin'
                    ? 'bg-[#1B3B5A]'
                    : 'bg-stone-400'
              }`}
            />
            <div className="text-[11px] font-medium text-stone-500 tabular-nums">
              {item.periodText}
            </div>
            <h4 className="mt-0.5 text-sm font-bold text-[#111315] leading-snug">
              {item.role}
            </h4>
            <div className="text-xs text-stone-600 mt-0.5">{item.organization}</div>
            <a
              href={item.source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#1B3B5A] hover:underline"
            >
              {item.source.label} <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        ))}
      </div>
    </div>
  )
}

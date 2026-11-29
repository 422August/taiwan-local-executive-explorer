import { useEffect, useState } from 'react'
import { ExternalLink, FileText, Image as ImageIcon, X } from 'lucide-react'
import { POLICY_CATEGORIES, type ElectionRecord, type PolicyCategory } from '../types/executive'

interface PolicySectionProps {
  race: ElectionRecord
}

export function PolicySection({ race }: PolicySectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<PolicyCategory | '全部'>('全部')
  const [showBulletinCrop, setShowBulletinCrop] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  useEffect(() => {
    setSelectedCategory('全部')
    setShowBulletinCrop(false)
    setLightboxOpen(false)
  }, [race.themeId])

  const policies = race.policies ?? []
  const counts = new Map<PolicyCategory, number>()
  for (const cat of POLICY_CATEGORIES) counts.set(cat, 0)
  for (const p of policies) {
    counts.set(p.category, (counts.get(p.category) ?? 0) + 1)
  }

  const filtered =
    selectedCategory === '全部'
      ? policies
      : policies.filter((p) => p.category === selectedCategory)

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#E0DBD1] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#1B3B5A]">
              {race.electionYear} 年選舉公報
            </div>
            <h3 className="mt-0.5 font-editorial text-lg sm:text-xl font-bold text-[#111315]">
              {race.electionYear} 年 {race.electionName}（{race.office}）選舉公報與政見
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {race.bulletinCropImage && (
              <button
                type="button"
                onClick={() => setShowBulletinCrop((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0DBD1] bg-[#F5F3EE] px-3 py-2 text-xs font-semibold text-[#111315] hover:border-[#111315] cursor-pointer transition-colors"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                {showBulletinCrop ? '收合公報原件' : '檢視公報原件截圖'}
              </button>
            )}
            {race.bulletinUrl && (
              <a
                href={race.bulletinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#111315] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1B3B5A] transition-colors"
              >
                <FileText className="h-3.5 w-3.5" />
                官方公報 PDF
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {showBulletinCrop && race.bulletinCropImage && (
          <div className="mt-4 border-t border-stone-100 pt-4">
            <img
              src={`./${race.bulletinCropImage}`}
              alt={`${race.electionYear} 年${race.constituency}官方選舉公報`}
              onClick={() => setLightboxOpen(true)}
              className="max-w-full rounded-lg border border-[#E0DBD1] bg-white cursor-zoom-in"
              title="點擊放大檢視"
            />
          </div>
        )}
      </div>

      {policies.length === 0 ? (
        <div className="rounded-xl border border-[#E0DBD1] bg-white p-5 space-y-4">
          <div className="text-sm font-semibold text-[#111315]">沒有</div>
          {race.bulletinCropImage && !showBulletinCrop && (
            <img
              src={`./${race.bulletinCropImage}`}
              alt={`${race.electionYear} 年${race.constituency}官方選舉公報`}
              onClick={() => setLightboxOpen(true)}
              className="max-w-full rounded-lg border border-[#E0DBD1] bg-white cursor-zoom-in"
              title="點擊放大檢視"
            />
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('全部')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === '全部'
                  ? 'bg-[#111315] text-white'
                  : 'bg-white border border-[#E0DBD1] text-stone-700 hover:border-[#111315]'
              }`}
            >
              全部 ({policies.length})
            </button>
            {POLICY_CATEGORIES.map((cat) => {
              const count = counts.get(cat) ?? 0
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#111315] text-white'
                      : count > 0
                        ? 'bg-white border border-[#E0DBD1] text-stone-700 hover:border-[#111315]'
                        : 'bg-stone-200/50 text-stone-400 cursor-default'
                  }`}
                >
                  {cat} ({count})
                </button>
              )
            })}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-[#E0DBD1] bg-white p-5 text-sm text-stone-500">
              沒有
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((p, idx) => (
                <article
                  key={p.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E0DBD1] bg-white p-5 hover:border-stone-400 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="rounded-md bg-[#1B3B5A]/10 px-2.5 py-0.5 text-xs font-semibold text-[#1B3B5A]">
                        {p.category}
                      </span>
                      <span className="tabular-nums text-xs font-semibold text-stone-300">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <h4 className="font-editorial text-base font-bold text-[#111315]">
                      {p.title}
                    </h4>
                    <p className="mt-2 text-sm text-stone-700 leading-7">
                      {p.content}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs text-stone-500">
                    <span>提出時間：{p.proposedAt}</span>
                    {p.sourceUrl && (
                      <a
                        href={p.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#1B3B5A] hover:underline"
                      >
                        {p.sourceLabel} <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {lightboxOpen && race.bulletinCropImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            aria-label="關閉預覽"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 top-4 rounded-full bg-white p-2 text-[#111315] hover:bg-stone-200 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={`./${race.bulletinCropImage}`}
            alt={`${race.electionYear} 年${race.constituency}官方選舉公報`}
            className="max-h-[90vh] max-w-[95vw] rounded-lg bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}

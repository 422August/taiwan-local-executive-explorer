import { ExternalLink, Link2, FolderOpen } from 'lucide-react'
import type { ElectionRecord, OfficialDocumentSummary } from '../types/executive'

interface PolicyGovernanceLinksProps {
  race: ElectionRecord
  officialDocuments: OfficialDocumentSummary[]
  cityName: string
}

export function PolicyGovernanceLinks({
  race,
  officialDocuments,
  cityName,
}: PolicyGovernanceLinksProps) {
  const policies = race.policies ?? []
  const linkedPolicies = policies.filter((p) => p.governanceLinks.length > 0)

  return (
    <div className="space-y-5">
      {linkedPolicies.length === 0 ? (
        <div className="rounded-xl border border-[#E0DBD1] bg-white p-5 text-sm font-medium text-[#111315]">
          沒有
        </div>
      ) : (
        <div className="space-y-4">
          {linkedPolicies.map((pol) => (
            <div
              key={pol.id}
              className="rounded-xl border border-[#E0DBD1] bg-white p-5 space-y-3"
            >
              <div className="border-b border-stone-100 pb-2.5">
                <span className="text-xs font-semibold text-[#1B3B5A]">
                  {race.electionYear} 年政見 · {pol.category}
                </span>
                <h4 className="font-editorial text-base font-bold text-[#111315] mt-0.5">
                  {pol.title}
                </h4>
              </div>

              <div className="space-y-2.5">
                {pol.governanceLinks.map((link) => (
                  <div
                    key={`${pol.id}-${link.datasetId}`}
                    className="rounded-lg border border-stone-200/80 bg-[#F5F3EE]/60 p-3.5 text-xs sm:text-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="font-semibold text-[#111315] flex items-start gap-1.5">
                        <Link2 className="h-4 w-4 text-[#1B3B5A] shrink-0 mt-0.5" />
                        <span>{link.title}</span>
                      </div>
                      <span className="rounded bg-white border border-[#E0DBD1] px-2 py-0.5 text-[11px] font-medium text-stone-600">
                        {link.format || '開放資料'}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
                      <span>機關：{link.publisher}</span>
                      <span className="tabular-nums">
                        更新：{link.updatedDate || link.publishedDate || '—'}
                      </span>
                    </div>

                    <div className="mt-1 text-xs text-stone-600">
                      關聯方式：{link.matchMethod}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-4 text-xs font-medium">
                      <a
                        href={link.datasetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1B3B5A] hover:underline"
                      >
                        政府開放資料集 <ExternalLink className="h-3 w-3" />
                      </a>
                      {link.downloadUrl && (
                        <a
                          href={link.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-stone-700 hover:underline"
                        >
                          原始資料下載 <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-xl border border-[#E0DBD1] bg-white p-5">
        <div className="flex items-center gap-2 mb-3">
          <FolderOpen className="h-4 w-4 text-[#1B3B5A]" />
          <h4 className="font-editorial text-base font-bold text-[#111315]">
            {cityName}政府公開施政計畫與總預算資料集
          </h4>
        </div>

        {officialDocuments.length === 0 ? (
          <p className="text-sm font-medium text-[#111315]">沒有</p>
        ) : (
          <div className="divide-y divide-stone-100">
            {officialDocuments.map((doc) => (
              <div
                key={doc.datasetId}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm"
              >
                <div>
                  <div className="font-medium text-[#111315]">{doc.title}</div>
                  <div className="text-xs text-stone-500 mt-0.5">
                    {doc.publisher} · 更新：{doc.updatedDate || doc.publishedDate || '—'} · {doc.format}
                  </div>
                </div>
                <a
                  href={doc.datasetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#1B3B5A] font-medium hover:underline shrink-0 text-xs"
                >
                  檢視資料集 <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

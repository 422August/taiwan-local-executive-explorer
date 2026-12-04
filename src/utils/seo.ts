const DEFAULT_TITLE = '台灣地方首長選舉資料｜2014–2026 縣市長得票、選舉公報與政見'
const DEFAULT_DESCRIPTION =
  '收錄 2014 至 2026 年台灣 22 縣市長選舉得票數、得票率、投票率、官方選舉公報政見與歷年經歷，支援跨縣市比較與篩選。'

function setMetaContent(selector: string, content: string) {
  const el = document.querySelector<HTMLMetaElement>(selector)
  if (el) el.content = content
}

export function updatePageSeo(title?: string, description?: string) {
  const nextTitle = title || DEFAULT_TITLE
  const nextDesc = description || DEFAULT_DESCRIPTION
  document.title = nextTitle
  setMetaContent('meta[name="description"]', nextDesc)
  setMetaContent('meta[property="og:title"]', nextTitle)
  setMetaContent('meta[property="og:description"]', nextDesc)
  setMetaContent('meta[name="twitter:title"]', nextTitle)
  setMetaContent('meta[name="twitter:description"]', nextDesc)
}

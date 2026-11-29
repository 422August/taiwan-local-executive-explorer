import type {
  DatasetMeta,
  ElectionsByYear,
  ExecutiveProfile,
  ExecutiveSummary,
} from '../types/executive'

const profileCache = new Map<string, ExecutiveProfile>()
let indexCache: ExecutiveSummary[] | null = null
let byYearCache: ElectionsByYear | null = null
let metaCache: DatasetMeta | null = null

async function fetchJson<T>(relativePath: string): Promise<T> {
  const res = await fetch(relativePath)
  if (!res.ok) {
    throw new Error(`無法載入資料 (${res.status} ${res.statusText}): ${relativePath}`)
  }
  return (await res.json()) as T
}

export async function getDatasetMeta(): Promise<DatasetMeta> {
  if (metaCache) return metaCache
  metaCache = await fetchJson<DatasetMeta>('./data/meta.json')
  return metaCache
}

export async function getExecutivesIndex(): Promise<ExecutiveSummary[]> {
  if (indexCache) return indexCache
  indexCache = await fetchJson<ExecutiveSummary[]>('./data/executives-index.json')
  return indexCache
}

export async function getElectionsByYear(): Promise<ElectionsByYear> {
  if (byYearCache) return byYearCache
  byYearCache = await fetchJson<ElectionsByYear>('./data/elections-by-year.json')
  return byYearCache
}

export async function getExecutiveProfile(slug: string): Promise<ExecutiveProfile> {
  const cached = profileCache.get(slug)
  if (cached) return cached
  const profile = await fetchJson<ExecutiveProfile>(
    `./data/executives/${encodeURIComponent(slug)}.json`,
  )
  profileCache.set(slug, profile)
  return profile
}

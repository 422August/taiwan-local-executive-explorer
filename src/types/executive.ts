export type ProvenanceTier =
  | 'official'
  | 'official_bulletin'
  | 'third_party'
  | 'unavailable'

export type PolicyCategory =
  | '交通'
  | '教育'
  | '經濟與產業'
  | '社會福利'
  | '環境'
  | '都市發展'
  | '文化'
  | '治安'
  | '其他'

export const POLICY_CATEGORIES: PolicyCategory[] = [
  '交通',
  '教育',
  '經濟與產業',
  '社會福利',
  '環境',
  '都市發展',
  '文化',
  '治安',
  '其他',
]

export interface SourceRef {
  label: string
  url: string
  tier: ProvenanceTier
  accessedAt?: string
  note?: string
}

export interface ElectionCandidate {
  candNo: number
  candId?: number
  name: string
  partyName: string
  partyCode?: number
  partyColor?: string
  votes: number
  votePercent: number
  isElected: boolean
  birthYear?: string
  education?: string
}

export interface GovernanceDocLink {
  datasetId: string
  title: string
  publisher: string
  publishedDate: string
  updatedDate: string
  format: string
  datasetUrl: string
  downloadUrl: string
  description?: string
  matchMethod: string
  matchedKeywords: string[]
  tier: ProvenanceTier
}

export interface PolicyItem {
  id: string
  title: string
  content: string
  category: PolicyCategory
  proposedAt: string
  sourceLabel: string
  sourceUrl: string
  tier: ProvenanceTier
  governanceLinks: GovernanceDocLink[]
}

export interface ElectionRecord {
  themeId: string
  typeId: string
  subjectId: string
  legislatorTypeId?: string
  electionName: string
  electionYear: number
  voteDate: string
  office: string
  constituency: string
  isElected: boolean
  votes: number
  votePercent: number
  turnoutPercent: number | null
  validVotes: number | null
  invalidVotes: number | null
  totalVotesCast: number | null
  electorate: number | null
  candidates: ElectionCandidate[]
  bulletinUrl?: string | null
  bulletinCropImage?: string | null
  bulletinLabel?: string | null
  policies: PolicyItem[]
  source: SourceRef
}

export interface RecallRecord {
  themeId: string
  title: string
  voteDate: string
  result: string
  sourceUrl: string
}

export interface CareerItem {
  role: string
  organization: string
  periodText: string
  startDate?: string
  endDate?: string
  tier: ProvenanceTier
  source: SourceRef
}

export interface OfficialDocumentSummary {
  datasetId: string
  title: string
  publisher: string
  publishedDate: string
  updatedDate: string
  format: string
  datasetUrl: string
  downloadUrl: string
  description?: string
}

export interface SocialLink {
  platform: 'official_site' | 'facebook' | 'instagram' | 'x' | 'youtube'
  label: string
  url: string
  tier: ProvenanceTier
  sourceUrl: string
}

export interface ElectionCycleEntry {
  electionYear: number
  citySlug: string
  cityName: string
  cityType: '直轄市' | '縣市'
  profileSlug: string
  name: string
  title: string
  partyName: string
  partyColor: string
  termStart: string
  termEnd: string
  termNote?: string | null
  votes: number
  votePercent: number
  turnoutPercent: number | null
  photoUrl: string | null
  photoAttributionUrl?: string | null
  electionCount: number
  policyCount: number
  hasBulletin: boolean
  officialDocCount: number
}

export type ElectionsByYear = Record<string, ElectionCycleEntry[]>

export interface ExecutiveSummary {
  slug: string
  citySlug: string
  cityName: string
  cityType: '直轄市' | '縣市'
  prvCode: string
  cityCode: string
  name: string
  title: string
  partyName: string
  partyColor: string
  termStart: string
  termEnd: string
  termNote?: string | null
  latestElectionYear: number
  latestVotes: number
  latestVotePercent: number
  latestTurnoutPercent: number | null
  electionYears: number[]
  photoUrl: string | null
  photoAttributionUrl?: string | null
  birthYear: string | null
  education: string | null
  policyCount: number
  careerCount: number
  governanceLinkCount: number
  officialDocCount: number
}

export interface ExecutiveProfile extends ExecutiveSummary {
  wikidataId: string | null
  socialLinks: SocialLink[]
  elections: ElectionRecord[]
  recalls: RecallRecord[]
  career: CareerItem[]
  officialDocuments: OfficialDocumentSummary[]
  sources: SourceRef[]
  updatedAt: string
}

export interface DatasetMeta {
  generatedAt: string
  totalExecutives: number
  availableYears: number[]
  verifiedLiveEndpointC1: string
  verifiedLiveEndpointC2: string
  sources: SourceRef[]
}

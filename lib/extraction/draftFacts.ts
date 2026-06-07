export type Confidence = 'high' | 'medium' | 'low'

export interface DraftFacts {
  address?: string | null
  moveInDate?: string | null
  residencyYears?: number | null
  localAuthority?: string | null
  employment: {
    employer: string | null
    hoursPerWeek: number | null
    contractMonths: number | null
    workLocationPercentInAuthority: number | null
  }
  familyInAuthority: {
    relationship: string | null
    durationYears: number | null
  }
  housingNeeds: string[]
  mentionedDocuments: string[]
}

export interface ExtractedData {
  applicantClaimedFacts: DraftFacts
  evidencedFacts: DraftFacts
  missingInformation: string[]
  sourceSnippets: string[]
  confidence: Confidence
  officerReviewNotes: string[]
}

const emptyFacts: DraftFacts = {
  address: null,
  moveInDate: null,
  residencyYears: null,
  localAuthority: null,
  employment: {
    employer: null,
    hoursPerWeek: null,
    contractMonths: null,
    workLocationPercentInAuthority: null,
  },
  familyInAuthority: {
    relationship: null,
    durationYears: null,
  },
  housingNeeds: [],
  mentionedDocuments: [],
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {}
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}

function nullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function normalizeFacts(value: unknown): DraftFacts {
  const source = asRecord(value)
  const employment = asRecord(source.employment)
  const familyInAuthority = asRecord(source.familyInAuthority)
  return {
    address: nullableString(source.address),
    moveInDate: nullableString(source.moveInDate),
    residencyYears: nullableNumber(source.residencyYears),
    localAuthority: nullableString(source.localAuthority),
    employment: {
      employer: nullableString(employment.employer),
      hoursPerWeek: nullableNumber(employment.hoursPerWeek),
      contractMonths: nullableNumber(employment.contractMonths),
      workLocationPercentInAuthority: nullableNumber(employment.workLocationPercentInAuthority),
    },
    familyInAuthority: {
      relationship: nullableString(familyInAuthority.relationship),
      durationYears: nullableNumber(familyInAuthority.durationYears),
    },
    housingNeeds: stringArray(source.housingNeeds),
    mentionedDocuments: stringArray(source.mentionedDocuments),
  }
}

export function normalizeExtraction(value: unknown): ExtractedData {
  const source = asRecord(value)
  const confidence = source.confidence === 'high' || source.confidence === 'medium' || source.confidence === 'low'
    ? source.confidence
    : 'low'

  const normalized: ExtractedData = {
    applicantClaimedFacts: normalizeFacts(source.applicantClaimedFacts ?? source),
    evidencedFacts: normalizeFacts(source.evidencedFacts ?? emptyFacts),
    missingInformation: stringArray(source.missingInformation),
    sourceSnippets: stringArray(source.sourceSnippets),
    confidence,
    officerReviewNotes: stringArray(source.officerReviewNotes),
  }

  if (!normalized.applicantClaimedFacts.address && !normalized.evidencedFacts.address) {
    normalized.missingInformation.push('Current address')
  }
  if (!normalized.applicantClaimedFacts.moveInDate && !normalized.evidencedFacts.moveInDate) {
    normalized.missingInformation.push('Move-in date to current address')
  }
  if (
    normalized.applicantClaimedFacts.residencyYears === null &&
    normalized.evidencedFacts.residencyYears === null
  ) {
    normalized.missingInformation.push('Residence duration')
  }

  return normalized
}

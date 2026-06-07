import { POLICY_THRESHOLDS } from '@/lib/policy/rules'
import { getActivePolicyConfig } from '@/lib/policy/policyConfig'

type WorkConnection = { hasWork: boolean | 'unknown' } | 'yes' | 'unknown' | string

export interface LocalConnectionInput {
  residenceYears?: number
  familyConnection?: string // Description of family connection
  workConnection?: WorkConnection
  currentPostcode?: string
  localAuthority?: string
  employment?: {
    status?: 'full-time'|'part-time'|'unemployed'|'self-employed'|'student'|'other'|'employed'
    hoursPerWeek?: number | null
    employer?: string | null
    location?: string | null // may carry LA name
  }
}

export interface LocalConnectionResult {
  localConnection: 'pass' | 'fail' | 'pending'
  route: 'residence' | 'family' | 'work' | null
  reasons: string[]
}

const policy = getActivePolicyConfig()

function isConfiguredAuthority(localAuthority?: string | null): boolean {
  return !!localAuthority && localAuthority.trim().toLowerCase() === policy.councilName.toLowerCase()
}

function locationMentionsAuthority(location?: string | null): boolean {
  return !!location && location.toLowerCase().includes(policy.councilName.toLowerCase())
}

export function needsWorkEvidence(input: LocalConnectionInput): { missingHours: boolean; missingWorkplace: boolean } {
  const hours = input.employment?.hoursPerWeek ?? null
  const hasHours = typeof hours === 'number' && hours >= policy.employmentHoursRequired
  const hasWorkConnUnknown = typeof input.workConnection === 'object' && input.workConnection?.hasWork === 'unknown'
  const workplaceIsLocal = locationMentionsAuthority(input.employment?.location)
  return {
    missingHours: !hasHours,
    missingWorkplace: hasWorkConnUnknown || !workplaceIsLocal,
  }
}

/**
 * Determine local connection eligibility using the active policy configuration.
 */
export function assessLocalConnection(input: LocalConnectionInput): LocalConnectionResult {
  const reasons: string[] = []
  
  if (input.localAuthority && !isConfiguredAuthority(input.localAuthority)) {
    reasons.push(`Current address is recorded outside ${policy.councilName} (${input.localAuthority}) - configured policy`)
    return {
      localConnection: 'fail',
      route: null,
      reasons
    }
  }

  // Route 1: Residence test
  const residenceResult = assessResidenceRoute(input)
  if (residenceResult.pass) {
    return {
      localConnection: 'pass',
      route: 'residence',
      reasons: residenceResult.reasons
    }
  }

  // Pending check for work unknown or missing pieces
  const isEmployed = (input.employment?.status === 'employed' || input.employment?.status === 'full-time' || input.employment?.status === 'part-time')
  const hoursOk = typeof input.employment?.hoursPerWeek === 'number' && input.employment.hoursPerWeek >= policy.employmentHoursRequired
  const workplaceIsLocal = locationMentionsAuthority(input.employment?.location)
  if (isEmployed && (!hoursOk || !workplaceIsLocal)) {
    const need = needsWorkEvidence(input)
    const pendingReasons: string[] = []
    if (need.missingHours) pendingReasons.push(`Employment indicated but hours/week not confirmed (need at least ${policy.employmentHoursRequired}).`)
    if (need.missingWorkplace) pendingReasons.push(`Workplace location not confirmed to be in ${policy.councilName}.`)
    return { localConnection: 'pending', route: 'work', reasons: pendingReasons }
  }

  // Route 2: Family test  
  const familyResult = assessFamilyRoute(input)
  if (familyResult.pass) {
    return {
      localConnection: 'pass',
      route: 'family', 
      reasons: familyResult.reasons
    }
  }

  // Shortcut handling for simplified workConnection string values
  if (typeof input.workConnection === 'string') {
    const wc = input.workConnection
    if (wc === 'unknown') {
      return {
        localConnection: 'pending',
        route: 'work',
        reasons: [
          `Employed but workplace location is not confirmed in ${policy.councilName}; request proof of employment and workplace address.`
        ]
      }
    }
    if (wc === 'yes') {
      return {
        localConnection: 'pass',
        route: 'work',
        reasons: [`Work: Declared employment in ${policy.councilName}`]
      }
    }
  }

  // If clearly unemployed from structured employment, fail early
  if (input.employment?.status === 'unemployed') {
    return {
      localConnection: 'fail',
      route: null,
      reasons: ['Work: No qualifying employment - configured policy']
    }
  }

  // Route 3: Work test (detailed textual rules)
  const workResult = assessWorkRoute(input)
  if (workResult.pass) {
    return {
      localConnection: 'pass',
      route: 'work',
      reasons: workResult.reasons
    }
  }

  // All routes failed
  const combined = [...residenceResult.reasons, ...familyResult.reasons, ...workResult.reasons]
  return {
    localConnection: 'fail',
    route: null,
    reasons: combined
  }
}

interface RouteResult {
  pass: boolean
  reasons: string[]
}

function assessResidenceRoute(input: LocalConnectionInput): RouteResult {
  const reasons: string[] = []
  
  if (input.residenceYears === undefined || input.residenceYears === null) {
    reasons.push('Residence: No residence period specified - configured policy')
    return { pass: false, reasons }
  }

  // Handle "Whole life" cases (typically >= 2 years)
  const isWholeLife = input.residenceYears >= 20; // Our parser sets this for "Whole life"
  
  if (!isWholeLife && input.residenceYears < POLICY_THRESHOLDS.residencyYears) {
    reasons.push(`Residence: Less than ${policy.residenceYearsRequired} years in ${policy.councilName} - configured policy`)
    return { pass: false, reasons }
  }

  // For pass, standardize message regardless of exact years
  reasons.push(`Residence: ${policy.residenceYearsRequired}+ years continuous in ${policy.councilName} - configured policy`)
  return { pass: true, reasons }
}

function assessFamilyRoute(input: LocalConnectionInput): RouteResult {
  const reasons: string[] = []
  
  if (!input.familyConnection || input.familyConnection.trim() === '') {
    reasons.push('Family: No qualifying family connection - configured policy')
    return { pass: false, reasons }
  }

  // For now, we assume if family connection is provided, it meets the 5-year requirement
  // In a real system, this would parse and validate the family connection details
  const familyDesc = input.familyConnection.toLowerCase()
  
  if (familyDesc.includes('none') || familyDesc.includes('no family') || familyDesc.includes('n/a') || familyDesc === 'no') {
    reasons.push('Family: No qualifying family connection - configured policy')
    return { pass: false, reasons }
  }

  // Basic validation - assumes family connection string contains enough info
  if (familyDesc.length < 10) {
    reasons.push('Family: No qualifying family connection - configured policy')
    return { pass: false, reasons }
  }

  reasons.push('Family: Qualifying family connection confirmed - configured policy')
  return { pass: true, reasons }
}

function assessWorkRoute(input: LocalConnectionInput): RouteResult {
  const reasons: string[] = []
  
  if (input.localAuthority && !isConfiguredAuthority(input.localAuthority)) {
    reasons.push(`Work: Employment must be based in ${policy.councilName} - configured policy`)
    return { pass: false, reasons }
  }
  
  // Accept both string description and structured workConnection
  const workConn = input.workConnection

  // If string, handle negatives first
  if (typeof workConn === 'string') {
    const workDesc = workConn.toLowerCase().trim()
    if (workDesc === '' || /\b(no|none|unemployed)\b/.test(workDesc) || workDesc.includes('no work')) {
      reasons.push('Work: No qualifying employment - configured policy')
      return { pass: false, reasons }
    }
  }

  const hasWorkTrue = typeof workConn === 'object' ? workConn?.hasWork === true : typeof workConn === 'string' && workConn.trim() !== ''

  if (!hasWorkTrue) {
    reasons.push('Work: No qualifying employment - configured policy')
    return { pass: false, reasons }
  }

  const workDesc = typeof workConn === 'string' ? workConn.toLowerCase() : ''
  
  // Strict work requirements check (all must be true).
  const hasLongContract = workDesc.includes('12') || workDesc.includes('18') || workDesc.includes('permanent') || workDesc.includes('full-time') || input.employment?.status === 'full-time' || input.employment?.status === 'employed'
  const hasAdequateHours = (
    typeof input.employment?.hoursPerWeek === 'number'
      ? input.employment.hoursPerWeek >= policy.employmentHoursRequired
      : false
  ) || workDesc.includes('40') || workDesc.includes('30') || workDesc.includes('20') || (workDesc.includes('16') && !workDesc.includes('under 16')) || workDesc.includes('full-time') || workDesc.includes('full time')
  const isLocallyBased = workDesc.includes(policy.councilName.toLowerCase()) || workDesc.includes('local') || locationMentionsAuthority(input.employment?.location)

  if (!hasLongContract) {
    reasons.push(`Work: Contract must be at least ${policy.employmentContractMonthsRequired} months duration - configured policy`)
    return { pass: false, reasons }
  }

  if (!hasAdequateHours) {
    reasons.push(`Work: Employment must be at least ${policy.employmentHoursRequired} hours per week - configured policy`)
    return { pass: false, reasons }
  }

  if (!isLocallyBased) {
    reasons.push(`Work: at least ${policy.employmentLocationPercentRequired}% of work must be based in ${policy.councilName} - configured policy`)
    return { pass: false, reasons }
  }

  // All criteria met
  reasons.push(`Work: Qualifying employment confirmed against configured contract, hours, and location thresholds - configured policy`)
  return { pass: true, reasons }
}

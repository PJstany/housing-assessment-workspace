import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'fs'
import path from 'path'
import { defaultPolicyConfig, getActivePolicyConfig } from '@/lib/policy/policyConfig'
import { normalizeExtraction } from '@/lib/extraction/draftFacts'
import { extractionPrompt } from '@/app/api/gemini/extract/prompt'
import { generateEligibleBandEmail, generateNoLocalConnectionEmail } from '@/lib/emails/generator'
import { suggestEvidence } from '@/lib/evidence/suggest'

describe('neutral safety refactor', () => {
  it('loads generic default policy config', () => {
    const policy = getActivePolicyConfig()

    expect(policy).toEqual(defaultPolicyConfig)
    expect(policy.councilName).toBe('Example Local Authority')
    expect(policy.schemeName).toBe('Housing Assessment Workspace')
    expect(policy.residenceYearsRequired).toBe(2)
    expect(policy.familyYearsRequired).toBe(5)
    expect(policy.employmentContractMonthsRequired).toBe(12)
    expect(policy.employmentHoursRequired).toBe(16)
    expect(policy.employmentLocationPercentRequired).toBe(70)
  })

  it('keeps old council branding out of generic source files', () => {
    const roots = ['app', 'components', 'lib', 'emails', 'data', 'README.md', 'prisma/schema.prisma']
    const forbidden = [
      String.fromCharCode(83, 111, 117, 116, 104) + String.fromCharCode(32, 71, 108, 111, 117, 99, 101, 115, 116, 101, 114, 115, 104, 105, 114, 101),
      'Home' + 'Choice',
      'familyIn' + String.fromCharCode(83, 71),
      'basedIn' + String.fromCharCode(83, 71) + 'Percent',
      'parse' + 'S' + 'gHome' + 'Choice',
      'S' + 'gParseResult',
      'legacy' + 'Parser',
    ]

    const files = roots.flatMap((root) => collectFiles(path.join(process.cwd(), root)))
    const offenders = files.flatMap((file) => {
      const text = readFileSync(file, 'utf8')
      return forbidden.filter((term) => text.includes(term)).map((term) => `${path.relative(process.cwd(), file)}: ${term}`)
    })

    expect(offenders).toEqual([])
  })

  it('normalizes AI extraction as draft facts with null missing numbers and no decisions', () => {
    const normalized = normalizeExtraction({
      applicantClaimedFacts: {
        address: 'ADDRESS_PLACEHOLDER',
        employment: { employer: 'Example Employer' },
        familyInAuthority: {},
      },
      confidence: 'medium',
      sourceSnippets: ['Applicant states address'],
    })

    expect(normalized.applicantClaimedFacts.employment.hoursPerWeek).toBeNull()
    expect(normalized.applicantClaimedFacts.employment.contractMonths).toBeNull()
    expect(normalized.applicantClaimedFacts.employment.workLocationPercentInAuthority).toBeNull()
    expect(normalized).toHaveProperty('applicantClaimedFacts')
    expect(normalized).toHaveProperty('evidencedFacts')
    expect(normalized).toHaveProperty('missingInformation')
    expect(normalized).toHaveProperty('sourceSnippets')
    expect(normalized).toHaveProperty('confidence', 'medium')
    expect(normalized).toHaveProperty('officerReviewNotes')
    expect(normalized).not.toHaveProperty('eligible')
    expect(normalized).not.toHaveProperty('band')
    expect(normalized).not.toHaveProperty('localConnectionDecision')
  })

  it('instructs AI extraction to avoid decisions', () => {
    expect(extractionPrompt).toContain('Extract draft facts only')
    expect(extractionPrompt).toContain('Do not make eligibility')
    expect(extractionPrompt).toContain('Use null for missing numbers')
  })

  it('escapes generated email HTML and keeps a neutral tone', () => {
    const email = generateEligibleBandEmail({
      firstName: '<Applicant>',
      lastName: 'Example & Co',
      reasons: ['<script>alert(1)</script>'],
      localConnectionReasons: ['Residence < confirmed'],
      bandReasons: ['Need > threshold'],
      requiredEvidence: [{ description: 'ID & address <proof>' }],
      isBandC: true,
      hasOutstandingEvidence: true,
    })

    expect(email.bodyRaw).toContain('&lt;Applicant&gt;')
    expect(email.bodyRaw).toContain('Example &amp; Co')
    expect(email.bodyRaw).toContain('Residence &lt; confirmed')
    expect(email.bodyRaw).toContain('ID &amp; address &lt;proof&gt;')
    expect(email.bodyRaw).not.toContain('<script>')
    expect(email.bodyRaw).not.toContain('Congratulations')
    expect(email.bodyRaw).not.toContain('Welcome to')
    expect(email.bodyRaw).toContain('Your application has been assessed and registered in Band')
  })

  it('keeps no-local-connection email neutral', () => {
    const email = generateNoLocalConnectionEmail({
      firstName: 'Applicant',
      lastName: 'Example',
      reasons: ['No route confirmed'],
    })

    expect(email.bodyRaw).toContain('local connection has not been established')
    expect(email.bodyRaw).not.toContain('Congratulations')
    expect(email.bodyRaw).not.toContain('Welcome to')
  })

  it('does not crash evidence suggestions with malformed reasons', () => {
    const evidence = suggestEvidence({
      localConnection: 'pass',
      connectionRoute: 'residence',
      band: 'C',
      reasons: 'not-json',
    })

    expect(evidence.length).toBeGreaterThan(0)
    expect(evidence.some((item) => item.description.includes('required residence period'))).toBe(true)
  })
})

function collectFiles(target: string): string[] {
  const stat = statSync(target)
  if (stat.isFile()) return [target]

  return readdirSync(target).flatMap((entry) => {
    const child = path.join(target, entry)
    const childStat = statSync(child)
    if (childStat.isDirectory()) return collectFiles(child)
    return childStat.isFile() ? [child] : []
  })
}

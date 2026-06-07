import { prisma } from '@/lib/db'
import { getActivePolicyConfig } from '@/lib/policy/policyConfig'

export interface PolicyThresholds {
  residencyYears: number
  familyYears: number
  workMinMonths: number
  workMinHoursPerWeek: number
  workMinPercentageLocal: number
}

export interface PolicyRule {
  id: string
  category: string
  ruleKey: string
  description: string
  threshold: string
  section: string
}

const policy = getActivePolicyConfig()

// Compatibility thresholds from the active policy configuration.
export const POLICY_THRESHOLDS: PolicyThresholds = {
  residencyYears: policy.residenceYearsRequired,
  familyYears: policy.familyYearsRequired,
  workMinMonths: policy.employmentContractMonthsRequired,
  workMinHoursPerWeek: policy.employmentHoursRequired,
  workMinPercentageLocal: policy.employmentLocationPercentRequired,
}

// Generic priority-band triggers for the default policy pack.
export const BAND_C_CONDITIONS = [
  'lacking_facilities_sharing_kitchen_washing_facilities',
  'lacking_one_bedroom',
  'work_related_need'
] as const

export type BandCCondition = typeof BAND_C_CONDITIONS[number]

/**
 * Get policy rules from database
 */
export async function getPolicyRules(): Promise<PolicyRule[]> {
  return await prisma.policyRule.findMany({
    orderBy: [
      { category: 'asc' },
      { ruleKey: 'asc' }
    ]
  })
}

/**
 * Get policy rule by category and key
 */
export async function getPolicyRule(category: string, ruleKey: string): Promise<PolicyRule | null> {
  return await prisma.policyRule.findUnique({
    where: {
      category_ruleKey: {
        category,
        ruleKey
      }
    }
  })
}

/**
 * Seed policy rules into database
 */
export async function seedPolicyRules(): Promise<void> {
  const rules = [
    // Local connection rules from active policy defaults.
    {
      category: 'localConnection',
      ruleKey: 'residency_years',
      description: `Continuous residence in ${policy.councilName}`,
      threshold: String(policy.residenceYearsRequired),
      section: 'configured policy'
    },
    {
      category: 'localConnection',
      ruleKey: 'family_years',
      description: 'Parent/sibling/adult child continuous residence',
      threshold: String(policy.familyYearsRequired),
      section: 'configured policy'
    },
    {
      category: 'localConnection',
      ruleKey: 'work_months',
      description: 'Employment contract minimum duration',
      threshold: String(policy.employmentContractMonthsRequired),
      section: 'configured policy'
    },
    {
      category: 'localConnection',
      ruleKey: 'work_hours_per_week',
      description: 'Employment minimum hours per week',
      threshold: String(policy.employmentHoursRequired),
      section: 'configured policy'
    },
    {
      category: 'localConnection',
      ruleKey: 'work_local_percentage',
      description: `Employment based in ${policy.councilName}`,
      threshold: String(policy.employmentLocationPercentRequired),
      section: 'configured policy'
    },
    // Banding Rules
    {
      category: 'banding',
      ruleKey: 'band_c_lacking_facilities',
      description: 'Lacking facilities or sharing kitchen/washing facilities',
      threshold: 'true',
      section: 'configured policy'
    },
    {
      category: 'banding',
      ruleKey: 'band_c_lacking_bedroom',
      description: 'Lacking one bedroom',
      threshold: 'true',
      section: 'configured policy'
    },
    {
      category: 'banding',
      ruleKey: 'band_c_work_need',
      description: 'Work-related housing need',
      threshold: 'true',
      section: 'configured policy'
    },
    {
      category: 'banding',
      ruleKey: 'band_r_default',
      description: 'Default band if no A/B/C criteria met',
      threshold: 'true',
      section: 'configured policy'
    }
  ]

  for (const rule of rules) {
    await prisma.policyRule.upsert({
      where: {
        category_ruleKey: {
          category: rule.category,
          ruleKey: rule.ruleKey
        }
      },
      update: rule,
      create: rule
    })
  }

  if (process.env.NODE_ENV === 'development') {
    console.log(`Seeded ${rules.length} policy rules`)
  }
}

export interface PolicyEvidenceItem {
  description: string
  required: boolean
}

export interface HousingPolicyConfig {
  councilName: string
  schemeName: string
  residenceYearsRequired: number
  familyYearsRequired: number
  employmentContractMonthsRequired: number
  employmentHoursRequired: number
  employmentLocationPercentRequired: number
  allowedFamilyRelationships: string[]
  bandLabels: {
    priority: string
    registered: string
  }
  emailFooterPolicyReference: string
  evidence: {
    general: PolicyEvidenceItem[]
    residence: PolicyEvidenceItem[]
    family: PolicyEvidenceItem[]
    work: PolicyEvidenceItem[]
    banding: {
      lackingBedroom: PolicyEvidenceItem[]
      sharingFacilities: PolicyEvidenceItem[]
    }
  }
}

export const defaultPolicyConfig: HousingPolicyConfig = {
  councilName: 'Example Local Authority',
  schemeName: 'Housing Assessment Workspace',
  residenceYearsRequired: 2,
  familyYearsRequired: 5,
  employmentContractMonthsRequired: 12,
  employmentHoursRequired: 16,
  employmentLocationPercentRequired: 70,
  allowedFamilyRelationships: ['parent', 'sibling', 'adult child'],
  bandLabels: {
    priority: 'C',
    registered: 'Registered',
  },
  emailFooterPolicyReference:
    'This draft correspondence is based on the configured local policy thresholds and requires officer validation before use.',
  evidence: {
    general: [
      { description: 'Photo ID, such as a passport, driving licence, or national ID card', required: true },
      { description: 'Proof of current address from the last 3 months', required: true },
    ],
    residence: [
      { description: 'Address history evidence covering the required residence period', required: true },
      { description: 'Tenancy agreement, mortgage statement, or equivalent current address evidence', required: true },
      { description: 'Utility, address, or bank records spanning the residence period', required: false },
    ],
    family: [
      { description: 'Evidence of the family relationship', required: true },
      { description: 'Evidence that the family member lives in the authority area', required: true },
      { description: 'Evidence covering the required family residence period', required: true },
    ],
    work: [
      { description: 'Employment contract showing the required contract duration', required: true },
      { description: 'Evidence of weekly hours worked', required: true },
      { description: 'Employer evidence confirming work location within the authority area', required: true },
      { description: 'Recent payslips or equivalent employment evidence', required: false },
    ],
    banding: {
      lackingBedroom: [
        { description: 'Evidence of current accommodation size and household composition', required: true },
      ],
      sharingFacilities: [
        { description: 'Evidence confirming shared or unavailable kitchen or washing facilities facilities', required: true },
      ],
    },
  },
}

export function getActivePolicyConfig(): HousingPolicyConfig {
  return defaultPolicyConfig
}

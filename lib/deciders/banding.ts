import { BandCCondition } from '@/lib/policy/rules'
import { getActivePolicyConfig } from '@/lib/policy/policyConfig'

export interface BandingInput {
  lackingFacilities?: boolean      // Sharing kitchen/washing facilities
  lackingBedroom?: boolean         // Missing one bedroom
  workRelatedNeed?: boolean        // Work-related housing need
  circumstances?: string           // Additional circumstances
}

export interface BandingResult {
  band: 'C' | 'Registered'
  reasons: string[]
  triggeredConditions: BandCCondition[]
}

/**
 * Determine housing band using the active generic policy configuration.
 */
export function assessBanding(input: BandingInput): BandingResult {
  const policy = getActivePolicyConfig()
  const reasons: string[] = []
  const triggeredConditions: BandCCondition[] = []

  if (input.lackingFacilities) {
    triggeredConditions.push('lacking_facilities_sharing_kitchen_washing_facilities')
    reasons.push(`Band ${policy.bandLabels.priority}: Lacking facilities or sharing kitchen/washing facilities - configured policy`)
  }

  if (input.lackingBedroom) {
    triggeredConditions.push('lacking_one_bedroom')
    reasons.push(`Band ${policy.bandLabels.priority}: Lacking one bedroom - configured policy`)
  }

  if (input.workRelatedNeed) {
    triggeredConditions.push('work_related_need')
    reasons.push(`Band ${policy.bandLabels.priority}: Work-related housing need - configured policy`)
  }

  // Check circumstances for additional Band C triggers
  if (input.circumstances) {
    const circumstances = input.circumstances.toLowerCase()
    
    if (circumstances.includes('sharing') && (circumstances.includes('kitchen') || circumstances.includes('washing facilities'))) {
      if (!triggeredConditions.includes('lacking_facilities_sharing_kitchen_washing_facilities')) {
        triggeredConditions.push('lacking_facilities_sharing_kitchen_washing_facilities')
        reasons.push(`Band ${policy.bandLabels.priority}: Sharing facilities identified in circumstances - configured policy`)
      }
    }

    if (circumstances.includes('overcrowded') || circumstances.includes('bedroom')) {
      if (!triggeredConditions.includes('lacking_one_bedroom')) {
        triggeredConditions.push('lacking_one_bedroom')
        reasons.push(`Band ${policy.bandLabels.priority}: Bedroom need identified in circumstances - configured policy`)
      }
    }
  }

  // Determine final band
  if (triggeredConditions.length > 0) {
    return {
      band: policy.bandLabels.priority as 'C',
      reasons,
      triggeredConditions
    }
  }

  reasons.push(`Band ${policy.bandLabels.registered}: No priority band criteria met - configured policy`)
  return {
    band: 'Registered',
    reasons,
    triggeredConditions: []
  }
}

/**
 * Check if any Band C conditions are met
 */
export function hasAnyBandCCondition(input: BandingInput): boolean {
  return !!(input.lackingFacilities || input.lackingBedroom || input.workRelatedNeed)
}

/**
 * Get human-readable description for Band C condition
 */
export function getBandCConditionDescription(condition: BandCCondition): string {
  switch (condition) {
    case 'lacking_facilities_sharing_kitchen_washing_facilities':
      return 'Lacking facilities or sharing kitchen/washing facilities'
    case 'lacking_one_bedroom':
      return 'Lacking one bedroom'
    case 'work_related_need':
      return 'Work-related housing need'
    default:
      return condition
  }
}

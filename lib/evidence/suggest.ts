import { prisma } from '@/lib/db'
import { getActivePolicyConfig, PolicyEvidenceItem } from '@/lib/policy/policyConfig'

export interface EvidenceItem {
  description: string
  required: boolean
  category: string
}

export interface Assessment {
  localConnection: string
  connectionRoute: string | null
  band: string
  reasons: string
}

function toEvidenceItems(items: PolicyEvidenceItem[], category: string): EvidenceItem[] {
  return items.map((item) => ({
    description: item.description,
    required: item.required,
    category,
  }))
}

function parseReasons(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

/**
 * Suggest evidence items based on assessment results
 */
export function suggestEvidence(assessment: Assessment | null): EvidenceItem[] {
  const policy = getActivePolicyConfig()
  const suggestions: EvidenceItem[] = []

  suggestions.push(...toEvidenceItems(policy.evidence.general, 'general'))

  if (!assessment) {
    return suggestions
  }

  // Route-specific evidence
  if (assessment.localConnection === 'pass') {
    switch (assessment.connectionRoute) {
      case 'residence':
        suggestions.push(...toEvidenceItems(policy.evidence.residence, 'residence'))
        break

      case 'family':
        suggestions.push(...toEvidenceItems(policy.evidence.family, 'family'))
        break

      case 'work':
        suggestions.push(...toEvidenceItems(policy.evidence.work, 'work'))
        break
    }
  }

  // Band-specific evidence
  if (assessment.band === policy.bandLabels.priority) {
    const reasons = parseReasons(assessment.reasons)
    const priorityReasons = reasons.filter((reason) => reason.includes(`Band ${policy.bandLabels.priority}`))

    for (const reason of priorityReasons) {
      if (reason.includes('lacking one bedroom') || reason.includes('Bedroom need')) {
        suggestions.push(...toEvidenceItems(policy.evidence.banding.lackingBedroom, 'banding'))
      }

      if (reason.includes('sharing') || reason.includes('lacking facilities')) {
        suggestions.push(...toEvidenceItems(policy.evidence.banding.sharingFacilities, 'banding'))
      }
    }
  }

  return suggestions
}

/**
 * Create checklist items for an application based on assessment (idempotent)
 */
export async function generateSuggestions(applicationId: string): Promise<EvidenceItem[]> {
  // Check if checklist already has items
  const existingItems = await prisma.checklistItem.findMany({
    where: { applicationId }
  })

  if (existingItems.length > 0) {
    // Return existing items instead of creating new ones
    return existingItems.map(item => ({
      description: item.description,
      required: item.required,
      category: item.category
    }))
  }

  // Get the latest assessment
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: {
      assessments: {
        orderBy: { createdAt: 'desc' },
        take: 1
      }
    }
  })

  const assessment = application?.assessments[0] || null
  const suggestions = suggestEvidence(assessment)

  // Create checklist items
  for (const suggestion of suggestions) {
    await prisma.checklistItem.create({
      data: {
        applicationId,
        category: suggestion.category,
        description: suggestion.description,
        required: suggestion.required
      }
    })
  }

  return suggestions
}

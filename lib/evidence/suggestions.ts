import { prisma } from '@/lib/db'
import { getActivePolicyConfig, PolicyEvidenceItem } from '@/lib/policy/policyConfig'

export interface EvidenceItem {
  description: string
  required: boolean
  category: 'residence' | 'family' | 'work'
}

export interface EvidenceChecklist {
  residence: EvidenceItem[]
  family: EvidenceItem[]
  work: EvidenceItem[]
}

function toEvidenceItems(items: PolicyEvidenceItem[], category: EvidenceItem['category']): EvidenceItem[] {
  return items.map((item) => ({
    description: item.description,
    required: item.required,
    category,
  }))
}

/**
 * Get evidence suggestions based on local connection route
 */
export function getEvidenceSuggestions(route: 'residence' | 'family' | 'work' | null): EvidenceItem[] {
  const policy = getActivePolicyConfig()
  switch (route) {
    case 'residence':
      return toEvidenceItems(policy.evidence.residence, 'residence')
    case 'family':
      return toEvidenceItems(policy.evidence.family, 'family')
    case 'work':
      return toEvidenceItems(policy.evidence.work, 'work')
    default:
      return []
  }
}

/**
 * Get all evidence suggestions organized by category
 */
export function getAllEvidenceSuggestions(): EvidenceChecklist {
  const policy = getActivePolicyConfig()
  return {
    residence: toEvidenceItems(policy.evidence.residence, 'residence'),
    family: toEvidenceItems(policy.evidence.family, 'family'),
    work: toEvidenceItems(policy.evidence.work, 'work')
  }
}

/**
 * Create checklist items for an application
 */
export async function createChecklistItems(
  applicationId: string,
  route: 'residence' | 'family' | 'work' | null
): Promise<void> {
  if (!route) return

  const suggestions = getEvidenceSuggestions(route)
  
  for (const item of suggestions) {
    await prisma.checklistItem.create({
      data: {
        applicationId,
        category: item.category,
        description: item.description,
        required: item.required
      }
    })
  }
}

/**
 * Get checklist items for an application
 */
export async function getChecklistItems(applicationId: string) {
  return await prisma.checklistItem.findMany({
    where: { applicationId },
    orderBy: [
      { required: 'desc' },
      { category: 'asc' },
      { requestedAt: 'asc' }
    ]
  })
}

/**
 * Update checklist item received status
 */
export async function updateChecklistItem(
  itemId: string,
  received: boolean,
  notes?: string
) {
  return await prisma.checklistItem.update({
    where: { id: itemId },
    data: {
      receivedAt: received ? new Date() : null,
      notes
    }
  })
}

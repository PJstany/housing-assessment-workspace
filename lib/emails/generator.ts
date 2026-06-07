import { prisma } from '@/lib/db'
import { getActivePolicyConfig } from '@/lib/policy/policyConfig'

export interface EmailData {
  firstName: string
  lastName: string
  reasons: string[]
  localConnectionReasons?: string[]
  bandReasons?: string[]
  isBandC?: boolean
  hasOutstandingEvidence?: boolean
  requiredEvidence?: { description: string }[]
  optionalEvidence?: { description: string }[]
  // New fields for conditional paragraphs
  threatenedWithHomelessness?: boolean
  hasWorkConnection?: boolean
  hasFamilyConnection?: boolean
  localConnectionPassed?: boolean
  residencyMonths?: number // For minimum LC threshold check
}

export interface GeneratedEmail {
  subject: string
  bodyRaw: string
  type: 'noLocalConnection' | 'eligibleBandCOrR'
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function listItems(values: string[] = []): string {
  return values.map((value) => `<li>${escapeHtml(value)}</li>`).join('\n      ')
}

function evidenceItems(values: { description: string }[] = [], suffix: string): string {
  return values
    .map((item) => `<li>${escapeHtml(item.description)} ${escapeHtml(suffix)}</li>`)
    .join('\n      ')
}

/**
 * Generate "No Local Connection" refusal email
 */
export function generateNoLocalConnectionEmail(data: EmailData): GeneratedEmail {
  const policy = getActivePolicyConfig()
  const subject = `${policy.schemeName} - local connection review`
  const applicantName = `${escapeHtml(data.firstName)} ${escapeHtml(data.lastName)}`.trim()
  
  const bodyRaw = `
    <h1>${escapeHtml(policy.schemeName)} - local connection review</h1>
    
    <p>Dear ${applicantName},</p>
    
    <p>Your application has been reviewed against the configured local connection criteria. Based on the approved assessment data, a local connection has not been established.</p>
    
    <h3>Assessment Summary:</h3>
    <ul>
      ${listItems(data.reasons)}
    </ul>
    
    <h3>What this means:</h3>
    <p>The configured policy uses these local connection routes:</p>
    <ul>
      <li><strong>Residence:</strong> continuous residence in ${escapeHtml(policy.councilName)} for at least ${policy.residenceYearsRequired} years</li>
      <li><strong>Family:</strong> an allowed family relationship with residence in ${escapeHtml(policy.councilName)} for at least ${policy.familyYearsRequired} years</li>
      <li><strong>Employment:</strong> contract, hours, and work-location evidence meeting the configured thresholds</li>
    </ul>
    
    <h3>Next steps:</h3>
    <p>If your circumstances change and you believe you may now qualify for local connection, please contact us to reassess your application.</p>
    
    ${generateConditionalParagraphs(data)}
    
    <p>You can check which local authority covers your current postcode at: <a href="https://www.gov.uk/find-local-council">https://www.gov.uk/find-local-council</a></p>
    
    <p>Kind regards,<br>
    Housing casework team</p>
    
    <p><small>${escapeHtml(policy.emailFooterPolicyReference)}</small></p>
  `

  return {
    subject,
    bodyRaw,
    type: 'noLocalConnection'
  }
}

/**
 * Generate "Eligible Band C or R" confirmation email
 */
export function generateEligibleBandEmail(data: EmailData): GeneratedEmail {
  const policy = getActivePolicyConfig()
  const bandLabel = data.isBandC ? policy.bandLabels.priority : policy.bandLabels.registered
  const subject = `${policy.schemeName} - Band ${bandLabel}`
  const applicantName = `${escapeHtml(data.firstName)} ${escapeHtml(data.lastName)}`.trim()
  
  const bodyRaw = `
    <h1>${escapeHtml(policy.schemeName)} - assessment outcome</h1>
    
    <p>Dear ${applicantName},</p>
    
    <p>Your application has been assessed and registered in Band ${escapeHtml(bandLabel)}.</p>
    
    ${data.isBandC ? `
    <h3>Band ${escapeHtml(policy.bandLabels.priority)} allocation</h3>
    <p>You have been allocated to <strong>Band ${escapeHtml(policy.bandLabels.priority)}</strong> based on the approved assessment data:</p>
    <ul>
      ${listItems(data.bandReasons)}
    </ul>
    ` : `
    <h3>${escapeHtml(policy.bandLabels.registered)} band allocation</h3>
    <p>You have been allocated to the <strong>${escapeHtml(policy.bandLabels.registered)} Band</strong>. The approved assessment data does not identify a configured priority band trigger.</p>
    `}
    
    <h3>Local Connection Confirmed:</h3>
    <ul>
      ${listItems(data.localConnectionReasons)}
    </ul>
    
    ${data.hasOutstandingEvidence ? `
    <h3>Outstanding Evidence Required</h3>
    <p>To complete your registration, please provide the following documents:</p>
    <ul>
      ${evidenceItems(data.requiredEvidence, '(Required)')}
      ${evidenceItems(data.optionalEvidence, '(Optional)')}
    </ul>
    <p><strong>Please submit these documents as soon as possible to avoid delays in your housing application.</strong></p>
    ` : ''}
    
    <h3>What happens next:</h3>
    <ul>
      <li>You will be added to our housing register</li>
      <li>You can bid on suitable properties that become available</li>
      <li>${escapeHtml(data.isBandC ? `Band ${policy.bandLabels.priority} applications are considered under the configured priority rules` : `You will be considered alongside other ${policy.bandLabels.registered} Band applicants`)}</li>
      <li>We will contact you if we need any additional information</li>
    </ul>
    
    <h3>Important:</h3>
    <p>Please inform us immediately if your circumstances change, as this may affect your band allocation or eligibility.</p>
    
    <p>Kind regards,<br>
    Housing casework team</p>
    
    <p><small>${escapeHtml(policy.emailFooterPolicyReference)}</small></p>
  `

  return {
    subject,
    bodyRaw,
    type: 'eligibleBandCOrR'
  }
}

/**
 * Save generated email to database
 */
export async function saveEmail(
  assessmentId: string,
  generatedEmail: GeneratedEmail,
  polishedBody?: string
): Promise<string> {
  const email = await prisma.email.create({
    data: {
      assessmentId,
      type: generatedEmail.type,
      subject: generatedEmail.subject,
      bodyRaw: generatedEmail.bodyRaw,
      bodyPolished: polishedBody || null
    }
  })

  return email.id
}

/**
 * Get emails for an assessment
 */
export async function getEmailsForAssessment(assessmentId: string) {
  return await prisma.email.findMany({
    where: { assessmentId },
    orderBy: { createdAt: 'desc' }
  })
}

/**
 * Generate conditional paragraphs based on circumstances
 */
function generateConditionalParagraphs(data: EmailData): string {
  const policy = getActivePolicyConfig()
  const paragraphs: string[] = []

  // a) Threatened with homelessness + some LC hooks
  if (data.threatenedWithHomelessness) {
    const hasMinimumLcHooks = 
      (data.residencyMonths && data.residencyMonths >= 6) || // 6 months residence
      (data.residencyMonths && data.residencyMonths >= 36) || // 3 years residence  
      data.hasFamilyConnection ||
      data.hasWorkConnection

    if (hasMinimumLcHooks) {
      paragraphs.push(`
        <p><strong>Homelessness support:</strong> Because you told us you are threatened with homelessness, contact the relevant local housing advice service as soon as possible.</p>
      `)
    }
  }

  // b) LC fails by residence but has work connection
  if (!data.localConnectionPassed && data.hasWorkConnection) {
    paragraphs.push(`
      <p><strong>Employment route:</strong> You indicated you are working. To be considered under the employment route, provide contract, hours, and work-location evidence that meets the configured thresholds for ${escapeHtml(policy.councilName)}.</p>
    `)
  }

  // b2) Work connection unknown: guidance on evidence
  if (!data.localConnectionPassed && !data.hasWorkConnection) {
    paragraphs.push(`
      <p><strong>Employment evidence needed:</strong> Your application suggests you may be employed, but the approved assessment data does not confirm the workplace location. Please provide employment evidence that confirms contract duration, weekly hours, and work location.</p>
    `)
  }

  // c) LC fails by residence but has family connection
  if (!data.localConnectionPassed && data.hasFamilyConnection) {
    paragraphs.push(`
      <p><strong>Family route:</strong> You indicated you may have a family connection. Please provide evidence of the relationship and the family member's residence in ${escapeHtml(policy.councilName)} for the configured period.</p>
    `)
  }

  return paragraphs.join('\n    ')
}

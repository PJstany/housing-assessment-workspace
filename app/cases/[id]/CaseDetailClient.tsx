'use client'
import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

import { LocalConnectionCard } from "@/components/case/LocalConnectionCard"
import { BandingCard } from "@/components/case/BandingCard"
import { EvidenceCard } from "@/components/case/EvidenceCard"
import { EmailCard } from "@/components/case/EmailCard"
import { assessLocalConnection } from "@/lib/deciders/localConnection"
import { assessBanding } from "@/lib/deciders/banding"
import { generateNoLocalConnectionEmail, generateEligibleBandEmail, EmailData } from "@/lib/emails/generator"
// no direct prisma calls on client; use API endpoints instead
import { FileText, Wand2, Check, X, Trash2, Mail } from "lucide-react"
import { getHomelessnessAdvice } from "@/lib/deciders/homelessness"
import HomelessnessAdvice from "@/app/components/HomelessnessAdvice"
import { buildHomelessnessAdviceEmail, buildWorkEvidenceRequestEmail } from "@/lib/emails/templates"

interface CaseDetailClientProps {
  application: {
    id: string
    clientId: string
    residenceYears: number | null
    familyConnection: string | null
    workConnection: string | null
    currentPostcode: string | null
    localAuthority: string | null
    circumstances: string | null
    client: {
      firstName: string
      lastName: string
      email: string | null
    }
  }
  latestAssessment?: {
    id: string
    localConnection: string
    connectionRoute: string | null
    band: string
    reasons: string
  } | null
  checklistItems: Array<{
    id: string
    description: string
    required: boolean
    receivedAt: Date | null
    notes: string | null
    category: string
  }>
  emails: Array<{
    id: string
    type: string
    subject: string
    bodyRaw: string
    bodyPolished: string | null
    sentAt: Date | null
    createdAt: Date
  }>
}

export function CaseDetailClient({ 
  application, 
  latestAssessment, 
  checklistItems, 
  emails 
}: CaseDetailClientProps) {
  const router = useRouter()
  const [isAssessing, setIsAssessing] = useState(false)
  const [assessment, setAssessment] = useState(latestAssessment)
  const [items, setItems] = useState(checklistItems)
  const [emailList, setEmailList] = useState(emails)
  const [isExtracting, setIsExtracting] = useState(false)
  const [extractedData, setExtractedData] = useState<Record<string, unknown> | null>(null)
  const [showDiff, setShowDiff] = useState(false)
  const [missingFields, setMissingFields] = useState<string[]>([])
  const [isApplyingExtraction, setIsApplyingExtraction] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDeleteClient = async () => {
    setIsDeleting(true)
    try {
      const response = await fetch(`/api/clients/${application.clientId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        toast.success("Client and all related data deleted successfully")
        router.push('/cases')
      } else {
        const error = await response.json()
        toast.error(`Failed to delete client: ${error.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Failed to delete client:', error)
      toast.error('Failed to delete client. Please try again.')
    } finally {
      setIsDeleting(false)
      setShowDeleteDialog(false)
    }
  }

  const runAssessment = async () => {
    setIsAssessing(true)
    try {
      // Run local connection assessment
      const lcResult = assessLocalConnection({
        residenceYears: application.residenceYears || undefined,
        familyConnection: application.familyConnection || undefined,
        workConnection: application.workConnection || undefined,
        currentPostcode: application.currentPostcode || undefined,
        localAuthority: application.localAuthority || undefined
      })

      // Run banding assessment if LC passes
      let bandResult = null
      if (lcResult.localConnection === 'pass') {
        bandResult = assessBanding({
          lackingFacilities: false, // Would normally come from form
          lackingBedroom: application.circumstances?.toLowerCase().includes('overcrowded'),
          workRelatedNeed: false,
          circumstances: application.circumstances || undefined
        })
      }

      // Save assessment to database
      const response = await fetch(`/api/cases/${application.id}/assess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          localConnection: lcResult.localConnection,
          connectionRoute: lcResult.route,
          band: bandResult?.band || 'Registered',
          reasons: JSON.stringify([
            ...lcResult.reasons,
            ...(bandResult?.reasons || [])
          ])
        })
      })

      if (response.ok) {
        const newAssessment = await response.json()
        setAssessment(newAssessment)

        // Create evidence checklist if LC passes (server-side)
        if (lcResult.localConnection === 'pass' && lcResult.route) {
          await fetch(`/api/cases/${application.id}/suggestions`, { method: 'POST' })
          // Refresh checklist items
          const itemsResponse = await fetch(`/api/cases/${application.id}/checklist`)
          if (itemsResponse.ok) {
            const newItems = await itemsResponse.json()
            setItems(newItems)
          }
        }
      }
    } catch (error) {
      console.error('Assessment failed:', error)
    } finally {
      setIsAssessing(false)
    }
  }

  const handleGenerateEmail = async (type: 'noLocalConnection' | 'eligibleBandCOrR') => {
    if (!assessment) return

    try {
      const emailData: EmailData = {
        firstName: application.client.firstName,
        lastName: application.client.lastName,
        reasons: JSON.parse(assessment.reasons),
        localConnectionReasons: assessment.localConnection === 'pass' 
          ? JSON.parse(assessment.reasons).filter((r: string) => !r.includes('Band'))
          : undefined,
        bandReasons: assessment.band === 'C' 
          ? JSON.parse(assessment.reasons).filter((r: string) => r.includes('Band'))
          : undefined,
        isBandC: assessment.band === 'C',
        hasOutstandingEvidence: items.filter(item => item.required && !item.receivedAt).length > 0,
        requiredEvidence: items.filter(item => item.required && !item.receivedAt),
        optionalEvidence: items.filter(item => !item.required && !item.receivedAt)
      }

      const generatedEmail = type === 'noLocalConnection' 
        ? generateNoLocalConnectionEmail(emailData)
        : generateEligibleBandEmail(emailData)

      // Save email
      const response = await fetch(`/api/cases/${application.id}/emails`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assessmentId: assessment.id,
          ...generatedEmail
        })
      })

      if (response.ok) {
        const newEmail = await response.json()
        setEmailList([newEmail, ...emailList])
      }
    } catch (error) {
      console.error('Failed to generate email:', error)
    }
  }

  const handleUpdateChecklistItem = async (itemId: string, received: boolean, notes?: string) => {
    try {
      const response = await fetch(`/api/cases/${application.id}/checklist/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ received, notes })
      })

      if (response.ok) {
        const updatedItem = await response.json()
        setItems(items.map(item => item.id === itemId ? updatedItem : item))
      }
    } catch (error) {
      console.error('Failed to update checklist item:', error)
    }
  }

  const handleAddChecklistItem = async (description: string, required: boolean) => {
    try {
      const response = await fetch(`/api/cases/${application.id}/checklist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description,
          required,
          category: 'custom'
        })
      })

      if (response.ok) {
        const newItem = await response.json()
        setItems([...items, newItem])
      }
    } catch (error) {
      console.error('Failed to add checklist item:', error)
    }
  }

  const handleGenerateSuggestions = async () => {
    try {
      const response = await fetch(`/api/cases/${application.id}/suggestions`, {
        method: 'POST'
      })

      if (response.ok) {
        // Refresh checklist items
        const itemsResponse = await fetch(`/api/cases/${application.id}/checklist`)
        if (itemsResponse.ok) {
          const newItems = await itemsResponse.json()
          setItems(newItems)
        }
      }
    } catch (error) {
      console.error('Failed to generate suggestions:', error)
    }
  }

  const handlePolishEmail = async (emailId: string, content: string) => {
    try {
      const response = await fetch(`/api/cases/${application.id}/emails/${emailId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bodyPolished: content })
      })

      if (response.ok) {
        const updatedEmail = await response.json()
        setEmailList(emailList.map(email => email.id === emailId ? updatedEmail : email))
      }
    } catch (error) {
      console.error('Failed to update email:', error)
    }
  }

  const handleSendEmail = async (emailId: string) => {
    try {
      const response = await fetch(`/api/cases/${application.id}/emails/${emailId}/send`, {
        method: 'POST'
      })

      if (response.ok) {
        const updatedEmail = await response.json()
        setEmailList(emailList.map(email => email.id === emailId ? updatedEmail : email))
      }
    } catch (error) {
      console.error('Failed to mark email as sent:', error)
    }
  }

  const handleDeleteEmail = async (emailId: string) => {
    try {
      const response = await fetch(`/api/emails/${emailId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        setEmailList(emailList.filter(email => email.id !== emailId))
      }
    } catch (error) {
      console.error('Failed to delete email:', error)
    }
  }

  const handleExtractFromApplication = async () => {
    setIsExtracting(true)
    try {
      const response = await fetch('/api/gemini/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId: application.id })
      })

      if (response.ok) {
        const result = await response.json()
        setExtractedData(result.normalizedJson)
        setMissingFields(result.normalizedJson?.missingInformation ?? [])
        setShowDiff(true)
      } else {
        const error = await response.json()
        console.error('Extraction failed:', error)
        alert(`Extraction failed: ${error.error}`)
      }
    } catch (error) {
      console.error('Failed to extract data:', error)
      alert('Failed to extract data from application')
    } finally {
      setIsExtracting(false)
    }
  }

  const handleApplyExtraction = async () => {
    if (!extractedData) return

    const facts = ((extractedData.evidencedFacts as Record<string, unknown> | undefined) ??
      (extractedData.applicantClaimedFacts as Record<string, unknown> | undefined) ??
      extractedData) as Record<string, any>
    const employment = facts.employment as Record<string, any> | undefined
    const familyInAuthority = facts.familyInAuthority as Record<string, any> | undefined

    setIsApplyingExtraction(true)
    try {
      const response = await fetch(`/api/applications/${application.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          residenceYears: facts.residencyYears ?? application.residenceYears,
          familyConnection: familyInAuthority?.relationship ?
            `${familyInAuthority.relationship} connection for ${familyInAuthority.durationYears ?? 'unknown'} years` :
            application.familyConnection,
          workConnection: employment?.employer ?
            `${employment.employer}, ${employment.hoursPerWeek ?? 'unknown'} hours/week, ${employment.contractMonths ?? 'unknown'} month contract, ${employment.workLocationPercentInAuthority ?? 'unknown'}% in authority area` :
            application.workConnection,
          currentPostcode: typeof facts.address === 'string' ? facts.address.split(',').pop()?.trim() || application.currentPostcode : application.currentPostcode,
          localAuthority: facts.localAuthority || application.localAuthority,
          circumstances: Array.isArray(facts.housingNeeds) && facts.housingNeeds.length > 0 ?
            `${application.circumstances || ''} ${facts.housingNeeds.join(', ')}`.trim() :
            application.circumstances
        })
      })

      if (response.ok) {
        // Add missing info as checklist items
        for (const missingField of missingFields) {
          await fetch(`/api/cases/${application.id}/checklist`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              description: `Provide ${missingField}`,
              category: 'missing_info',
              required: true
            })
          })
        }

        // Refresh the page data
        window.location.reload()
      }
    } catch (error) {
      console.error('Failed to apply extraction:', error)
      alert('Failed to apply extracted data')
    } finally {
      setIsApplyingExtraction(false)
    }
  }
  
  // Compute homelessness advice based on persisted data
  const homelessnessAdvice = getHomelessnessAdvice({ 
    circumstances: application.circumstances ? (() => {
      if (typeof application.circumstances === 'string') {
        return {
          threatenedHomelessness: application.circumstances.toLowerCase().includes('threatened') || 
                                  application.circumstances.toLowerCase().includes('homelessness'),
          noticeServed: application.circumstances.toLowerCase().includes('notice') || 
                        application.circumstances.toLowerCase().includes('formal notice')
        }
      }
      return application.circumstances as any
    })() : null
  })
  
  const handleAddHousingAdviceEvidence = async () => {
    await handleAddChecklistItem(
      "Approached local housing advice service / homelessness application started",
      true
    )
  }
  
  const handleGenerateHomelessnessAdviceEmail = async () => {
    const email = buildHomelessnessAdviceEmail({ 
      clientName: application.client.firstName || null 
    })
    
    // Save as a new email using existing infrastructure
    const response = await fetch(`/api/cases/${application.id}/emails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assessmentId: assessment?.id,
        type: 'homelessnessAdvice',
        subject: email.subject,
        bodyRaw: email.body,
        bodyPolished: email.body
      })
    })
    
    if (response.ok) {
      const newEmail = await response.json()
      setEmailList([newEmail, ...emailList])
      toast.success('Homelessness advice email generated')
    }
  }
  
  const handleGenerateWorkEvidenceEmail = async () => {
    const email = buildWorkEvidenceRequestEmail({ 
      clientName: application.client.firstName || null 
    })
    
    // Save as a new email
    const response = await fetch(`/api/cases/${application.id}/emails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assessmentId: assessment?.id,
        type: 'workEvidenceRequest',
        subject: email.subject,
        bodyRaw: email.body,
        bodyPolished: email.body
      })
    })
    
    if (response.ok) {
      const newEmail = await response.json()
      setEmailList([newEmail, ...emailList])
      toast.success('Work evidence request email generated')
    }
  }

  const hasSnapshot = Boolean((application as any).extractionJson)
  const hasSourceDoc = Boolean((application as any).sourceDocPath)

  return (
    <div className="space-y-8">
      
      {/* Action Buttons */}
      <Card>
        <CardHeader>
          <CardTitle>Actions</CardTitle>
          <CardDescription>
            Manage this case and client data
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <Button
              onClick={() => setShowDeleteDialog(true)}
              variant="destructive"
              className="flex items-center gap-2"
            >
              <Trash2 className="h-4 w-4" />
              Delete Client
            </Button>
          </div>
        </CardContent>
      </Card>
      
      {/* Extraction Tools (only when snapshot exists) */}
      {hasSnapshot && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wand2 className="h-5 w-5" />
              AI extracted draft facts
            </CardTitle>
            <CardDescription>
              Requires officer review. Not a final decision.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              {hasSourceDoc && (
                <Button
                  onClick={handleExtractFromApplication}
                  disabled={isExtracting}
                  className="flex items-center gap-2"
                >
                  <FileText className="h-4 w-4" />
                  {isExtracting ? 'Re-extracting...' : 'Re-extract from source'}
                </Button>
              )}
              {extractedData && (
                <Button
                  onClick={() => setShowDiff(!showDiff)}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  {showDiff ? 'Hide Diff' : 'Show Diff'}
                </Button>
              )}
              {!hasSourceDoc && (
                <div className="text-sm text-gray-500 self-center">No source document stored</div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Diff Preview */}
      {showDiff && extractedData && (
        <Card>
          <CardHeader>
            <CardTitle>AI extracted draft facts vs current data</CardTitle>
            <CardDescription>
              Review the differences carefully before applying. Not a final decision.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-medium mb-3 text-green-700">AI extracted draft facts</h4>
                  <div className="space-y-2 text-sm">
                    <div><strong>Address:</strong> {((extractedData.evidencedFacts as any)?.address ?? (extractedData.applicantClaimedFacts as any)?.address) || 'Not found'}</div>
                    <div><strong>Residency Years:</strong> {((extractedData.evidencedFacts as any)?.residencyYears ?? (extractedData.applicantClaimedFacts as any)?.residencyYears) ?? 'Not found'}</div>
                    <div><strong>Local Authority:</strong> {((extractedData.evidencedFacts as any)?.localAuthority ?? (extractedData.applicantClaimedFacts as any)?.localAuthority) || 'Not determined'}</div>
                    <div><strong>Employment:</strong> {((extractedData.evidencedFacts as any)?.employment?.employer ?? (extractedData.applicantClaimedFacts as any)?.employment?.employer) || 'None'}</div>
                    <div><strong>Family in authority:</strong> {((extractedData.evidencedFacts as any)?.familyInAuthority?.relationship ?? (extractedData.applicantClaimedFacts as any)?.familyInAuthority?.relationship) || 'None'}</div>
                    <div><strong>Housing Needs:</strong> {(((extractedData.evidencedFacts as any)?.housingNeeds ?? (extractedData.applicantClaimedFacts as any)?.housingNeeds) as string[] | undefined)?.join(', ') || 'None specified'}</div>
                    <div><strong>Review status:</strong> Requires officer review; not a final decision</div>
                  </div>
                </div>
                <div>
                  <h4 className="font-medium mb-3 text-blue-700">Current Data</h4>
                  <div className="space-y-2 text-sm">
                    <div><strong>Postcode:</strong> {application.currentPostcode || 'Not provided'}</div>
                    <div><strong>Residency Years:</strong> {application.residenceYears || 'Not specified'}</div>
                    <div><strong>Local Authority:</strong> {application.localAuthority || 'Not determined'}</div>
                    <div><strong>Work Connection:</strong> {application.workConnection || 'None specified'}</div>
                    <div><strong>Family Connection:</strong> {application.familyConnection || 'None specified'}</div>
                    <div><strong>Circumstances:</strong> {application.circumstances || 'Not provided'}</div>
                  </div>
                </div>
              </div>
              
              <div className="flex gap-4 pt-4 border-t">
                <Button
                  onClick={handleApplyExtraction}
                  disabled={isApplyingExtraction}
                  className="flex items-center gap-2"
                >
                  <Check className="h-4 w-4" />
                  {isApplyingExtraction ? 'Applying...' : 'Apply Extracted Facts'}
                </Button>
                <Button
                  onClick={() => setShowDiff(false)}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Application Details */}
      <Card>
        <CardHeader>
          <CardTitle>Application Details</CardTitle>
          <CardDescription>Submitted information</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <strong>Residence:</strong> {application.residenceYears || 0} years
            </div>
            <div>
              <strong>Current Postcode:</strong> {application.currentPostcode || 'Not provided'}
            </div>
            <div>
              <strong>Local Authority:</strong> {application.localAuthority || 'Not determined'}
            </div>
            <div>
              <strong>Family Connection:</strong> {application.familyConnection || 'None reported'}
            </div>
            <div className="md:col-span-2">
              <strong>Work Connection:</strong> {application.workConnection || 'None reported'}
            </div>
            {application.circumstances && (
              <div className="md:col-span-2">
                <strong>Circumstances:</strong> {application.circumstances}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      
      {/* Homelessness Advice Banner */}
      <HomelessnessAdvice
        advice={homelessnessAdvice}
        onAddEvidence={handleAddHousingAdviceEvidence}
        onGenerateEmail={handleGenerateHomelessnessAdviceEmail}
      />

      {/* Assessment Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        <LocalConnectionCard
          assessment={assessment}
          onAssess={runAssessment}
          isLoading={isAssessing}
        />

        <BandingCard
          assessment={assessment}
          onAssess={runAssessment}
          isLoading={isAssessing}
        />

        <EvidenceCard
          checklistItems={items}
          onUpdateItem={handleUpdateChecklistItem}
          onAddItem={handleAddChecklistItem}
          onGenerateSuggestions={handleGenerateSuggestions}
        />

        <EmailCard
          emails={emailList}
          assessment={assessment}
          onGenerateEmail={handleGenerateEmail}
          onPolishEmail={handlePolishEmail}
          onSendEmail={handleSendEmail}
          onDeleteEmail={handleDeleteEmail}
        />

      </div>
      
      {/* Additional Email Templates */}
      <Card>
        <CardHeader>
          <CardTitle>Additional Email Templates</CardTitle>
          <CardDescription>
            Generate specialized email templates based on case status
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 flex-wrap">
            {homelessnessAdvice.show && (
              <Button 
                variant="outline" 
                size="sm"
                onClick={handleGenerateHomelessnessAdviceEmail}
                className="flex items-center gap-2"
              >
                <Mail className="h-4 w-4" />
                Generate Homelessness Advice
              </Button>
            )}
            {(assessment?.localConnection === "pending") && (
              <Button 
                variant="outline" 
                size="sm"
                onClick={handleGenerateWorkEvidenceEmail}
                className="flex items-center gap-2"
              >
                <Mail className="h-4 w-4" />
                Generate Work Evidence Request
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Delete Client Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Are you absolutely sure?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete your client and all
              related data.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteClient}
              disabled={isDeleting}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {isDeleting ? 'Deleting...' : 'Delete Client'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}

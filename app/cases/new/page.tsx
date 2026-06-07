"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, Upload, FileText } from "lucide-react"
import Link from "next/link"
import { assessLocalConnection } from "@/lib/deciders/localConnection"
import PendingWorkNotice from "@/app/components/PendingWorkNotice"
import { getHomelessnessAdvice } from "@/lib/deciders/homelessness"
import HomelessnessAdvice from "@/app/components/HomelessnessAdvice"
import { buildHomelessnessAdviceEmail, buildWorkEvidenceRequestEmail } from "@/lib/emails/templates"

// helpers
function s(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}
function sOrNull(v: unknown): string | null {
  const t = s(v)
  return t === '' ? null : t
}
function summariseCircumstances(c: unknown): string | null {
  if (!c) return null
  if (typeof c === 'string') return sOrNull(c)
  if (typeof c === 'object') {
    const o = c as Record<string, unknown>
    const bits: string[] = []
    if (o.threatenedHomelessness) bits.push('Threatened with homelessness')
    if (o.noticeServed) bits.push('Notice served')
    if ((o as any).formalNotice) bits.push('formal notice')
    return bits.length ? bits.join('; ') : null
  }
  return null
}

export default function NewCasePage() {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [analysisResult, setAnalysisResult] = useState<Record<string, unknown> | null>(null)
  const [useManualInput, setUseManualInput] = useState(true)
  const [evidenceItems, setEvidenceItems] = useState<Array<{ label: string; note?: string }>>([])
  const [emailDraft, setEmailDraft] = useState<{ subject: string; body: string } | null>(null)
  const [formData, setFormData] = useState({
    // Client information
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    postcode: '',
    
    // Application information
    residenceYears: '',
    familyConnection: '',
    workConnection: '',
    currentPostcode: '',
    localAuthority: '',
    circumstances: ''
  })

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }
  
  const handleAddHousingAdviceEvidence = () => {
    setEvidenceItems(prev => [...prev, { 
      label: "Approached local housing advice service / homelessness application started",
      note: "Include date/time and any HRA reference number"
    }])
    toast.success("Evidence item added")
  }
  
  const handleGenerateHomelessnessEmail = () => {
    const email = buildHomelessnessAdviceEmail({ 
      clientName: formData.firstName || null 
    })
    setEmailDraft(email)
    toast.success("Email draft generated")
  }
  
  const handleGenerateWorkEvidenceEmail = () => {
    const email = buildWorkEvidenceRequestEmail({ 
      clientName: formData.firstName || null 
    })
    setEmailDraft(email)
    toast.success("Email draft generated")
  }

  const handlePostcodeBlur = async (postcode: string) => {
    if (!postcode.trim()) return
    
    try {
      const response = await fetch(`/api/localauthority?postcode=${encodeURIComponent(postcode)}`)
      if (response.ok) {
        const data = await response.json()
        if (data.localAuthority) {
          setFormData(prev => ({
            ...prev,
            localAuthority: data.localAuthority
          }))
        }
      }
    } catch (error) {
      console.error('Failed to lookup postcode:', error)
    }
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (file.type !== 'application/pdf') {
      alert('Please upload a PDF file')
      return
    }

    setUploadedFile(file)
    setIsAnalyzing(true)

    try {
      const uploadFormData = new FormData()
      uploadFormData.append('file', file)

      const response = await fetch('/api/clients/extract', {
        method: 'POST',
        body: uploadFormData
      })

      if (response.ok) {
        const data = await response.json()
        setAnalysisResult(data.extractedData)
        
        // Auto-populate form fields from extracted client data
        if (data.extractedData) {
          const extracted = data.extractedData
          setFormData(prev => ({
            ...prev,
            firstName: extracted.firstName || prev.firstName,
            lastName: extracted.lastName || prev.lastName,
            email: extracted.email || prev.email,
            phone: extracted.phone || prev.phone,
            postcode: extracted.postcode || prev.postcode,
            residenceYears: extracted.residencyYears?.toString() || prev.residenceYears,
            currentPostcode: extracted.postcode || prev.currentPostcode,
            localAuthority: extracted.localAuthority || prev.localAuthority,
            // Convert boolean-style values to text for assessment
            familyConnection: extracted.familyConnection === "yes" ? "yes" : (extracted.familyConnection || prev.familyConnection),
            workConnection: extracted.workConnection || prev.workConnection,
            circumstances: (extracted.circumstances ? summariseCircumstances(extracted.circumstances) : prev.circumstances) || prev.circumstances,
          }))
        }
      } else {
        const error = await response.json()
        console.error('Analysis failed:', error)
        toast.error("Couldn't read the PDF. You can still submit manually or try another file.")
      }
    } catch (error) {
      console.error('File analysis failed:', error)
      toast.error("Couldn't read the PDF. You can still submit manually or try another file.")
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    setIsSubmitting(true)

    try {
      // Build client payload with safe coercers
      const clientPayload = {
        firstName: s(formData.firstName),
        lastName: s(formData.lastName),
        email: sOrNull(formData.email),
        phone: sOrNull(formData.phone),
        postcode: sOrNull(formData.currentPostcode),
      }

      // Create client first
      const clientResponse = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clientPayload),
      })

      if (!clientResponse.ok) {
        const errText = await clientResponse.text()
        let errJson: any = null
        try { errJson = JSON.parse(errText) } catch {}
        console.error('Create client failed:', { status: clientResponse.status, body: errJson ?? errText })
        if (errJson?.message) toast.error(`Couldn't create client: ${errJson.message}`)
        else toast.error(`Couldn't create client (status ${clientResponse.status})`)
        return
      }
      const client = await clientResponse.json()

      // Build application payload
      const ryStr = s(formData.residenceYears)
      const residencyYears = ryStr !== '' && !Number.isNaN(parseFloat(ryStr)) ? parseFloat(ryStr) : null

      const appPayload = {
        clientId: client.id,
        currentPostcode: sOrNull(formData.currentPostcode),
        localAuthority: sOrNull(formData.localAuthority),
        residencyYears,
        familyConnection: sOrNull(formData.familyConnection),
        workConnection: ((): 'yes' | 'unknown' | null => {
          const v = (formData as any).workConnection
          if (v === 'yes' || v === 'unknown') return v
          return sOrNull(v) ? 'yes' : null
        })(),
        circumstances: summariseCircumstances((formData as any).circumstances),
        extractionJson: analysisResult ? JSON.stringify(analysisResult) : null,
        sourceDocPath: null
      }

      // Create application
      const applicationResponse = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(appPayload)
      })

      if (!applicationResponse.ok) {
        let errText = await applicationResponse.text().catch(() => '')
        let errJson: any = null
        try { errJson = JSON.parse(errText) } catch {}
        console.error('Create application failed:', { status: applicationResponse.status, body: errJson ?? errText })
        toast.error(`Couldn't create application (HTTP ${applicationResponse.status}).`)
        return
      }

      const application = await applicationResponse.json()

      // Redirect to the new case
      router.push(`/cases/${application.id}`)

    } catch (error) {
      console.error('Failed to create case:', error)
      alert('Failed to create case. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Build LC input and compute result for inline UX (pending work)
  const lcInput = useMemo(() => {
    const ryStr = s(formData.residenceYears)
    const residencyYears = ryStr !== '' && !Number.isNaN(parseFloat(ryStr)) ? parseFloat(ryStr) : undefined
    const workDesc = s((formData as any).workConnection)
    const hasSomeWork = workDesc !== ''
    return {
      residenceYears: residencyYears,
      familyConnection: sOrNull(formData.familyConnection) || undefined,
      // Drive pending UX: indicate employed but unknown locality unless specified later
      workConnection: hasSomeWork ? { hasWork: 'unknown' as const } : undefined,
      currentPostcode: sOrNull(formData.currentPostcode) || undefined,
      localAuthority: sOrNull(formData.localAuthority) || undefined,
      employment: hasSomeWork ? { status: 'employed', hoursPerWeek: (formData as any)?.employment?.hoursPerWeek, location: (formData as any)?.employment?.location } as any : undefined
    }
  }, [formData])

  const lc = useMemo(() => assessLocalConnection(lcInput as any), [lcInput])
  
  // Compute homelessness advice
  const homelessnessAdvice = useMemo(() => {
    const circumstances = (() => {
      if (typeof formData.circumstances === 'string') {
        return {
          threatenedHomelessness: formData.circumstances.toLowerCase().includes('threatened') || 
                                  formData.circumstances.toLowerCase().includes('homelessness'),
          noticeServed: formData.circumstances.toLowerCase().includes('notice') || 
                        formData.circumstances.toLowerCase().includes('formal notice')
        }
      }
      return formData.circumstances as any
    })()
    
    return getHomelessnessAdvice({ circumstances })
  }, [formData.circumstances])

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center space-x-4">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/cases" className="flex items-center">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Cases
              </Link>
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">New Case</h1>
              <p className="mt-2 text-gray-600">
                Create a new housing assessment application
              </p>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <form onSubmit={handleSubmit} className="space-y-8">
          
          {/* Input Method Selection */}
          <Card>
            <CardHeader>
              <CardTitle>How would you like to create this case?</CardTitle>
              <CardDescription>
                Choose to upload a PDF for automatic extraction or enter information manually
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div 
                  className={`p-4 border-2 rounded-lg cursor-pointer transition-colors ${
                    !useManualInput ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setUseManualInput(false)}
                >
                  <div className="flex items-center gap-3">
                    <Upload className="h-6 w-6 text-blue-600" />
                    <div>
                      <h3 className="font-medium">Upload PDF</h3>
                      <p className="text-sm text-gray-600">Extract data automatically from application form</p>
                    </div>
                  </div>
                </div>
                
                <div 
                  className={`p-4 border-2 rounded-lg cursor-pointer transition-colors ${
                    useManualInput ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setUseManualInput(true)}
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-6 w-6 text-green-600" />
                    <div>
                      <h3 className="font-medium">Manual Entry</h3>
                      <p className="text-sm text-gray-600">Type information directly into the form</p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* PDF Upload Section */}
          {!useManualInput && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Upload Application Form
                </CardTitle>
                <CardDescription>
                  Upload the client&apos;s housing application PDF to automatically extract information
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-lg p-6">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="pdfUpload"
                  />
                  <label htmlFor="pdfUpload" className="cursor-pointer flex flex-col items-center">
                    {uploadedFile ? (
                      <>
                        <FileText className="h-12 w-12 text-green-600 mb-4" />
                        <p className="text-sm font-medium text-green-700">{uploadedFile.name}</p>
                        <p className="text-xs text-gray-500 mt-1">Click to change file</p>
                      </>
                    ) : (
                      <>
                        <Upload className="h-12 w-12 text-gray-400 mb-4" />
                        <p className="text-sm font-medium text-gray-700">Click to upload PDF</p>
                        <p className="text-xs text-gray-500 mt-1">Or drag and drop</p>
                      </>
                    )}
                  </label>
                </div>
                
                {isAnalyzing && (
                  <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                      <p className="text-sm text-blue-700">Analyzing PDF with AI...</p>
                    </div>
                  </div>
                )}
                
                {analysisResult && (
                  <div className="mt-4 p-4 bg-green-50 rounded-lg">
                    <p className="text-sm text-green-700 font-medium">✓ Analysis complete!</p>
                    <p className="text-xs text-green-600 mt-1">Form fields have been auto-populated. Please review and edit as needed below.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Client Information */}
          <Card>
            <CardHeader>
              <CardTitle>Client Information</CardTitle>
              <CardDescription>
                Basic details about the applicant
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">
                    First Name
                  </Label>
                  <Input
                    id="firstName"
                    value={formData.firstName}
                    onChange={(e) => handleInputChange('firstName', e.target.value)}
                    className={analysisResult && formData.firstName ? 'bg-green-50 border-green-200' : ''}
                  />
                </div>
                <div>
                  <Label htmlFor="lastName">
                    Last Name
                  </Label>
                  <Input
                    id="lastName"
                    value={formData.lastName}
                    onChange={(e) => handleInputChange('lastName', e.target.value)}
                    className={analysisResult && formData.lastName ? 'bg-green-50 border-green-200' : ''}
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="postcode">Current Postcode</Label>
                <Input
                  id="postcode"
                  value={formData.postcode}
                  onChange={(e) => handleInputChange('postcode', e.target.value)}
                  onBlur={(e) => handlePostcodeBlur(e.target.value)}
                  placeholder="Enter postcode"
                />
              </div>
            </CardContent>
          </Card>

          {/* Application Details */}
          <Card>
            <CardHeader>
              <CardTitle>Application Details</CardTitle>
              <CardDescription>
                Information for local connection and banding assessment
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="residenceYears">Years in local authority area</Label>
                  <Input
                    id="residenceYears"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.residenceYears}
                    onChange={(e) => handleInputChange('residenceYears', e.target.value)}
                    placeholder="e.g. 2.5"
                  />
                </div>
                <div>
                  <Label htmlFor="currentPostcode">Current Address Postcode</Label>
                  <Input
                    id="currentPostcode"
                    value={formData.currentPostcode}
                    onChange={(e) => {
                      handleInputChange('currentPostcode', e.target.value)
                      handlePostcodeBlur(e.target.value)
                    }}
                    placeholder="Enter postcode"
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="localAuthority">Local Authority</Label>
                <Input
                  id="localAuthority"
                  value={formData.localAuthority}
                  onChange={(e) => handleInputChange('localAuthority', e.target.value)}
                  placeholder="Determined automatically from postcode"
                />
              </div>
              
              <div>
                <Label htmlFor="familyConnection">Family connection in authority area</Label>
                <Textarea
                  id="familyConnection"
                  value={formData.familyConnection}
                  onChange={(e) => handleInputChange('familyConnection', e.target.value)}
                  placeholder="Describe any relevant family members living in the authority area and for how long"
                  rows={3}
                />
              </div>
              
              <div>
                <Label htmlFor="workConnection">Employment in authority area</Label>
                <Textarea
                  id="workConnection"
                  value={formData.workConnection}
                  onChange={(e) => handleInputChange('workConnection', e.target.value)}
                  placeholder="Describe employment (employer, contract length, hours per week, location)"
                  rows={3}
                />
              </div>
              
              <div>
                <Label htmlFor="circumstances">Housing Circumstances</Label>
                <Textarea
                  id="circumstances"
                  value={formData.circumstances}
                  onChange={(e) => handleInputChange('circumstances', e.target.value)}
                  placeholder="Describe current housing situation, any issues with accommodation, space requirements"
                  rows={4}
                />
              </div>
            </CardContent>
          </Card>

          {/* Pending (work) inline banner */}
          {lc?.localConnection === "pending" && lc?.route === "work" && (
            <PendingWorkNotice
              baseline={{ ...lcInput, reasons: lc.reasons }}
              onResolved={(next, applied) => {
                setFormData(prev => ({
                  ...prev,
                  employment: {
                    ...(prev as any).employment,
                    status: 'employed',
                    hoursPerWeek: applied.hoursPerWeek ?? (prev as any).employment?.hoursPerWeek,
                    location: applied.workplaceLA ?? (prev as any).employment?.location,
                  }
                }) as any)
              }}
            />
          )}
          
          {/* Homelessness Advice Banner */}
          <HomelessnessAdvice
            advice={homelessnessAdvice}
            onAddEvidence={handleAddHousingAdviceEvidence}
            onGenerateEmail={handleGenerateHomelessnessEmail}
          />
          
          {/* Evidence Checklist (if items added) */}
          {evidenceItems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Evidence Checklist</CardTitle>
                <CardDescription>
                  Items to collect from the client
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {evidenceItems.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <input type="checkbox" className="mt-1" />
                      <div className="flex-1">
                        <div className="font-medium text-sm">{item.label}</div>
                        {item.note && (
                          <div className="text-xs text-gray-600">{item.note}</div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          
          {/* Email Communications */}
          <Card>
            <CardHeader>
              <CardTitle>Email Communications</CardTitle>
              <CardDescription>
                Generate email templates for client communication
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2 flex-wrap">
                {homelessnessAdvice.show && (
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm"
                    onClick={handleGenerateHomelessnessEmail}
                  >
                    Generate Homelessness Advice
                  </Button>
                )}
                {(lc?.localConnection === "pending" && lc?.route === "work") && (
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm"
                    onClick={handleGenerateWorkEvidenceEmail}
                  >
                    Generate Work Evidence Request
                  </Button>
                )}
              </div>
              
              {emailDraft && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-medium text-sm">Email Draft</h4>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(`Subject: ${emailDraft.subject}\n\n${emailDraft.body}`)
                        toast.success("Copied to clipboard")
                      }}
                    >
                      Copy
                    </Button>
                  </div>
                  <div className="text-sm space-y-2">
                    <div><strong>Subject:</strong> {emailDraft.subject}</div>
                    <div className="whitespace-pre-wrap">{emailDraft.body}</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex justify-end space-x-4">
            <Button type="button" variant="outline" asChild>
              <Link href="/cases">Cancel</Link>
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Case'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  )
}

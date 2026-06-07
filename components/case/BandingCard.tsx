'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Award, AlertTriangle, Users } from "lucide-react"

interface BandingCardProps {
  assessment?: {
    band: string
    reasons: string
    localConnection: string
  } | null
  onAssess: () => void
  isLoading?: boolean
}

export function BandingCard({ assessment, onAssess, isLoading }: BandingCardProps) {
  const reasons = assessment?.reasons ? safeParseReasons(assessment.reasons) : []
  
  const getStatusIcon = () => {
    if (!assessment || assessment.localConnection === 'fail') {
      return <AlertTriangle className="h-5 w-5 text-gray-400" />
    }
    return assessment.band === 'C' 
      ? <Award className="h-5 w-5 text-blue-500" />
      : <Users className="h-5 w-5 text-gray-500" />
  }

  const getBandBadge = () => {
    if (!assessment || assessment.localConnection === 'fail') {
      return <Badge variant="outline">N/A</Badge>
    }
    return (
      <Badge variant={assessment.band === 'C' ? 'default' : 'secondary'}>
        Band {assessment.band}
      </Badge>
    )
  }

  const canAssess = assessment?.localConnection === 'pass'

  return (
    <Card className={!canAssess ? 'opacity-60' : ''}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {getStatusIcon()}
            <CardTitle>Housing Band</CardTitle>
          </div>
          {getBandBadge()}
        </div>
        <CardDescription>
          Priority assessment based on the active policy configuration
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!canAssess ? (
          <div className="text-center py-8">
            <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="font-medium text-gray-500 mb-2">Local Connection Required</h3>
            <p className="text-sm text-gray-500">
              Banding assessment requires local connection to be established first.
            </p>
          </div>
        ) : assessment ? (
          <div className="space-y-4">
            <div>
              <h4 className="font-medium text-sm mb-2">Band Allocation:</h4>
              <div className="flex items-center space-x-2 mb-2">
                <Badge 
                  variant={assessment.band === 'C' ? 'default' : 'secondary'}
                  className="text-base px-3 py-1"
                >
                  Band {assessment.band}
                </Badge>
                {assessment.band === 'C' && (
                  <span className="text-sm text-blue-600 font-medium">Priority Housing</span>
                )}
              </div>
            </div>
            
            <div>
              <h4 className="font-medium text-sm mb-2">Assessment Reasons:</h4>
              <ul className="text-sm space-y-1">
                {reasons.map((reason: string, index: number) => (
                  <li key={index} className="flex items-start space-x-2">
                    <span className={`mt-1 h-2 w-2 rounded-full flex-shrink-0 ${
                      assessment.band === 'C' ? 'bg-blue-500' : 'bg-gray-500'
                    }`} />
                    <span className="text-gray-700">{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {assessment.band === 'C' && (
              <div className="bg-blue-50 border border-blue-200 rounded p-3">
                <p className="text-sm text-blue-700">
                  <strong>Band C Priority:</strong> This applicant qualifies for higher priority 
                  due to housing circumstances. They will be considered before Registered Band applicants.
                </p>
              </div>
            )}

            {assessment.band === 'Registered' && (
              <div className="bg-gray-50 border border-gray-200 rounded p-3">
                <p className="text-sm text-gray-700">
                  <strong>Registered Band:</strong> Standard priority level. 
                  Applicant will be considered for suitable properties as they become available.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8">
            <Award className="h-12 w-12 text-blue-500 mx-auto mb-4" />
            <h3 className="font-medium text-gray-900 mb-2">Banding Assessment</h3>
            <p className="text-sm text-gray-600 mb-4">
              Determine housing priority band based on circumstances.
            </p>
            <Button onClick={onAssess} disabled={isLoading}>
              {isLoading ? 'Assessing...' : 'Assess Band'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function safeParseReasons(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

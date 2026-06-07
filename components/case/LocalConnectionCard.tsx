'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CheckCircle, XCircle, AlertTriangle } from "lucide-react"

interface LocalConnectionCardProps {
  assessment?: {
    localConnection: string
    connectionRoute: string | null
    reasons: string
  } | null
  onAssess: () => void
  isLoading?: boolean
}

export function LocalConnectionCard({ assessment, onAssess, isLoading }: LocalConnectionCardProps) {
  const reasons = assessment?.reasons ? safeParseReasons(assessment.reasons) : []
  
  const getStatusIcon = () => {
    if (!assessment) return <AlertTriangle className="h-5 w-5 text-yellow-500" />
    return assessment.localConnection === 'pass' 
      ? <CheckCircle className="h-5 w-5 text-green-500" />
      : <XCircle className="h-5 w-5 text-red-500" />
  }

  const getStatusBadge = () => {
    if (!assessment) return <Badge variant="outline">Pending</Badge>
    return (
      <Badge variant={assessment.localConnection === 'pass' ? 'default' : 'destructive'}>
        {assessment.localConnection === 'pass' ? 'PASS' : 'FAIL'}
      </Badge>
    )
  }

  const getRouteBadge = () => {
    if (!assessment?.connectionRoute) return <Badge variant="outline">—</Badge>
    
    const routeColors = {
      residence: 'bg-blue-100 text-blue-800',
      family: 'bg-purple-100 text-purple-800', 
      work: 'bg-green-100 text-green-800'
    }
    
    return (
      <Badge className={routeColors[assessment.connectionRoute as keyof typeof routeColors]}>
        {assessment.connectionRoute === 'residence' ? 'Residence' : assessment.connectionRoute === 'family' ? 'Family' : assessment.connectionRoute === 'work' ? 'Work' : '—'}
      </Badge>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {getStatusIcon()}
            <CardTitle>Local Connection</CardTitle>
          </div>
          <div className="flex gap-2">
            {getRouteBadge()}
            {getStatusBadge()}
          </div>
        </div>
        <CardDescription>
          Draft assessment based on the active policy configuration
        </CardDescription>
      </CardHeader>
      <CardContent>
        {assessment ? (
          <div className="space-y-4">
            {assessment.connectionRoute && (
              <div>
                <h4 className="font-medium text-sm mb-2">Qualifying Route:</h4>
                <p className="text-sm text-gray-600 capitalize">{assessment.connectionRoute}</p>
              </div>
            )}
            
            <div>
              <h4 className="font-medium text-sm mb-2">Assessment Details:</h4>
              <ul className="text-sm space-y-1">
                {reasons.map((reason: string, index: number) => (
                  <li key={index} className="flex items-start space-x-2">
                    <span className={`mt-1 h-2 w-2 rounded-full flex-shrink-0 ${
                      assessment.localConnection === 'pass' ? 'bg-green-500' : 'bg-red-500'
                    }`} />
                    <span className="text-gray-700">{reason}</span>
                  </li>
                ))}
              </ul>
            </div>

            {assessment.localConnection === 'fail' && (
              <div className="bg-red-50 border border-red-200 rounded p-3">
                <p className="text-sm text-red-700">
                  <strong>Application cannot proceed:</strong> No local connection has been established.
                  Review the evidence and confirm next steps with an officer.
                </p>
              </div>
            )}

            {assessment.localConnection === 'pass' && (
              <div className="bg-green-50 border border-green-200 rounded p-3">
                <p className="text-sm text-green-700">
                  <strong>Local connection confirmed:</strong> Proceed to banding assessment after officer review.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8">
            <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
            <h3 className="font-medium text-gray-900 mb-2">Assessment Required</h3>
            <p className="text-sm text-gray-600 mb-4">
              Local connection assessment has not been completed for this application.
            </p>
            <Button onClick={onAssess} disabled={isLoading}>
              {isLoading ? 'Assessing...' : 'Run Assessment'}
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

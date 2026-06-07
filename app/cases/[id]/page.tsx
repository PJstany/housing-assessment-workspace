import Link from "next/link"
import { notFound } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft } from "lucide-react"
import { prisma } from "@/lib/db"
import { CaseDetailClient } from "./CaseDetailClient"

interface CaseDetailPageProps {
  params: Promise<{
    id: string
  }>
}

export default async function CaseDetailPage({ params }: CaseDetailPageProps) {
  const resolvedParams = await params
  // Fetch application with all related data
  const application = await prisma.application.findUnique({
    where: { id: resolvedParams.id },
    include: {
      client: true,
      assessments: {
        orderBy: { createdAt: 'desc' },
        include: {
          emails: {
            orderBy: { createdAt: 'desc' }
          }
        }
      },
      checklistItems: {
        orderBy: [
          { required: 'desc' },
          { category: 'asc' },
          { requestedAt: 'asc' }
        ]
      }
    }
  })

  if (!application) {
    notFound()
  }

  const latestAssessment = application.assessments[0]
  const lastExtraction = application.extractionJson ? JSON.parse(application.extractionJson as any) : null

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/cases" className="flex items-center">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Cases
                </Link>
              </Button>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">
                  {application.client.firstName} {application.client.lastName}
                </h1>
                <div className="flex items-center space-x-4 mt-2">
                  <p className="text-gray-600">Case ID: {application.id}</p>
                  {application.client.email && (
                    <p className="text-gray-600">{application.client.email}</p>
                  )}
                  {application.currentPostcode && (
                    <p className="text-gray-600">{application.currentPostcode}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              {lastExtraction && (
                <Badge variant="secondary">Assessed using stored values</Badge>
              )}
              {latestAssessment ? (
                <>
                  <Badge 
                    variant={latestAssessment.localConnection === 'pass' ? 'default' : 'destructive'}
                  >
                    LC {latestAssessment.localConnection}
                  </Badge>
                  <Badge 
                    variant={latestAssessment.band === 'C' ? 'default' : 'secondary'}
                  >
                    Band {latestAssessment.band}
                  </Badge>
                </>
              ) : (
                <Badge variant="outline">Assessment Pending</Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <CaseDetailClient 
          application={application}
          latestAssessment={latestAssessment}
          checklistItems={application.checklistItems}
          emails={latestAssessment?.emails || []}
        />
      </main>
    </div>
  )
}

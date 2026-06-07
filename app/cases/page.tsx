import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { prisma } from "@/lib/db"
import { CasesListClient } from "./CasesListClient"

export const dynamic = 'force-dynamic'

export default async function CasesPage() {
  // Fetch all applications with their latest assessments
  const applications = await prisma.application.findMany({
    include: {
      client: true,
      assessments: {
        orderBy: { createdAt: 'desc' },
        take: 1
      }
    },
    orderBy: { updatedAt: 'desc' }
  })

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Cases</h1>
              <p className="mt-2 text-gray-600">
                Housing assessment applications
              </p>
            </div>
            <Button asChild>
              <Link href="/cases/new">Create New Case</Link>
            </Button>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{applications.length}</div>
              <p className="text-xs text-muted-foreground">Total Cases</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-green-600">
                {applications.filter(app => app.assessments[0]?.localConnection === 'pass').length}
              </div>
              <p className="text-xs text-muted-foreground">LC Pass</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-blue-600">
                {applications.filter(app => app.assessments[0]?.band === 'C').length}
              </div>
              <p className="text-xs text-muted-foreground">Band C</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-gray-600">
                {applications.filter(app => app.assessments[0]?.band === 'Registered').length}
              </div>
              <p className="text-xs text-muted-foreground">Band R</p>
            </CardContent>
          </Card>
        </div>

        {/* Cases List */}
        <CasesListClient applications={applications} />

      </main>
    </div>
  )
}

"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Header } from "@/components/shared/Header"
import { getActivePolicyConfig } from "@/lib/policy/policyConfig"

export default function Home() {
  const policy = getActivePolicyConfig()

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Prototype warning:</strong> This local workspace is not approved for live council decisions.
          Policy, legal, and officer validation is required before any operational use.
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* Cases Overview */}
          <Card>
            <CardHeader>
              <CardTitle>Cases</CardTitle>
              <CardDescription>
                View and manage housing assessments
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Button asChild className="w-full">
                  <Link href="/cases">View All Cases</Link>
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <Link href="/cases/new">Create New Case</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card>
            <CardHeader>
              <CardTitle>Today&apos;s Summary</CardTitle>
              <CardDescription>
                Assessment statistics
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Cases:</span>
                  <span className="font-medium">0</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Local Connection Pass:</span>
                  <span className="font-medium text-green-600">0</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Local Connection Fail:</span>
                  <span className="font-medium text-red-600">0</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Band C:</span>
                  <span className="font-medium text-blue-600">0</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Band R:</span>
                  <span className="font-medium text-gray-600">0</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tools */}
          <Card>
            <CardHeader>
              <CardTitle>Tools</CardTitle>
              <CardDescription>
                Useful utilities and references
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <Button variant="outline" className="w-full justify-start" asChild>
                  <a href="https://www.gov.uk/find-local-council" target="_blank" rel="noopener noreferrer">
                    🔍 Postcode Lookup
                  </a>
                </Button>
                <Button variant="outline" className="w-full justify-start" disabled>
                  📋 Policy Reference
                </Button>
                <Button variant="outline" className="w-full justify-start" disabled>
                  📊 Generate Report
                </Button>
              </div>
            </CardContent>
          </Card>

        </div>

        {/* Policy Information */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Policy Guidelines</CardTitle>
            <CardDescription>
              Configured placeholder criteria for local officer review
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">Local Connection Routes</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Residence: {policy.residenceYearsRequired} years continuous</li>
                  <li>• Family: configured relationships, {policy.familyYearsRequired} years</li>
                  <li>• Work: configured contract, hours, and location thresholds</li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">Band {policy.bandLabels.priority} Criteria</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Lacking facilities/sharing kitchen/washing facilities</li>
                  <li>• Lacking one bedroom</li>
                  <li>• Work-related housing need</li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">Policy Configuration</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Authority: {policy.councilName}</li>
                  <li>• Scheme: {policy.schemeName}</li>
                  <li>• Active pack: generic default</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

      </main>
    </div>
  )
}

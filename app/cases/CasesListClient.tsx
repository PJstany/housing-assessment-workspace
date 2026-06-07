'use client'

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Trash2 } from "lucide-react"

interface CasesListClientProps {
  applications: Array<{
    id: string
    clientId: string
    createdAt: Date
    currentPostcode: string | null
    client: {
      firstName: string
      lastName: string
      email: string | null
    }
    assessments: Array<{
      id: string
      localConnection: string
      band: string
      createdAt: Date
    }>
  }>
}

export function CasesListClient({ applications }: CasesListClientProps) {
  const router = useRouter()
  const [showDeleteDialog, setShowDeleteDialog] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDeleteClient = async (clientId: string) => {
    setIsDeleting(true)
    try {
      const response = await fetch(`/api/clients/${clientId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        toast.success("Client and all related data deleted successfully")
        router.refresh() // Refresh the page to update the list
      } else {
        const error = await response.json()
        toast.error(`Failed to delete client: ${error.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Failed to delete client:', error)
      toast.error('Failed to delete client. Please try again.')
    } finally {
      setIsDeleting(false)
      setShowDeleteDialog(null)
    }
  }

  if (applications.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No Cases Yet</CardTitle>
          <CardDescription>
            Create your first housing assessment case to get started.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/cases/new">Create First Case</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900">All Cases</h2>
        <div className="grid gap-4">
          {applications.map((application) => {
            const assessment = application.assessments[0]
            const client = application.client
            
            return (
              <Card key={application.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg">
                        {client.firstName} {client.lastName}
                      </CardTitle>
                      <CardDescription>
                        {client.email && (
                          <span className="mr-4">{client.email}</span>
                        )}
                        {application.currentPostcode && (
                          <span>{application.currentPostcode}</span>
                        )}
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      {assessment ? (
                        <>
                          <Badge 
                            variant={assessment.localConnection === 'pass' ? 'default' : 'destructive'}
                          >
                            LC {assessment.localConnection}
                          </Badge>
                          <Badge 
                            variant={assessment.band === 'C' ? 'default' : 'secondary'}
                          >
                            Band {assessment.band}
                          </Badge>
                        </>
                      ) : (
                        <Badge variant="outline">Pending</Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex justify-between items-center">
                    <div className="text-sm text-gray-600">
                      <p>Created: {new Date(application.createdAt).toLocaleDateString()}</p>
                      {assessment && (
                        <p>Assessed: {new Date(assessment.createdAt).toLocaleDateString()}</p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button asChild variant="outline">
                        <Link href={`/cases/${application.id}`}>
                          View Details
                        </Link>
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setShowDeleteDialog(application.clientId)}
                        className="flex items-center gap-2"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!showDeleteDialog} onOpenChange={() => setShowDeleteDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Are you absolutely sure?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete your client and all
              related data including applications, assessments, emails, and documents.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => showDeleteDialog && handleDeleteClient(showDeleteDialog)}
              disabled={isDeleting}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {isDeleting ? 'Deleting...' : 'Delete Client'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

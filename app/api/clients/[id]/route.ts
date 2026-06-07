import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = false

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params
    const clientId = resolvedParams.id

    // Delete client and all related data in a transaction
    await prisma.$transaction(async (tx) => {
      // Delete emails (via assessments)
      const assessments = await tx.assessment.findMany({
        where: {
          application: {
            clientId: clientId
          }
        },
        select: { id: true }
      })
      
      const assessmentIds = assessments.map(a => a.id)
      await tx.email.deleteMany({
        where: {
          assessmentId: {
            in: assessmentIds
          }
        }
      })

      // Delete assessments
      await tx.assessment.deleteMany({
        where: {
          application: {
            clientId: clientId
          }
        }
      })

      // Delete checklist items
      await tx.checklistItem.deleteMany({
        where: {
          application: {
            clientId: clientId
          }
        }
      })

      // Delete extracted facts
      await tx.extractedFacts.deleteMany({
        where: {
          OR: [
            { clientId: clientId },
            {
              application: {
                clientId: clientId
              }
            }
          ]
        }
      })

      // Delete documents
      await tx.document.deleteMany({
        where: {
          clientId: clientId
        }
      })

      // Delete applications
      await tx.application.deleteMany({
        where: {
          clientId: clientId
        }
      })

      // Finally delete the client
      await tx.client.delete({
        where: {
          id: clientId
        }
      })
    })

    return NextResponse.json({ 
      success: true, 
      message: "Client and all related data deleted successfully" 
    })

  } catch (error) {
    console.error("Failed to delete client:", error)
    return NextResponse.json(
      { 
        success: false, 
        error: "Failed to delete client and related data"
      },
      { status: 500 }
    )
  }
}

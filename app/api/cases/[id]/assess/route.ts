import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  try {
    const { localConnection, connectionRoute, band, reasons } = await request.json()

    const assessment = await prisma.assessment.create({
      data: {
        applicationId: params.id,
        localConnection,
        connectionRoute,
        band,
        reasons,
        assessedBy: 'system'
      }
    })

    return NextResponse.json(assessment)
  } catch (error) {
    console.error('Assessment creation failed:', error)
    return NextResponse.json(
      { error: 'Failed to create assessment' },
      { status: 500 }
    )
  }
}

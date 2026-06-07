import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  try {
    const updates = await request.json()

    const application = await prisma.application.update({
      where: { id: params.id },
      data: {
        ...updates,
        updatedAt: new Date()
      }
    })

    return NextResponse.json(application)
  } catch (error) {
    console.error('Application update failed:', error)
    return NextResponse.json(
      { error: 'Failed to update application' },
      { status: 500 }
    )
  }
}

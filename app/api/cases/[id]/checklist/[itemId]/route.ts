import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string; itemId: string }> }
) {
  const params = await props.params
  try {
    const { received, notes } = await request.json()

    const item = await prisma.checklistItem.update({
      where: { id: params.itemId },
      data: {
        receivedAt: received ? new Date() : null,
        notes
      }
    })

    return NextResponse.json(item)
  } catch (error) {
    console.error('Failed to update checklist item:', error)
    return NextResponse.json(
      { error: 'Failed to update checklist item' },
      { status: 500 }
    )
  }
}

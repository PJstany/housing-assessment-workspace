import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  try {
    const items = await prisma.checklistItem.findMany({
      where: { applicationId: params.id },
      orderBy: [
        { required: 'desc' },
        { category: 'asc' },
        { requestedAt: 'asc' }
      ]
    })

    return NextResponse.json(items)
  } catch (error) {
    console.error('Failed to fetch checklist items:', error)
    return NextResponse.json(
      { error: 'Failed to fetch checklist items' },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  try {
    const { description, required, category } = await request.json()

    const item = await prisma.checklistItem.create({
      data: {
        applicationId: params.id,
        description,
        required,
        category
      }
    })

    return NextResponse.json(item)
  } catch (error) {
    console.error('Failed to create checklist item:', error)
    return NextResponse.json(
      { error: 'Failed to create checklist item' },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  await props.params // params not used in this route
  try {
    const { assessmentId, type, subject, bodyRaw } = await request.json()

    const email = await prisma.email.create({
      data: {
        assessmentId,
        type,
        subject,
        bodyRaw
      }
    })

    return NextResponse.json(email)
  } catch (error) {
    console.error('Failed to create email:', error)
    return NextResponse.json(
      { error: 'Failed to create email' },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string; emailId: string }> }
) {
  const params = await props.params
  try {
    const email = await prisma.email.update({
      where: { id: params.emailId },
      data: { sentAt: new Date() }
    })

    return NextResponse.json(email)
  } catch (error) {
    console.error('Failed to mark email as sent:', error)
    return NextResponse.json(
      { error: 'Failed to mark email as sent' },
      { status: 500 }
    )
  }
}

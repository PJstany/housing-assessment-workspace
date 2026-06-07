import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string; emailId: string }> }
) {
  const params = await props.params
  try {
    const { bodyPolished } = await request.json()

    const email = await prisma.email.update({
      where: { id: params.emailId },
      data: { bodyPolished }
    })

    return NextResponse.json(email)
  } catch (error) {
    console.error('Failed to update email:', error)
    return NextResponse.json(
      { error: 'Failed to update email' },
      { status: 500 }
    )
  }
}

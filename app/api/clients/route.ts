import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({} as Record<string, unknown>))
    const s = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
    const sOrNull = (v: unknown) => {
      const t = s(v)
      return t === '' ? null : t
    }

    let firstName = s((body as any).firstName)
    let lastName = s((body as any).lastName)
    const email = sOrNull((body as any).email)
    const phone = sOrNull((body as any).phone)
    const postcode = sOrNull((body as any).postcode)

    // If truly nothing identifying was given, create a placeholder
    if (!firstName && !lastName && !email && !phone) {
      firstName = 'Unknown'
      lastName = 'Applicant'
    }

    const created = await prisma.client.create({
      data: { firstName, lastName, email, phone, postcode },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true, postcode: true },
    })

    return NextResponse.json(created, { status: 201 })
  } catch (err: unknown) {
    const e = err as Error
    console.error('Create client error:', e?.message || e)
    return NextResponse.json(
      { error: 'CREATE_CLIENT_ERROR', message: String(e?.message || e) },
      { status: 400 }
    )
  }
}

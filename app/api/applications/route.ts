import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const summariseCircumstances = (c: any): string | null => {
  if (!c) return null
  if (typeof c === 'string') return (c.trim() || null)
  if (typeof c === 'object') {
    const bits: string[] = []
    if (c.threatenedHomelessness) bits.push('Threatened with homelessness')
    if (c.noticeServed) bits.push('Notice served')
    if (c.formalNotice) bits.push('formal notice')
    return bits.length ? bits.join('; ') : null
  }
  return null
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({} as Record<string, any>))
    const clientId = body.clientId

    // numeric coercion
    const yearsRaw = typeof body.residenceYears === 'string' ? parseFloat(body.residenceYears) : (body.residenceYears ?? body.residencyYears)
    const years = typeof yearsRaw === 'number' && Number.isFinite(yearsRaw) ? yearsRaw : null

    const dataBase = {
      clientId,
      residenceYears: years,
      familyConnection: typeof body.familyConnection === 'string' ? body.familyConnection.trim() || null : (body.familyConnection ?? null),
      workConnection: body.workConnection === 'unknown' ? 'unknown' : (typeof body.workConnection === 'string' ? body.workConnection.trim() || null : (body.workConnection ?? null)),
      currentPostcode: typeof body.currentPostcode === 'string' ? body.currentPostcode.trim() || null : (body.currentPostcode ?? null),
      localAuthority: typeof body.localAuthority === 'string' ? body.localAuthority.trim() || null : (body.localAuthority ?? null),
      circumstances: typeof body.circumstances === 'string' ? body.circumstances.trim() || null : summariseCircumstances(body.circumstances),
    } as any

    const withSnapshot = {
      ...dataBase,
      extractionJson: body.extractionJson ?? null,
      sourceDocPath: body.sourceDocPath ?? null,
    }
    const withoutSnapshot = { ...dataBase }

    if (!clientId) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Client ID is required' },
        { status: 400 }
      )
    }

    // Build data object using only columns that actually exist (backward compatible before migration apply)
    let application
    try {
      application = await prisma.application.create({ data: withSnapshot })
    } catch (e: any) {
      const msg = String(e?.message || e)
      if (/Unknown argument `extractionJson`|`sourceDocPath`/i.test(msg)) {
        application = await prisma.application.create({ data: withoutSnapshot })
      } else {
        throw e
      }
    }

    return NextResponse.json(application, { status: 201 })
  } catch (error: unknown) {
    const e = error as Error
    console.error('Application creation failed:', e?.message || e)
    return NextResponse.json(
      { error: 'CREATE_APPLICATION_ERROR', message: String(e?.message || e) },
      { status: 400 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { generateSuggestions } from '@/lib/evidence/suggest'

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const params = await props.params
  try {
    const suggestions = await generateSuggestions(params.id)
    return NextResponse.json(suggestions)
  } catch (error) {
    console.error('Failed to generate suggestions:', error)
    return NextResponse.json(
      { error: 'Failed to generate evidence suggestions' },
      { status: 500 }
    )
  }
}

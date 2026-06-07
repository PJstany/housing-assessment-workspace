import { NextRequest, NextResponse } from 'next/server'

export interface PostcodeResponse {
  postcode: string
  localAuthority: string | null
  error?: string
}

/**
 * GET /api/localauthority?postcode=BS16+1AA
 * 
 * Returns the local authority for a given postcode using postcodes.io
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const postcode = searchParams.get('postcode')

  if (!postcode) {
    return NextResponse.json(
      { error: 'Postcode parameter is required' },
      { status: 400 }
    )
  }

  try {
    // Clean and format postcode
    const cleanPostcode = postcode.trim().toUpperCase().replace(/\s+/g, '')
    
    // Call postcodes.io API
    const response = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(cleanPostcode)}`)
    
    if (!response.ok) {
      if (response.status === 404) {
        return NextResponse.json({
          postcode: cleanPostcode,
          localAuthority: null,
          error: 'Postcode not found'
        })
      }
      throw new Error(`Postcodes.io API error: ${response.status}`)
    }

    const data = await response.json()
    
    if (!data.result) {
      return NextResponse.json({
        postcode: cleanPostcode,
        localAuthority: null,
        error: 'No result from postcodes.io'
      })
    }

    const localAuthority = data.result.admin_district || data.result.admin_county || null

    return NextResponse.json({
      postcode: cleanPostcode,
      localAuthority,
      error: null
    })

  } catch (error) {
    console.error('Postcode lookup error:', error)
    
    return NextResponse.json(
      {
        postcode,
        localAuthority: null,
        error: 'Failed to lookup postcode'
      },
      { status: 500 }
    )
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { analyzeTextWithRag } from '@/lib/gemini/client'
import { ExtractedData, normalizeExtraction } from '@/lib/extraction/draftFacts'

export interface ExtractionResponse {
  normalizedJson: ExtractedData
  extractedFactsId: string
}


export async function POST(request: NextRequest) {
  try {
    const { applicationId } = await request.json()

    if (!applicationId) {
      return NextResponse.json(
        { error: 'Application ID is required' },
        { status: 400 }
      )
    }

    // Get the application and its latest document
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        client: {
          include: {
            documents: {
              orderBy: { uploadedAt: 'desc' },
              take: 1
            }
          }
        }
      }
    })

    if (!application) {
      return NextResponse.json(
        { error: 'Application not found' },
        { status: 404 }
      )
    }

    let rawText = ''
    
    // If there's a document, extract text from it
    if (application.client.documents.length > 0) {
      const document = application.client.documents[0]
      
      // For demo purposes, we'll use a simple text extraction
      // In a real system, you'd load the actual PDF file
      if (document.parsedText) {
        rawText = document.parsedText
      } else {
        // Simulate PDF parsing - in reality you'd load from files/${clientId}/${filename}
        rawText = `Sample application text for ${application.client.firstName} ${application.client.lastName}. 
        Current address: ${application.currentPostcode || 'Not provided'}. 
        Residence: ${application.residenceYears ?? 'Not provided'} years in area.
        Family: ${application.familyConnection || 'None specified'}.
        Work: ${application.workConnection || 'None specified'}.
        Circumstances: ${application.circumstances || 'None specified'}.`
      }
    } else {
      // Use application data as fallback
      rawText = `Application for ${application.client.firstName} ${application.client.lastName}.
      Current address: ${application.currentPostcode || 'Not provided'}.
      Residence: ${application.residenceYears ?? 'Not provided'} years in local authority area.
      Family connection: ${application.familyConnection || 'None specified'}.
      Employment: ${application.workConnection || 'None specified'}.
      Housing circumstances: ${application.circumstances || 'None specified'}.`
    }

    const analysisResult = await analyzeTextWithRag(rawText)
    const normalizedJson = normalizeExtraction(analysisResult)

    // Save to database
    const extractedFacts = await prisma.extractedFacts.create({
      data: {
        clientId: application.clientId,
        applicationId: applicationId,
        rawText,
        rawJson: JSON.stringify(analysisResult),
        normalizedJson: JSON.stringify(normalizedJson)
      }
    })

    const response: ExtractionResponse = {
      normalizedJson,
      extractedFactsId: extractedFacts.id
    }

    return NextResponse.json(response)

  } catch (error) {
    console.error('Extraction failed:', error)
    return NextResponse.json(
      { error: 'Failed to extract information from application' },
      { status: 500 }
    )
  }
}

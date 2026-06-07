import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const hasVertexConfig = Boolean(
      process.env.GOOGLE_CLOUD_PROJECT && 
      process.env.GOOGLE_CLOUD_LOCATION && 
      process.env.GOOGLE_APPLICATION_CREDENTIALS
    );

    const hasAiStudioConfig = Boolean(process.env.GEMINI_API_KEY);

    const provider = process.env.GEMINI_PROVIDER || "vertex";

    return NextResponse.json({
      ok: true,
      provider,
      model: "gemini-2.5-pro",
      config: {
        vertex: {
          available: hasVertexConfig,
          project: process.env.GOOGLE_CLOUD_PROJECT,
          location: process.env.GOOGLE_CLOUD_LOCATION,
          credsSet: Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS)
        },
        aiStudio: {
          available: hasAiStudioConfig,
          keySet: Boolean(process.env.GEMINI_API_KEY)
        }
      }
    });
  } catch (error) {
    console.error("Gemini health check failed:", error)
    return NextResponse.json({
      ok: false,
      error: "Gemini health check failed"
    }, { status: 500 });
  }
}

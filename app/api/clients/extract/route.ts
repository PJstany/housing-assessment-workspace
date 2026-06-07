import { NextResponse } from "next/server";
import { extractTextFromPdf } from "@/lib/pdf/text";
import { analyzeTextWithRag } from "@/lib/gemini/client";
import {
  parseHousingApplicationText,
  hasEnoughLcData,
  normaliseUkPostcode,
  type HousingApplicationParseResult,
} from "@/lib/extraction/housingApplicationParser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = false;

export interface ExtractedClientData {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  postcode: string | null;
  dateOfBirth: string | null;
  address: string | null;
  householdSize: number | null;
  residencyYears: number | null;
  familyConnection: string | null;
  workConnection: string | null;
  circumstances: string | null;
  localAuthority: string | null;
  employment?: {
    status?: string;
    hoursPerWeek?: number | null;
    employer?: string | null;
    location?: string | null;
  } | null;
}

interface AiClientExtraction {
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  phone?: string | null
  postcode?: string | null
  dateOfBirth?: string | null
  address?: string | null
  householdSize?: number | null
  residencyYears?: number | null
  familyConnection?: string | null
  workConnection?: string | null
  circumstances?: string | null
  localAuthority?: string | null
}

async function lookupLocalAuthority(postcode: string): Promise<string | null> {
  try {
    const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(postcode)}`);
    if (!res.ok) return null;
    const data = await res.json();
    const la = data?.result?.admin_district || data?.result?.admin_ward || null;
    return typeof la === "string" ? la : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const ct = req.headers.get("content-type") || "";
    if (!ct.includes("multipart/form-data")) {
      return NextResponse.json({ error: "Expected multipart/form-data with PDF file" }, { status: 400 });
    }

    const form = await req.formData();
    const file = form.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided (field 'file')" }, { status: 400 });
    }
    if (file.type !== "application/pdf") {
      return NextResponse.json({ error: "Only PDF files are supported" }, { status: 400 });
    }

    const uint8 = new Uint8Array(await file.arrayBuffer());

    // 1) PDF -> text via extractor (no worker)
    let text = "";
    try {
      text = await extractTextFromPdf(uint8);
    } catch (e) {
      console.error("PDF parsing failed", e);
      return NextResponse.json({ error: "Failed to parse PDF" }, { status: 500 });
    }

    // 2) Quick deterministic parse
    let quick = parseHousingApplicationText(text);

    // 3) Postcode normalisation + local-authority lookup
    const pc = normaliseUkPostcode(quick.currentPostcode) ?? normaliseUkPostcode(text);
    let la: string | null = null;
    if (pc) {
      la = await lookupLocalAuthority(pc);
      // reflect into quick if parser missed LA
      if (!quick.localAuthority && la) quick = { ...quick, ...(la ? { localAuthority: la } : {}) };
      if (!quick.currentPostcode && pc) quick = { ...quick, currentPostcode: pc };
    }

    // 4) Decide if we need AI draft fact backfill
    let finalResult: HousingApplicationParseResult = quick;
    if (!hasEnoughLcData(quick)) {
      try {
        const prompt = `You are a housing application data extractor. Extract draft facts only from this housing application form.
Do not make eligibility, local connection, or banding decisions. Use null when a value is missing or uncertain.

Return ONLY valid JSON with exactly these keys:
{
"firstName": "string or null",
"lastName": "string or null",
"email": "string or null",
"phone": "string or null",
"postcode": "string or null",
"dateOfBirth": "YYYY-MM-DD or null",
"address": "string or null",
"householdSize": number or null,
"residencyYears": number or null,
"familyConnection": "string or null",
"workConnection": "string or null",
"circumstances": "string or null",
"localAuthority": "string or null"
}
Rules: keep dates as YYYY-MM-DD, convert durations to years (e.g. "2 years 6 months" = 2.5), use null when unsure.
Application text:
${text}`;
        const ai = await analyzeTextWithRag(prompt) as AiClientExtraction;
        finalResult = {
          ...ai,
          ...quick,
          localAuthority: quick.localAuthority ?? (typeof ai?.localAuthority === "string" ? ai.localAuthority : undefined),
          residenceYears:
            quick.residenceYears ?? (typeof ai?.residencyYears === "number" ? ai.residencyYears : undefined),
          currentPostcode: quick.currentPostcode ?? (typeof ai?.postcode === "string" ? normaliseUkPostcode(ai.postcode) : undefined),
        } as HousingApplicationParseResult;
      } catch (aiErr) {
        console.warn("AI draft extraction failed; using deterministic parse only", aiErr);
      }
    }

    // 5) Normalise payload to UI shape
    const wc = finalResult.workConnection?.hasWork;
    const extractedData: ExtractedClientData = {
      firstName: finalResult.firstName || "",
      lastName: finalResult.lastName || "",
      email: finalResult.email || null,
      phone: finalResult.phone || null,
      postcode: finalResult.currentPostcode || (pc ?? null),
      dateOfBirth: null,
      address: finalResult.currentAddress || null,
      householdSize: null,
      residencyYears: finalResult.residenceYears ?? null,
      familyConnection: finalResult.familyConnection?.hasFamily ? "yes" : null,
      workConnection: wc === true ? "yes" : wc === "unknown" ? "unknown" : null,
      circumstances: finalResult.circumstances ? JSON.stringify(finalResult.circumstances) : null,
      localAuthority: finalResult.localAuthority || la || null,
      employment: finalResult.employment ?? null,
    };

    const url = new URL(req.url);
    const debugEnabled = url.searchParams.get("debug") === "1";

    const out: {
      ok: boolean
      extractedData: ExtractedClientData
      filename: string
      extractionStatus: string
      debug?: Record<string, unknown>
    } = {
      ok: true,
      extractedData,
      filename: file.name,
      extractionStatus: "AI extracted draft facts - Requires officer review - Not a final decision",
    };
    if (debugEnabled) {
      out.debug = {
        postcode: extractedData.postcode,
        postcodeFromText: pc ?? null,
        la: extractedData.localAuthority,
        hasEnoughLcData: hasEnoughLcData(finalResult),
        textLength: text.length,
        textSnippet: text.slice(0, 1200),
        quickParse: quick,
        circumstances: finalResult.circumstances ?? null,
        employment: finalResult.employment ?? null,
        workTriggers: finalResult.workTriggers ?? null,
        names: {
          firstName: extractedData.firstName || null,
          lastName: extractedData.lastName || null,
        },
      };
    }

    return NextResponse.json(out);
  } catch (err: unknown) {
    const error = err as Error;
    console.error("clients/extract error:", error?.stack || error?.message || err);
    return NextResponse.json({ ok: false, error: "Failed to extract draft facts from the uploaded document" }, { status: 500 });
  }
}

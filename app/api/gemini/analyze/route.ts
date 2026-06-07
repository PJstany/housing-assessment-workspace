import { NextResponse } from "next/server";
import { analyzeTextWithRag } from "@/lib/gemini/client";
import { extractTextFromPdfBuffer } from "@/lib/utils/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const ct = req.headers.get("content-type") || "";
    
    // JSON branch: { "text": "..." }
    if (ct.includes("application/json")) {
      const { text } = await req.json();
      if (!text) return NextResponse.json({ error: "Missing 'text'" }, { status: 400 });
      const result = await analyzeTextWithRag(text);
      return NextResponse.json({ result });
    }

    // Multipart branch: PDF upload in field "file"
    if (ct.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file") as unknown as File;
      if (!file) return NextResponse.json({ error: "No file provided (field 'file')" }, { status: 400 });

      const arrBuf = await file.arrayBuffer();
      const buf = Buffer.from(arrBuf);
      const text = await extractTextFromPdfBuffer(buf);
      const result = await analyzeTextWithRag(text);
      return NextResponse.json({ result });
    }

    return NextResponse.json({ error: "Unsupported content-type" }, { status: 415 });
  } catch (err: unknown) {
    const error = err as Error;
    console.error("gemini/analyze error:", error?.stack || error?.message || err);
    return NextResponse.json({ error: "Failed to extract draft facts" }, { status: 500 });
  }
}

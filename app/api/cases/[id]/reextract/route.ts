import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { extractTextFromPdf } from "@/lib/pdf/text";
import { parseHousingApplicationText } from "@/lib/extraction/housingApplicationParser";
import { readFile } from "fs/promises";
import path from "path";

export const runtime = "nodejs";

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: appId } = await params;
    const application = await prisma.application.findUnique({ where: { id: appId } });
    if (!application) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
    if (!application.sourceDocPath) {
      return NextResponse.json({ ok: false, error: "NO_SOURCE_DOC" }, { status: 400 });
    }

    const absPath = path.isAbsolute(application.sourceDocPath)
      ? application.sourceDocPath
      : path.join(process.cwd(), application.sourceDocPath);
    const data = await readFile(absPath);
    const text = await extractTextFromPdf(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    const parsed = parseHousingApplicationText(text);

    await prisma.application.update({
      where: { id: appId },
      data: {
        extractionJson: JSON.stringify({
          ...parsed,
          extractionStatus: "AI extracted draft facts - Requires officer review - Not a final decision",
          reextractedAt: new Date().toISOString(),
        }),
      },
    });

    return NextResponse.json({ ok: true, extractionJson: parsed });
  } catch (err: unknown) {
    const e = err as Error;
    console.error("case re-extraction failed", e?.message || err);
    return NextResponse.json({ ok: false, error: "Failed to re-extract draft facts" }, { status: 500 });
  }
}

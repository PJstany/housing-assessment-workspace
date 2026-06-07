import { NextResponse } from "next/server";
import { normaliseUkPostcode } from "@/lib/extraction/housingApplicationParser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = false;

async function lookupLA(pc: string): Promise<{ la: string | null; canonicalLA: string | null }> {
  try {
    const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(pc)}`);
    if (!res.ok) return { la: null, canonicalLA: null };
    const data = await res.json();
    const la = data?.result?.admin_district || data?.result?.admin_ward || null;
    return { la: typeof la === "string" ? la : null, canonicalLA: typeof la === "string" ? la : null };
  } catch {
    return { la: null, canonicalLA: null };
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const raw = (body?.postcode ?? body?.pc ?? "").toString();
    const pc = normaliseUkPostcode(raw);
    if (!pc) {
      return NextResponse.json({ ok: false, error: "INVALID_POSTCODE", message: "Provide a valid UK postcode" }, { status: 400 });
    }
    const { la, canonicalLA } = await lookupLA(pc);
    return NextResponse.json({ ok: true, postcode: pc, la, canonicalLA });
  } catch (err: unknown) {
    console.error("postcode lookup failed", err);
    return NextResponse.json({ ok: false, error: "SERVER_ERROR" }, { status: 500 });
  }
}


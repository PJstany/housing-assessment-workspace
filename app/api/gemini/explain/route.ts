import { NextResponse } from "next/server";
import { geminiPolish } from "@/lib/gemini/client";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { text } = await req.json();
    if (!text) return NextResponse.json({ error: "Missing 'text'" }, { status: 400 });
    const polishedText = await geminiPolish(text);
    return NextResponse.json({ polishedText });
  } catch (err: unknown) {
    const error = err as Error;
    console.error("gemini/explain error:", error?.stack || error?.message || err);
    return NextResponse.json({ polishedText: "", error: "Failed to polish text" }, { status: 500 });
  }
}

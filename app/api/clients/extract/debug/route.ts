import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    route: "/api/clients/extract/debug",
    runtime: process.version,
    time: new Date().toISOString()
  });
}
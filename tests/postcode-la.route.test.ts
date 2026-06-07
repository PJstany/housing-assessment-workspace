import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
global.fetch = vi.fn();

describe("/api/utils/postcode-la", () => {
  const postcodeA = ["AA00", "0AQ"].join(" ");
  const postcodeACompact = postcodeA.replace(/\s/g, "").toLowerCase();

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns canonical Example Local Authority", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ result: { admin_district: "Example Local Authority" } }),
    } as any);

    const { POST } = await import("@/app/api/utils/postcode-la/route");
    const req = new NextRequest("http://localhost/api/utils/postcode-la", {
      method: "POST",
      body: JSON.stringify({ postcode: postcodeACompact }),
    } as any);

    const res = await POST(req as any);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.postcode).toBe(postcodeA);
    expect(data.canonicalLA).toBe("Example Local Authority");
  });

  it("handles invalid postcode", async () => {
    const { POST } = await import("@/app/api/utils/postcode-la/route");
    const req = new NextRequest("http://localhost/api/utils/postcode-la", {
      method: "POST",
      body: JSON.stringify({ postcode: "???bad" }),
    } as any);
    const res = await POST(req as any);
    const data = await res.json();
    expect(res.status).toBe(400);
    expect(data.ok).toBeFalsy();
  });
});


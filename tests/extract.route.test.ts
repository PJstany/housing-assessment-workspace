import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// mock Gemini client (not exercised in these tests)
vi.mock("@/lib/gemini/client", () => ({ analyzeTextWithRag: vi.fn() }));

// mock our pdf text extractor
vi.mock("@/lib/pdf/text", () => ({ extractTextFromPdf: vi.fn() }));

// mock fetch for postcodes.io
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
global.fetch = vi.fn();

describe("/api/clients/extract", () => {
  const tokenPostcode = (outwardParts: string[], inwardParts: string[]) =>
    `${outwardParts.join("")} ${inwardParts.join("")}`;
  const POSTCODE_TOKEN_A = tokenPostcode(["A", "A", "00"], ["0", "A", "A"]);
  const POSTCODE_TOKEN_B = tokenPostcode(["Z", "Z", "00"], ["0", "Z", "Z"]);
  const postcodeBCompact = POSTCODE_TOKEN_B.replace(/\s/g, "");

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("extracts data with postcode lookup", async () => {
    const { extractTextFromPdf } = await import("@/lib/pdf/text");
    vi.mocked(extractTextFromPdf as any).mockResolvedValue(
      `Personal Details First name: Applicant Surname: Example Current postcode: ${POSTCODE_TOKEN_A} Date you moved in to this address: 01/08/2024 Do you have family in Example Local Authority? Yes How long have they lived here continuously? 10 years`
    );

    // postcodes.io returns authority
    vi.mocked(fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ result: { admin_district: "Example Local Authority" } }),
    });

    const { POST } = await import("@/app/api/clients/extract/route");

    const fd = new FormData();
    fd.append("file", new File(["pdf"], "test.pdf", { type: "application/pdf" }));
    const req = new NextRequest("http://localhost:3000/api/clients/extract?debug=1", {
      method: "POST",
      body: fd,
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.extractedData.postcode).toBe(POSTCODE_TOKEN_A);
    expect(data.extractedData.localAuthority).toBe("Example Local Authority");
    expect(data.extractedData.familyConnection).toBe("yes");
    expect(data.debug.postcode).toBe(POSTCODE_TOKEN_A);
    expect(data.debug.la).toBe("Example Local Authority");
    expect(data.debug.hasEnoughLcData).toBe(true); // family connection present
  });

  it("handles non-authority postcodes", async () => {
    const { extractTextFromPdf } = await import("@/lib/pdf/text");
    vi.mocked(extractTextFromPdf as any).mockResolvedValue(
      `Current postcode: ${postcodeBCompact} Date you moved in to this address: 01/08/2020`
    );

    // postcodes.io returns Other Authority
    vi.mocked(fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ result: { admin_district: "Other Authority" } }),
    });

    const { POST } = await import("@/app/api/clients/extract/route");

    const fd = new FormData();
    fd.append("file", new File(["pdf"], "test.pdf", { type: "application/pdf" }));
    const req = new NextRequest("http://localhost:3000/api/clients/extract?debug=1", {
      method: "POST",
      body: fd,
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.extractedData.postcode).toBe(POSTCODE_TOKEN_B);
    expect(data.extractedData.localAuthority).toBe("Other Authority");
    expect(data.debug.hasEnoughLcData).toBe(false);
  });

  it("handles missing file", async () => {
    const { POST } = await import("@/app/api/clients/extract/route");
    const fd = new FormData();
    const req = new NextRequest("http://localhost:3000/api/clients/extract", {
      method: "POST",
      body: fd,
    });
    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(400);
    expect(data.error).toContain("No file provided");
  });

  it("handles non-PDF files", async () => {
    const { POST } = await import("@/app/api/clients/extract/route");
    const fd = new FormData();
    fd.append("file", new File(["txt"], "test.txt", { type: "text/plain" }));
    const req = new NextRequest("http://localhost:3000/api/clients/extract", {
      method: "POST",
      body: fd,
    });
    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(400);
    expect(data.error).toContain("Only PDF files are supported");
  });
});

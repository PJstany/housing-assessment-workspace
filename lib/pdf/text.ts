// Node-safe PDF text extraction using pdf-parse (no workers, SSR friendly)
export async function extractTextFromPdf(data: Uint8Array): Promise<string> {
  const { default: pdf } = await import('pdf-parse/lib/pdf-parse.js');
  // Convert Uint8Array to Buffer without copy when possible
  const buf = Buffer.isBuffer(data) ? (data as any as Buffer) : Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const { text } = await pdf(buf);
  return (text || '').trim();
}

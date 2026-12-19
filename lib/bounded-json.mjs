export async function readBoundedJsonObject(request: Request, maxBytes = 4096) {
  const contentLength = request.headers.get('content-length');
  if (contentLength && (!/^\\d+$/.test(contentLength) || Number(contentLength) > maxBytes)) {
    return { ok: false as const, status: Number(contentLength) > maxBytes ? 413 : 400, error: 'Invalid or oversized request body.' };
  }
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return { ok: false as const, status: 400, error: 'Unable to read request body.' };
  }
  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    return { ok: false as const, status: 413, error: 'Request body is too large.' };
  }
  let value: unknown;
  try { value = JSON.parse(raw); } catch {
    return { ok: false as const, status: 400, error: 'A valid JSON object is required.' };
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false as const, status: 400, error: 'Request body must be a JSON object.' };
  }
  return { ok: true as const, value: value as Record<string, unknown> };
}

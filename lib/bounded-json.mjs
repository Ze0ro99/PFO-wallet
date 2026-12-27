/**
 * @typedef {{ok: false, status: 400 | 413, error: string} | {ok: true, value: Record<string, unknown>}} BoundedJsonResult
 */

/**
 * Read a bounded JSON object without trusting Content-Length.
 * @param {Request} request
 * @param {number} [maxBytes]
 * @returns {Promise<BoundedJsonResult>}
 */
export async function readBoundedJsonObject(request, maxBytes = 4096) {
  const contentLength = request.headers.get('content-length');
  if (contentLength && (!/^\d+$/.test(contentLength) || Number(contentLength) > maxBytes)) {
    return {
      ok: false,
      status: Number(contentLength) > maxBytes ? 413 : 400,
      error: 'Invalid or oversized request body.',
    };
  }

  let raw;
  try {
    raw = await request.text();
  } catch {
    return { ok: false, status: 400, error: 'Unable to read request body.' };
  }

  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    return { ok: false, status: 413, error: 'Request body is too large.' };
  }

  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, status: 400, error: 'A valid JSON object is required.' };
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, status: 400, error: 'Request body must be a JSON object.' };
  }

  return { ok: true, value };
}

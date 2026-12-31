const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^127\./,
  /^10\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\./,
  /^\[::1?\]$/,
  /^\[fc[0-9a-f]{2}:/i,
  /^\[fd[0-9a-f]{2}:/i,
  /^\[fe80:/i,
];

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return PRIVATE_HOST_PATTERNS.some((pattern) => pattern.test(lower));
}

export function safeHttpUrl(value: unknown, allowedHostSuffixes?: readonly string[]): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || isPrivateOrLoopbackHost(host)) return null;
    if (allowedHostSuffixes && allowedHostSuffixes.length > 0) {
      const matched = allowedHostSuffixes.some(
        (suffix) => host === suffix || host.endsWith(`.${suffix}`)
      );
      if (!matched) return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidGithubUsername(value: string): boolean {
  return /^[a-zA-Z0-9-]{1,39}$/.test(value) && !value.startsWith('-') && !value.endsWith('-');
}

export function isValidLeetCodeUsername(value: string): boolean {
  return /^[a-zA-Z0-9_-]{1,40}$/.test(value);
}

export function isValidPinterestUsername(value: string): boolean {
  return /^[a-zA-Z0-9_-]{1,50}$/.test(value);
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const code = parseInt(hex, 16);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);/g, (_m, dec: string) => {
      const code = parseInt(dec, 10);
      return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function stripHtmlTags(input: string): string {
  return decodeHtmlEntities(input)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function escapeAttrValue(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Stream an upstream Fetch response body with a strict byte ceiling so oversized
 * responses are aborted immediately instead of exhausting server memory.
 */
export async function readResponseTextWithLimit(
  response: globalThis.Response,
  maxBytes: number,
  options?: { truncate?: boolean }
): Promise<string> {
  const truncate = options?.truncate ?? false;
  const contentLength = Number(response.headers.get('content-length'));
  if (!truncate && Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error('Upstream response exceeded size limit.');
  }

  if (!response.body) {
    const text = await response.text();
    if (!truncate && Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new Error('Upstream response exceeded size limit.');
    }
    return truncate ? text.slice(0, maxBytes) : text;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      if (totalBytes + value.byteLength > maxBytes) {
        if (truncate) {
          const remaining = maxBytes - totalBytes;
          if (remaining > 0) {
            chunks.push(value.subarray(0, remaining));
          }
          await reader.cancel();
          break;
        }
        await reader.cancel();
        throw new Error('Upstream response exceeded size limit.');
      }

      chunks.push(value);
      totalBytes += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

export async function readResponseJsonWithLimit<T = unknown>(
  response: globalThis.Response,
  maxBytes: number
): Promise<T> {
  const text = await readResponseTextWithLimit(response, maxBytes, { truncate: false });
  return JSON.parse(text) as T;
}

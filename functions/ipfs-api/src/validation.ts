// Binary magic-byte validation, CID check, and per-user rate limiting.

const RATE_BUCKETS = new Map<string, number[]>();

export function isValidCid(cid: string): boolean {
  const clean = cid.trim();
  // CIDv0 (Qm...) or CIDv1 (bafy.../bafk...)
  return /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{50,})$/.test(clean);
}

/** Checks actual file header bytes (not just MIME header!) to prevent spoofed uploads. */
export function detectVideoMimeFromBytes(buf: Buffer): 'video/mp4' | 'video/webm' | null {
  if (buf.byteLength < 12) return null;
  // MP4 / MOV ISO BMFF: bytes 4..8 are "ftyp"
  const box = buf.subarray(4, 8).toString('ascii');
  if (box === 'ftyp') return 'video/mp4';
  // WebM EBML header: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return 'video/webm';
  }
  return null;
}

export function detectImageMimeFromBytes(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.byteLength < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

export function checkUploadRateLimit(uid: string, maxPerHour: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const recent = (RATE_BUCKETS.get(uid) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxPerHour) {
    const oldest = recent[0];
    return { allowed: false, retryAfterSec: Math.ceil((oldest + windowMs - now) / 1000) };
  }
  recent.push(now);
  RATE_BUCKETS.set(uid, recent);
  return { allowed: true, retryAfterSec: 0 };
}

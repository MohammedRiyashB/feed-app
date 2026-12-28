const HANDOFF_STORAGE_KEY = 'feed_auth_handoff_v1';
const HANDOFF_MAX_AGE_MS = 5 * 60 * 1000;
const CALLBACK_TTL_MS = 3 * 60 * 1000;
const HASH_PREFIX = 'feed-oauth-v1';

interface StoredHandoff {
  state: string;
  stateHash: string;
  nonce: string;
  createdAtMs: number;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomToken(byteLen = 32): string {
  const buf = new Uint8Array(byteLen);
  crypto.getRandomValues(buf);
  return bytesToBase64Url(buf);
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isValidHexSha256(value: string): boolean {
  return /^[a-f0-9]{64}$/i.test(value);
}

export async function createAuthHandoffRequest(): Promise<{
  handoffUrl: string;
  stateHash: string;
  nonce: string;
}> {
  const state = randomToken(32);
  const nonce = randomToken(18);
  const stateHash = await sha256Hex(state);

  const record: StoredHandoff = {
    state,
    stateHash,
    nonce,
    createdAtMs: Date.now(),
  };
  try {
    localStorage.setItem(HANDOFF_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // storage errors are handled gracefully when callback verifies
  }

  const origin =
    typeof window !== 'undefined' && window.location.hostname.includes('feedmedia')
      ? window.location.origin
      : 'https://feedmedia.web.app';
  const params = new URLSearchParams({
    state_hash: stateHash,
    nonce,
    v: '1',
    ts: String(Date.now()),
  });

  return {
    handoffUrl: `${origin}/auth-handoff?${params.toString()}`,
    stateHash,
    nonce,
  };
}

export function hasPendingAuthHandoff(): boolean {
  try {
    const raw = localStorage.getItem(HANDOFF_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StoredHandoff>;
    return Boolean(
      parsed.state &&
        parsed.stateHash &&
        parsed.nonce &&
        parsed.createdAtMs &&
        Date.now() - parsed.createdAtMs < HANDOFF_MAX_AGE_MS
    );
  } catch {
    return false;
  }
}

export function clearPendingAuthHandoff(): void {
  try {
    localStorage.removeItem(HANDOFF_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function buildAuthCallbackUrls(opts: {
  idToken: string;
  stateHash: string;
  nonce: string;
}): Promise<{
  deepLinkUrl: string;
  intentUrl: string;
  webFallbackUrl: string;
  exp: number;
  payloadHash: string;
}> {
  const exp = Date.now() + CALLBACK_TTL_MS;
  const payloadHash = await sha256Hex(
    `${HASH_PREFIX}|${opts.idToken}|${opts.stateHash}|${opts.nonce}|${exp}`
  );
  const params = new URLSearchParams({
    id_token: opts.idToken,
    state_hash: opts.stateHash,
    nonce: opts.nonce,
    exp: String(exp),
    hash: payloadHash,
  });
  const encoded = params.toString();

  // Fragment (#) keeps tokens out of HTTP server logs on feed:// and web fallback.
  // Query (?) on intent:// avoids colliding with the #Intent;...;end delimiter.
  return {
    deepLinkUrl: `feed://auth-callback#${encoded}`,
    intentUrl: `intent://auth-callback?${encoded}#Intent;scheme=feed;package=com.bmrinc.feed;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`,
    webFallbackUrl: `https://feedmedia.web.app/auth-callback#${encoded}`,
    exp,
    payloadHash,
  };
}

export async function verifyAndConsumeAuthCallback(
  rawHash?: string,
  rawSearch?: string
): Promise<{ ok: true; idToken: string } | { ok: false; error: string }> {
  const hashClean = (rawHash ?? (typeof window !== 'undefined' ? window.location.hash : '')).replace(/^#/, '');
  const searchClean = (rawSearch ?? (typeof window !== 'undefined' ? window.location.search : '')).replace(/^\?/, '');

  const hashParams = new URLSearchParams(hashClean);
  const searchParams = new URLSearchParams(searchClean);

  const readParam = (name: string): string =>
    (hashParams.get(name) || searchParams.get(name) || '').trim();

  const idToken = readParam('id_token');
  const stateHash = readParam('state_hash').toLowerCase();
  const nonce = readParam('nonce');
  const expRaw = readParam('exp');
  const payloadHash = readParam('hash').toLowerCase();

  if (!idToken || !stateHash || !nonce || !expRaw || !payloadHash) {
    return { ok: false, error: 'Missing Google sign-in verification parameters.' };
  }
  if (!isValidHexSha256(stateHash) || !isValidHexSha256(payloadHash)) {
    return { ok: false, error: 'Invalid security hash format.' };
  }

  const expMs = Number(expRaw);
  if (!Number.isFinite(expMs) || expMs <= Date.now()) {
    clearPendingAuthHandoff();
    return { ok: false, error: 'Sign-in link expired. Please try logging in again.' };
  }

  let stored: StoredHandoff | null = null;
  try {
    const raw = localStorage.getItem(HANDOFF_STORAGE_KEY);
    if (raw) stored = JSON.parse(raw) as StoredHandoff;
  } catch {
    stored = null;
  }

  if (!stored || !stored.state || !stored.stateHash || !stored.nonce || !stored.createdAtMs) {
    return { ok: false, error: 'Sign-in session not found. Please start login from the Feed app.' };
  }
  if (Date.now() - stored.createdAtMs > HANDOFF_MAX_AGE_MS) {
    clearPendingAuthHandoff();
    return { ok: false, error: 'Sign-in session timed out. Please try again.' };
  }

  const expectedStateHash = (await sha256Hex(stored.state)).toLowerCase();
  if (!timingSafeEqual(expectedStateHash, stateHash) || !timingSafeEqual(stored.stateHash.toLowerCase(), stateHash)) {
    clearPendingAuthHandoff();
    return { ok: false, error: 'Security state hash mismatch. Sign-in was rejected.' };
  }

  if (!timingSafeEqual(stored.nonce, nonce)) {
    clearPendingAuthHandoff();
    return { ok: false, error: 'Security nonce mismatch. Sign-in was rejected.' };
  }

  const expectedPayloadHash = (
    await sha256Hex(`${HASH_PREFIX}|${idToken}|${stateHash}|${nonce}|${expRaw}`)
  ).toLowerCase();
  if (!timingSafeEqual(expectedPayloadHash, payloadHash)) {
    clearPendingAuthHandoff();
    return { ok: false, error: 'Payload integrity hash mismatch. Sign-in was rejected.' };
  }

  // Consume one-time handoff secret immediately to prevent replay.
  clearPendingAuthHandoff();
  return { ok: true, idToken };
}

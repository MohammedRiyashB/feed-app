// End-to-End Encryption (E2EE) for private 1:1 Feed text messages.
// Uses Web Crypto ECDH P-256 + HKDF-SHA-256 + AES-256-GCM.
// Keys live strictly on the user's device (localStorage); the server only sees ciphertext.

export const DM_E2EE_KEY_PREFIX = '__FEED_DMKEY__:';
export const DM_E2EE_MSG_PREFIX = '__FEED_E2EE__:';

interface StoredKeyPairJwk {
  pub: JsonWebKey;
  priv: JsonWebKey;
  pubB64: string;
}

interface EncryptedDmPayload {
  v: 1;
  iv: string;
  ct: string;
  senderPub: string;
}

function bytesToB64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const norm = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm + '='.repeat((4 - (norm.length % 4)) % 4);
  const bin = atob(pad);
  const buf = new ArrayBuffer(bin.length);
  const out = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function storageKeyForThread(myUid: string, threadId: string): string {
  return `feed_dm_e2ee_kp_v1:${myUid}:${threadId}`;
}

export function isDmKeyControlText(text: string | undefined): boolean {
  return Boolean(text && text.startsWith(DM_E2EE_KEY_PREFIX));
}

export function isDmEncryptedText(text: string | undefined): boolean {
  return Boolean(text && text.startsWith(DM_E2EE_MSG_PREFIX));
}

export function encodeDmKeyControl(pubKeyB64: string): string {
  return `${DM_E2EE_KEY_PREFIX}${pubKeyB64}`;
}

export function parseDmKeyControl(text: string | undefined): string | null {
  if (!text || !text.startsWith(DM_E2EE_KEY_PREFIX)) return null;
  const raw = text.slice(DM_E2EE_KEY_PREFIX.length).trim();
  return raw.length > 40 ? raw : null;
}

export async function getOrCreateThreadIdentity(
  myUid: string,
  threadId: string
): Promise<{ publicKey: CryptoKey; privateKey: CryptoKey; pubB64: string }> {
  const key = storageKeyForThread(myUid, threadId);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredKeyPairJwk;
      const publicKey = await crypto.subtle.importKey(
        'jwk',
        parsed.pub,
        { name: 'ECDH', namedCurve: 'P-256' },
        true,
        []
      );
      const privateKey = await crypto.subtle.importKey(
        'jwk',
        parsed.priv,
        { name: 'ECDH', namedCurve: 'P-256' },
        true,
        ['deriveBits']
      );
      return { publicKey, privateKey, pubB64: parsed.pubB64 };
    }
  } catch {
    // Regenerate if storage is corrupt
  }

  const kp = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const pubJwk = await crypto.subtle.exportKey('jwk', kp.publicKey);
  const privJwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const rawPub = await crypto.subtle.exportKey('raw', kp.publicKey);
  const pubB64 = bytesToB64Url(new Uint8Array(rawPub));

  try {
    const stored: StoredKeyPairJwk = { pub: pubJwk, priv: privJwk, pubB64 };
    localStorage.setItem(key, JSON.stringify(stored));
  } catch {
    // Non-fatal storage warning
  }

  return { publicKey: kp.publicKey, privateKey: kp.privateKey, pubB64 };
}

export async function deriveThreadAesKey(
  myPrivateKey: CryptoKey,
  myPubB64: string,
  peerPubB64: string,
  threadId: string
): Promise<{ aesKey: CryptoKey; safetyCode: string }> {
  const peerRaw = b64UrlToBytes(peerPubB64);
  const peerKey = await crypto.subtle.importKey(
    'raw',
    peerRaw,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const sharedBits = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: peerKey },
    myPrivateKey,
    256
  );

  const hkdfKey = await crypto.subtle.importKey(
    'raw',
    sharedBits,
    { name: 'HKDF' },
    false,
    ['deriveKey']
  );

  const enc = new TextEncoder();
  const ordered = [myPubB64, peerPubB64].sort();
  const saltBytes = new Uint8Array(
    await crypto.subtle.digest('SHA-256', enc.encode(`${threadId}|${ordered[0]}|${ordered[1]}`))
  );

  const aesKey = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: saltBytes,
      info: enc.encode('feed-dm-e2ee-v1'),
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  // Order-independent 20-digit verification code (4 x 5 digits)
  const parts: string[] = [];
  for (let i = 0; i < 4; i++) {
    const v =
      ((saltBytes[i * 3] << 16) | (saltBytes[i * 3 + 1] << 8) | saltBytes[i * 3 + 2]) % 100000;
    parts.push(String(v).padStart(5, '0'));
  }

  return { aesKey, safetyCode: parts.join(' ') };
}

export async function encryptDmText(
  aesKey: CryptoKey,
  senderPub: string,
  plaintext: string
): Promise<string> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);
  const ctBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoded
  );
  const payload: EncryptedDmPayload = {
    v: 1,
    iv: bytesToB64Url(iv),
    ct: bytesToB64Url(new Uint8Array(ctBuf)),
    senderPub,
  };
  return `${DM_E2EE_MSG_PREFIX}${JSON.stringify(payload)}`;
}

export async function decryptDmText(
  aesKey: CryptoKey,
  wireText: string
): Promise<string | null> {
  if (!wireText.startsWith(DM_E2EE_MSG_PREFIX)) return wireText;
  try {
    const payload = JSON.parse(wireText.slice(DM_E2EE_MSG_PREFIX.length)) as EncryptedDmPayload;
    if (!payload?.iv || !payload?.ct) return null;
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64UrlToBytes(payload.iv) },
      aesKey,
      b64UrlToBytes(payload.ct)
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    return null;
  }
}

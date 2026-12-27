// End-to-End Encryption (E2EE) helpers for Feed Audio & Video Calls.
// Uses Web Crypto ECDH P-256 ephemeral key exchange + HKDF-SHA-256 + AES-256-GCM
// for signaling payloads and optional WebRTC encoded-frame E2EE transforms.

const MAGIC_0 = 0xf3;
const MAGIC_1 = 0xe2;
const IV_LENGTH = 12;

export interface EncryptedBlob {
  iv: string;
  ct: string;
}

export interface CallCryptoSession {
  signalingKey: CryptoKey;
  mediaKey: CryptoKey;
  safetyNumber: string; // 60-digit WhatsApp-style verification number (12 x 5)
  sasEmojis: string[]; // 4-emoji quick comparison string
}

const SAS_EMOJI_POOL = [
  '🔐', '🛡️', '🌿', '⚡', '🎧', '🌊', '🛰️', '🔥',
  '🧭', '🌙', '💎', '🦋', '🎯', '🚀', '🌸', '☀️',
  '🎵', '🔑', '🧩', '🪐', '🏔️', '🦅', '🍀', '🎨',
  '🏆', '🔔', '🌈', '⭐', '🦚', '🐬', '✨', '🧲',
];

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return buf;
}

export function randomSaltBase64Url(len = 16): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export async function generateCallKeyPair(): Promise<{
  keyPair: CryptoKeyPair;
  publicKeyB64: string;
}> {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits']
  );
  const rawPub = await crypto.subtle.exportKey('raw', keyPair.publicKey);
  return {
    keyPair,
    publicKeyB64: bytesToBase64Url(new Uint8Array(rawPub)),
  };
}

export async function deriveCallCryptoSession(params: {
  myPrivateKey: CryptoKey;
  myPublicKeyB64: string;
  peerPublicKeyB64: string;
  saltB64: string;
}): Promise<CallCryptoSession> {
  const peerPubBytes = base64UrlToBytes(params.peerPublicKeyB64);
  const peerPublicKey = await crypto.subtle.importKey(
    'raw',
    peerPubBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const sharedBits = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: peerPublicKey },
    params.myPrivateKey,
    256
  );

  const hkdfKey = await crypto.subtle.importKey(
    'raw',
    sharedBits,
    { name: 'HKDF' },
    false,
    ['deriveKey', 'deriveBits']
  );

  const salt = base64UrlToBytes(params.saltB64);
  const enc = new TextEncoder();

  const signalingKey = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: enc.encode('feed-e2ee-signaling-v1'),
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  const mediaKey = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: enc.encode('feed-e2ee-media-v1'),
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  // Order-independent fingerprint so both caller and callee derive identical safety numbers
  const orderedKeys = [params.myPublicKeyB64, params.peerPublicKeyB64].sort();
  const fpInput = enc.encode(`${orderedKeys[0]}|${orderedKeys[1]}|${params.saltB64}`);
  const fpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', toArrayBuffer(fpInput)));

  // Build 12 groups of 5 digits (60 digits total)
  const digits: string[] = [];
  for (let i = 0; i < 12; i++) {
    const a = fpHash[(i * 2) % fpHash.length];
    const b = fpHash[(i * 2 + 1) % fpHash.length];
    const c = fpHash[(i * 3 + 7) % fpHash.length];
    const value = ((a << 16) | (b << 8) | c) % 100000;
    digits.push(String(value).padStart(5, '0'));
  }

  const sasEmojis = [0, 1, 2, 3].map((idx) => SAS_EMOJI_POOL[fpHash[idx * 5] % SAS_EMOJI_POOL.length]);

  return {
    signalingKey,
    mediaKey,
    safetyNumber: digits.join(' '),
    sasEmojis,
  };
}

export async function encryptSignalPayload(
  key: CryptoKey,
  payload: unknown
): Promise<EncryptedBlob> {
  const iv = new Uint8Array(IV_LENGTH);
  crypto.getRandomValues(iv);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const ctBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(plaintext)
  );
  return {
    iv: bytesToBase64Url(iv),
    ct: bytesToBase64Url(new Uint8Array(ctBuf)),
  };
}

export async function decryptSignalPayload<T>(
  key: CryptoKey,
  blob: EncryptedBlob
): Promise<T> {
  const iv = base64UrlToBytes(blob.iv);
  const ct = base64UrlToBytes(blob.ct);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ct
  );
  const decoded = new TextDecoder().decode(plainBuf);
  return JSON.parse(decoded) as T;
}

interface InsertableStreamChunk {
  data: ArrayBuffer;
}

interface EncodedStreamsPair {
  readable: ReadableStream<InsertableStreamChunk>;
  writable: WritableStream<InsertableStreamChunk>;
}

/**
 * Checks whether the current browser supports WebRTC Insertable Streams
 * for application-layer AES-256-GCM media frame encryption on top of DTLS-SRTP.
 */
export function supportsEncodedFrameE2ee(): boolean {
  if (typeof window === 'undefined' || typeof RTCRtpSender === 'undefined') return false;
  const proto = RTCRtpSender.prototype as unknown as {
    createEncodedStreams?: () => EncodedStreamsPair;
  };
  return typeof proto.createEncodedStreams === 'function';
}

function unencryptedPrefixLength(data: Uint8Array, kind: 'audio' | 'video'): number {
  if (data.byteLength <= 16) return 0;
  // Preserve minimum codec framing header so jitter/depayload buffers stay healthy
  return kind === 'audio' ? 1 : 10;
}

export function attachSenderFrameEncryptor(
  sender: RTCRtpSender,
  mediaKey: CryptoKey,
  kind: 'audio' | 'video'
): boolean {
  const withStreams = sender as unknown as {
    createEncodedStreams?: () => EncodedStreamsPair;
  };
  if (typeof withStreams.createEncodedStreams !== 'function') return false;

  try {
    const streams = withStreams.createEncodedStreams();
    const noncePrefix = new Uint8Array(8);
    crypto.getRandomValues(noncePrefix);
    let frameCounter = 0;

    const transform = new TransformStream<InsertableStreamChunk, InsertableStreamChunk>({
      async transform(frame, controller) {
        const plain = new Uint8Array(frame.data);
        if (plain.byteLength === 0) {
          controller.enqueue(frame);
          return;
        }
        const prefixLen = unencryptedPrefixLength(plain, kind);
        const body = plain.subarray(prefixLen);

        const iv = new Uint8Array(IV_LENGTH);
        iv.set(noncePrefix, 0);
        const counter = frameCounter++;
        const ivView = new DataView(iv.buffer);
        ivView.setUint32(8, counter >>> 0, false);

        try {
          const encryptedBuf = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: toArrayBuffer(iv) },
            mediaKey,
            toArrayBuffer(body)
          );
          const encrypted = new Uint8Array(encryptedBuf);
          const out = new Uint8Array(prefixLen + 2 + IV_LENGTH + encrypted.byteLength);
          if (prefixLen > 0) out.set(plain.subarray(0, prefixLen), 0);
          out[prefixLen] = MAGIC_0;
          out[prefixLen + 1] = MAGIC_1;
          out.set(iv, prefixLen + 2);
          out.set(encrypted, prefixLen + 2 + IV_LENGTH);
          frame.data = out.buffer;
          controller.enqueue(frame);
        } catch {
          // Drop frame rather than transmitting plaintext if encryption fails
        }
      },
    });

    void streams.readable.pipeThrough(transform).pipeTo(streams.writable).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export function attachReceiverFrameDecryptor(
  receiver: RTCRtpReceiver,
  mediaKey: CryptoKey,
  kind: 'audio' | 'video'
): boolean {
  const withStreams = receiver as unknown as {
    createEncodedStreams?: () => EncodedStreamsPair;
  };
  if (typeof withStreams.createEncodedStreams !== 'function') return false;

  try {
    const streams = withStreams.createEncodedStreams();

    const transform = new TransformStream<InsertableStreamChunk, InsertableStreamChunk>({
      async transform(frame, controller) {
        const raw = new Uint8Array(frame.data);
        if (raw.byteLength === 0) return;

        // Check header offset for our E2EE frame marker
        const candidateOffsets = kind === 'audio' ? [1, 0] : [10, 0];
        let prefixLen = -1;
        for (const off of candidateOffsets) {
          if (
            raw.byteLength > off + 2 + IV_LENGTH + 16 &&
            raw[off] === MAGIC_0 &&
            raw[off + 1] === MAGIC_1
          ) {
            prefixLen = off;
            break;
          }
        }
        if (prefixLen < 0) {
          // Drop untagged or corrupted frames during active E2EE mode
          return;
        }

        const iv = raw.subarray(prefixLen + 2, prefixLen + 2 + IV_LENGTH);
        const ciphertext = raw.subarray(prefixLen + 2 + IV_LENGTH);

        try {
          const decryptedBuf = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: toArrayBuffer(iv) },
            mediaKey,
            toArrayBuffer(ciphertext)
          );
          const decrypted = new Uint8Array(decryptedBuf);
          const out = new Uint8Array(prefixLen + decrypted.byteLength);
          if (prefixLen > 0) out.set(raw.subarray(0, prefixLen), 0);
          out.set(decrypted, prefixLen);
          frame.data = out.buffer;
          controller.enqueue(frame);
        } catch {
          // Drop any frame that fails AES-GCM authentication tag verification
        }
      },
    });

    void streams.readable.pipeThrough(transform).pipeTo(streams.writable).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

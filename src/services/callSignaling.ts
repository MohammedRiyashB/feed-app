import type { EncryptedBlob } from './callCrypto';

// Signaling rides inside the existing Firestore /messages collection (strictly hidden from chat UI
// and cleaned up after handling) so E2EE calls work immediately on https://feedmedia.web.app/
// without needing a separate Firestore rules deployment.
export const SIGNAL_PREFIX = '__FEED_SIG__:';
export const CALL_LOG_PREFIX = '__FEED_CALL_LOG__:';

export type CallType = 'audio' | 'video';

export type CallSignalKind =
  | 'invite'
  | 'accept'
  | 'decline'
  | 'hangup'
  | 'offer'
  | 'answer'
  | 'ice'
  | 'ice_restart'
  | 'media_state';

export interface CallSignalEnvelope {
  v: 1;
  callId: string;
  kind: CallSignalKind;
  ts: number;
  callType?: CallType;
  pubKey?: string;
  salt?: string;
  e2eeFrames?: boolean;
  reason?: 'declined' | 'busy' | 'timeout' | 'error';
  durationSec?: number;
  enc?: EncryptedBlob;
}

export interface CallLogEntry {
  callType: CallType;
  status: 'ended' | 'missed' | 'declined' | 'busy';
  durationSec: number;
  e2ee: boolean;
}

interface ChunkWireFrame {
  g: string; // group id for reassembly
  i: number; // chunk index
  n: number; // total chunks
  d: string; // slice of JSON string
}

const MAX_CHUNK_DATA = 860; // keeps total text strictly <= 960 chars (Firestore limit is 1000)

export function isSignalText(text: string | undefined): boolean {
  return Boolean(text && text.startsWith(SIGNAL_PREFIX));
}

export function isCallLogText(text: string | undefined): boolean {
  return Boolean(text && text.startsWith(CALL_LOG_PREFIX));
}

export function encodeSignalChunks(envelope: CallSignalEnvelope): string[] {
  const json = JSON.stringify(envelope);
  const direct = `${SIGNAL_PREFIX}${json}`;
  if (direct.length <= 980) {
    return [direct];
  }

  const groupId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const total = Math.ceil(json.length / MAX_CHUNK_DATA);
  const chunks: string[] = [];
  for (let i = 0; i < total; i++) {
    const frame: ChunkWireFrame = {
      g: groupId,
      i,
      n: total,
      d: json.slice(i * MAX_CHUNK_DATA, (i + 1) * MAX_CHUNK_DATA),
    };
    chunks.push(`${SIGNAL_PREFIX}~${JSON.stringify(frame)}`);
  }
  return chunks;
}

export class SignalAssembler {
  private pending = new Map<string, { parts: (string | undefined)[]; total: number; createdAt: number }>();

  ingest(text: string): CallSignalEnvelope | null {
    if (!text.startsWith(SIGNAL_PREFIX)) return null;
    const raw = text.slice(SIGNAL_PREFIX.length);
    this.evictStale();

    try {
      if (raw.startsWith('~')) {
        const frame = JSON.parse(raw.slice(1)) as ChunkWireFrame;
        if (!frame || typeof frame.g !== 'string' || typeof frame.i !== 'number' || typeof frame.n !== 'number') {
          return null;
        }
        let bucket = this.pending.get(frame.g);
        if (!bucket) {
          bucket = { parts: new Array(frame.n).fill(undefined), total: frame.n, createdAt: Date.now() };
          this.pending.set(frame.g, bucket);
        }
        bucket.parts[frame.i] = frame.d;
        const complete = bucket.parts.every((p) => typeof p === 'string');
        if (!complete) return null;
        this.pending.delete(frame.g);
        return JSON.parse(bucket.parts.join('')) as CallSignalEnvelope;
      }
      return JSON.parse(raw) as CallSignalEnvelope;
    } catch {
      return null;
    }
  }

  clear() {
    this.pending.clear();
  }

  private evictStale() {
    const cutoff = Date.now() - 30_000;
    this.pending.forEach((value, key) => {
      if (value.createdAt < cutoff) this.pending.delete(key);
    });
  }
}

export function encodeCallLog(entry: CallLogEntry): string {
  return `${CALL_LOG_PREFIX}${JSON.stringify(entry)}`;
}

export function parseCallLog(text: string | undefined): CallLogEntry | null {
  if (!text || !text.startsWith(CALL_LOG_PREFIX)) return null;
  try {
    const parsed = JSON.parse(text.slice(CALL_LOG_PREFIX.length)) as Partial<CallLogEntry>;
    if (parsed.callType !== 'audio' && parsed.callType !== 'video') return null;
    return {
      callType: parsed.callType,
      status:
        parsed.status === 'missed' ||
        parsed.status === 'declined' ||
        parsed.status === 'busy'
          ? parsed.status
          : 'ended',
      durationSec: Math.max(0, Math.floor(Number(parsed.durationSec || 0))),
      e2ee: Boolean(parsed.e2ee ?? true),
    };
  } catch {
    return null;
  }
}

export function getCallLogPreview(text: string | undefined): string | null {
  const entry = parseCallLog(text);
  if (!entry) return null;
  const label = entry.callType === 'video' ? 'Video call' : 'Voice call';
  if (entry.status === 'missed') return `Missed ${label.toLowerCase()}`;
  if (entry.status === 'declined') return `${label} · Declined`;
  if (entry.status === 'busy') return `${label} · Busy`;
  const m = Math.floor(entry.durationSec / 60);
  const s = entry.durationSec % 60;
  return entry.durationSec > 0
    ? `${label} · ${m}:${String(s).padStart(2, '0')}`
    : label;
}

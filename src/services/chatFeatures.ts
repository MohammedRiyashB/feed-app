// Structured chat enhancements compatible with existing Firestore /messages rules (<= 1000 chars):
// - Live typing indicators (ephemeral, hidden from UI)
// - Quoted-reply preview metadata (jump-to-message)
// - Disappearing message timers (1m / 1h / 24h)
// - View-once photos
// - Accurate online / last-seen formatter

export const TYPING_PREFIX = '__FEED_TYPE__:';
export const REPLY_PREFIX = '__FEED_RPL__:';
export const EXPIRES_PREFIX = '__FEED_EXP__:';
export const VIEW_ONCE_MARKER = '__FEED_VO__:1';

export type DisappearTimer = 0 | 60 | 3600 | 86400; // Off, 1m, 1h, 24h

export const DISAPPEAR_OPTIONS: { value: DisappearTimer; label: string; short: string }[] = [
  { value: 0, label: 'Off', short: 'Off' },
  { value: 60, label: '1 minute', short: '1m' },
  { value: 3600, label: '1 hour', short: '1h' },
  { value: 86400, label: '24 hours', short: '24h' },
];

export interface ReplyMeta {
  id: string;
  sender: string;
  text: string;
}

export interface DecodedDmContent {
  bodyText: string;
  replyTo?: ReplyMeta;
  expiresAtMs?: number;
  isViewOnce?: boolean;
}

export function isTypingSignalText(text: string | undefined): boolean {
  return Boolean(text && text.startsWith(TYPING_PREFIX));
}

export function encodeTypingSignal(threadId: string, typing: boolean): string {
  return `${TYPING_PREFIX}${JSON.stringify({ t: threadId, on: typing ? 1 : 0, ts: Date.now() })}`;
}

export function parseTypingSignal(
  text: string | undefined
): { threadId: string; on: boolean; ts: number } | null {
  if (!text || !text.startsWith(TYPING_PREFIX)) return null;
  try {
    const parsed = JSON.parse(text.slice(TYPING_PREFIX.length)) as {
      t?: string;
      on?: number;
      ts?: number;
    };
    if (!parsed.t || typeof parsed.ts !== 'number') return null;
    return { threadId: parsed.t, on: Boolean(parsed.on), ts: parsed.ts };
  } catch {
    return null;
  }
}

export function encodeViewOnceText(expiresAtMs?: number): string {
  if (expiresAtMs && expiresAtMs > 0) {
    return `${EXPIRES_PREFIX}${expiresAtMs}|${VIEW_ONCE_MARKER}`;
  }
  return VIEW_ONCE_MARKER;
}

export function encodeDmText(params: {
  text: string;
  replyTo?: ReplyMeta | null;
  expiresAtMs?: number;
}): string {
  let out = params.text;
  if (params.replyTo) {
    const meta: ReplyMeta = {
      id: params.replyTo.id,
      sender: params.replyTo.sender.slice(0, 28),
      text: params.replyTo.text.slice(0, 88),
    };
    out = `${REPLY_PREFIX}${JSON.stringify(meta)}\n${out}`;
  }
  if (params.expiresAtMs && params.expiresAtMs > 0) {
    out = `${EXPIRES_PREFIX}${params.expiresAtMs}|${out}`;
  }
  return out;
}

export function decodeDmText(rawText: string | undefined): DecodedDmContent {
  if (!rawText) return { bodyText: '' };
  let rest = rawText;
  let expiresAtMs: number | undefined;
  let replyTo: ReplyMeta | undefined;
  let isViewOnce = false;

  if (rest.startsWith(EXPIRES_PREFIX)) {
    const pipeIdx = rest.indexOf('|');
    if (pipeIdx > EXPIRES_PREFIX.length) {
      const parsed = Number(rest.slice(EXPIRES_PREFIX.length, pipeIdx));
      if (Number.isFinite(parsed) && parsed > 0) expiresAtMs = parsed;
      rest = rest.slice(pipeIdx + 1);
    }
  }

  if (rest === VIEW_ONCE_MARKER) {
    return { bodyText: '', isViewOnce: true, expiresAtMs };
  }

  if (rest.startsWith(REPLY_PREFIX)) {
    const nlIdx = rest.indexOf('\n');
    if (nlIdx > REPLY_PREFIX.length) {
      try {
        const parsed = JSON.parse(rest.slice(REPLY_PREFIX.length, nlIdx)) as Partial<ReplyMeta>;
        if (parsed.id && parsed.text) {
          replyTo = {
            id: String(parsed.id),
            sender: String(parsed.sender || 'member'),
            text: String(parsed.text),
          };
          rest = rest.slice(nlIdx + 1);
        }
      } catch {
        // Leave text untouched if malformed
      }
    }
  }

  return { bodyText: rest, replyTo, expiresAtMs, isViewOnce };
}

export function isMessageExpired(rawText: string | undefined, nowMs = Date.now()): boolean {
  const { expiresAtMs } = decodeDmText(rawText);
  return Boolean(expiresAtMs && nowMs >= expiresAtMs);
}

export function formatTimeRemaining(expiresAtMs: number, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((expiresAtMs - nowMs) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h`;
}

export function isUserActivelyOnline(isOnline?: boolean, lastSeenMs?: number): boolean {
  if (!isOnline) return false;
  if (!lastSeenMs) return true;
  // Consider user online if heartbeat arrived within last 3.5 minutes
  return Date.now() - lastSeenMs < 210_000;
}

export function formatPresenceStatus(
  username: string,
  isOnline?: boolean,
  lastSeenMs?: number
): string {
  if (isUserActivelyOnline(isOnline, lastSeenMs)) return 'Active now';
  if (lastSeenMs && lastSeenMs > 0) {
    const diffSec = Math.max(0, Math.floor((Date.now() - lastSeenMs) / 1000));
    if (diffSec < 60) return 'Last seen just now';
    const min = Math.floor(diffSec / 60);
    if (min < 60) return `Last seen ${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `Last seen ${hr}h ago`;
    const days = Math.floor(hr / 24);
    if (days < 7) return `Last seen ${days}d ago`;
  }
  return `@${username}`;
}

export function loadOpenedViewOnceIds(uid: string): Set<string> {
  try {
    const raw = localStorage.getItem(`feed_vo_opened_v1:${uid}`);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

export function markViewOnceOpenedLocal(uid: string, messageId: string): void {
  try {
    const set = loadOpenedViewOnceIds(uid);
    set.add(messageId);
    const trimmed = Array.from(set).slice(-500);
    localStorage.setItem(`feed_vo_opened_v1:${uid}`, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

export function loadDisappearTimer(uid: string, threadId: string): DisappearTimer {
  try {
    const raw = Number(localStorage.getItem(`feed_disappear_v1:${uid}:${threadId}`));
    if (raw === 60 || raw === 3600 || raw === 86400) return raw;
    return 0;
  } catch {
    return 0;
  }
}

export function saveDisappearTimer(uid: string, threadId: string, timer: DisappearTimer): void {
  try {
    localStorage.setItem(`feed_disappear_v1:${uid}:${threadId}`, String(timer));
  } catch {
    // ignore storage errors
  }
}

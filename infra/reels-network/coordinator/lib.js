import { createHash } from 'node:crypto';

export function parseJsonStream(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    const values = [];
    for (const line of raw.split(/\r?\n/)) {
      const candidate = line.trim();
      if (!candidate) continue;
      try {
        values.push(JSON.parse(candidate));
      } catch {
        // Cluster progress streams may include non-JSON diagnostic lines.
      }
    }
    return values.length === 1 ? values[0] : values;
  }
}

export function extractCid(value) {
  const entries = Array.isArray(value) ? value : [value];
  for (const entry of [...entries].reverse()) {
    const cid = entry?.Hash ?? entry?.Cid ?? entry?.cid ?? entry?.Key;
    if (typeof cid === 'string' && /^(bafy|Qm)[a-zA-Z0-9]+$/.test(cid)) return cid;
  }
  return null;
}

export function countPinnedPeers(status) {
  const peerMap = status?.peer_map ?? status?.PeerMap ?? {};
  if (!peerMap || typeof peerMap !== 'object' || Array.isArray(peerMap)) return 0;
  return Object.values(peerMap).filter((peer) =>
    String(peer?.status ?? peer?.Status ?? '').toLowerCase() === 'pinned'
  ).length;
}

export function getPeerList(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.peers)) return value.peers;
  if (Array.isArray(value?.Peers)) return value.Peers;
  return [];
}

export function parseContentRange(value) {
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(String(value ?? ''));
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2]);
  const total = Number(match[3]);
  if (![start, end, total].every(Number.isSafeInteger) || start < 0 || end < start || total <= end) return null;
  return { start, end, total, length: end - start + 1 };
}

export function safeFileName(value) {
  const base = String(value ?? 'reel-video').normalize('NFKC').split(/[\\/]/).pop() ?? 'reel-video';
  const safe = base.replace(/[^a-zA-Z0-9._ -]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120);
  return safe || 'reel-video';
}

export function sha256Hex(value) {
  return createHash('sha256').update(value).digest('hex');
}

export function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

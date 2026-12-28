export const REELS_API_BASE = 'https://feed-akol.onrender.com';

export type ReelAuthUser = {
  getIdToken: () => Promise<string>;
};

export interface ReelFeedItem {
  id: string;
  ownerId?: string;
  ownerUsername?: string;
  createdAtMs?: number;
}

export interface ReelPlaybackInfo {
  url: string;
  posterUrl: string;
}

const PLAYBACK_URL_CACHE_TTL_MS = 5 * 60 * 60 * 1000;
const playbackInfoCache = new Map<string, { info: ReelPlaybackInfo; expiresAt: number }>();
const playbackInfoRequests = new Map<string, Promise<ReelPlaybackInfo>>();
const prewarmedFeedByUser = new Map<string, ReelFeedItem[]>();

export function getCachedReelPlaybackInfo(reelId: string): ReelPlaybackInfo | null {
  const cached = playbackInfoCache.get(reelId);
  if (!cached || cached.expiresAt <= Date.now()) {
    if (cached) playbackInfoCache.delete(reelId);
    return null;
  }
  return cached.info;
}

// One signed playback request is shared by the background warmer and the visible Reel.

export async function refreshReelPlaybackInfo(
  reelId: string,
  authUser: ReelAuthUser
): Promise<ReelPlaybackInfo> {
  playbackInfoCache.delete(reelId);
  playbackInfoRequests.delete(reelId);
  return getReelPlaybackInfo(reelId, authUser);
}

export async function getReelPlaybackInfo(
  reelId: string,
  authUser: ReelAuthUser
): Promise<ReelPlaybackInfo> {
  const cached = getCachedReelPlaybackInfo(reelId);
  if (cached) return cached;

  const pending = playbackInfoRequests.get(reelId);
  if (pending) return pending;

  const request = (async () => {
    const token = await authUser.getIdToken();
    const response = await fetch(
      REELS_API_BASE + '/api/reels/' + encodeURIComponent(reelId) + '/playback',
      {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
      }
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.url) {
      throw new Error(result.error || 'Unable to prepare this Reel.');
    }

    const info: ReelPlaybackInfo = {
      url: new URL(result.url, REELS_API_BASE).toString(),
      posterUrl: result.thumbnailUrl
        ? new URL(result.thumbnailUrl, REELS_API_BASE).toString()
        : '',
    };
    playbackInfoCache.set(reelId, {
      info,
      expiresAt: Date.now() + PLAYBACK_URL_CACHE_TTL_MS,
    });

    if (playbackInfoCache.size > 400) {
      const now = Date.now();
      for (const [key, entry] of playbackInfoCache) {
        if (entry.expiresAt <= now) playbackInfoCache.delete(key);
      }
      while (playbackInfoCache.size > 400) {
        const oldest = playbackInfoCache.keys().next().value;
        if (!oldest) break;
        playbackInfoCache.delete(oldest);
      }
    }
    return info;
  })();

  playbackInfoRequests.set(reelId, request);
  try {
    return await request;
  } finally {
    if (playbackInfoRequests.get(reelId) === request) {
      playbackInfoRequests.delete(reelId);
    }
  }
}


const warmedByteRanges = new Map<string, Promise<void>>();

// Cache only the first 512 KB of each upcoming MP4. Full adaptive buffering starts
// when a Reel becomes active, avoiding a multi-video bulk download on the Home tab.
export function prefetchReelBytes(url: string): Promise<void> {
  if (!url || warmedByteRanges.has(url)) {
    return warmedByteRanges.get(url) || Promise.resolve();
  }

  const request = (async () => {
    try {
      const response = await fetch(url, {
        headers: { Range: 'bytes=0-524287' },
        cache: 'force-cache',
        mode: 'cors',
      });
      if (response.status === 206) {
        await response.arrayBuffer();
      } else if (response.body) {
        // Some upstreams ignore Range; cancel rather than accidentally downloading a full MP4.
        await response.body.cancel();
      }
    } catch {
      // The visible player will retry through the normal media pipeline.
    }
  })();
  warmedByteRanges.set(url, request);
  if (warmedByteRanges.size > 500) {
    const oldest = warmedByteRanges.keys().next().value;
    if (oldest) warmedByteRanges.delete(oldest);
  }
  return request;
}

export function getReelPrefetchAhead(): number {
  if (typeof navigator === 'undefined') return 3;
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (connection?.saveData) return 1;
  if (connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g') return 1;
  if (connection?.effectiveType === '3g') return 2;
  return 4;
}

export function getReelBackgroundWarmCount(): number {
  if (typeof navigator === 'undefined') return 4;
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (connection?.saveData) return 1;
  if (connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g') return 1;
  if (connection?.effectiveType === '3g') return 2;
  return 4;
}

export function randomizedReelOrder<T extends ReelFeedItem>(items: T[]): T[] {
  const remaining = [...items];
  const ranked: T[] = [];
  const creatorCounts = new Map<string, number>();
  const now = Date.now();

  while (remaining.length > 0) {
    let bestIndex = 0;
    let bestKey = Number.POSITIVE_INFINITY;

    for (let index = 0; index < remaining.length; index += 1) {
      const reel = remaining[index];
      const ageHours = Math.max(0, (now - Number(reel.createdAtMs || now)) / 3600000);
      const freshness = Math.exp(-ageHours / (24 * 7));
      const recencyWeight = 0.55 + 0.45 * freshness;
      const creatorId = reel.ownerId || reel.ownerUsername || reel.id;
      const creatorCount = creatorCounts.get(creatorId) || 0;
      const diversityWeight = 1 / (1 + creatorCount * 1.4);
      const explorationWeight = 0.7 + Math.random() * 0.6;
      const weight = Math.max(0.05, recencyWeight * diversityWeight * explorationWeight);
      const key = -Math.log(Math.max(0.000000001, Math.random())) / weight;
      if (key < bestKey) {
        bestKey = key;
        bestIndex = index;
      }
    }

    const [selected] = remaining.splice(bestIndex, 1);
    ranked.push(selected);
    const creatorId = selected.ownerId || selected.ownerUsername || selected.id;
    creatorCounts.set(creatorId, (creatorCounts.get(creatorId) || 0) + 1);
  }
  return ranked;
}

export function setPrewarmedReelFeed(userId: string, items: ReelFeedItem[]): void {
  if (!userId) return;
  prewarmedFeedByUser.set(userId, items.slice(0, 150));
}

export function getPrewarmedReelFeed<T extends ReelFeedItem>(userId: string): T[] {
  return (prewarmedFeedByUser.get(userId) || []).slice() as T[];
}

// Instagram-style weighted randomized ranking engine for Feed home, Explore,
// Trending, Media, People suggestions, and Songs discovery.
// Stable within a session/scroll (seeded per load) and reshuffled on every refresh.

import type { Post, User } from '../types/instagram';
import type { SongTrack } from './musicService';

const ALGO_SEED_KEY = 'feed_algo_epoch_v1';

let sessionSeed = (() => {
  try {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return buf[0] || 0x9e3779b9;
    }
  } catch {
    // ignore
  }
  return Math.floor(Math.random() * 0xffffffff) || 0x9e3779b9;
})();

const seedListeners = new Set<(seed: number) => void>();

export function getAlgorithmSeed(): number {
  return sessionSeed;
}

export function reshuffleAlgorithmSeed(): number {
  try {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      sessionSeed = (buf[0] ^ (Date.now() & 0xffffffff)) >>> 0;
    } else {
      sessionSeed = (Math.floor(Math.random() * 0xffffffff) ^ Date.now()) >>> 0;
    }
    window.sessionStorage?.setItem(ALGO_SEED_KEY, String(sessionSeed));
  } catch {
    sessionSeed = (sessionSeed + 0x9e3779b9) >>> 0;
  }
  seedListeners.forEach((fn) => fn(sessionSeed));
  return sessionSeed;
}

export function subscribeAlgorithmSeed(fn: (seed: number) => void): () => void {
  seedListeners.add(fn);
  return () => seedListeners.delete(fn);
}

/** Deterministic FNV-1a 32-bit hash returning [0, 1) uniformly distributed noise. */
export function seededUnitRandom(key: string, seed: number): number {
  let h = (2166136261 ^ (seed >>> 0)) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Extra avalanche mixing for clean uniformity
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Stable Fisher-Yates shuffle keyed by seed. */
export function seededShuffle<T>(items: T[], getKey: (item: T) => string, seed: number): T[] {
  return [...items]
    .map((item) => ({ item, r: seededUnitRandom(getKey(item), seed) }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.item);
}

/** Spreads consecutive posts by the same author apart (Instagram creator diversity). */
function interleaveByCreator(items: Post[]): Post[] {
  if (items.length <= 2) return items;

  // Buckets keep each creator's score order intact while round-robin selection
  // avoids repeated Array.findIndex + splice work on large feeds.
  const queues = new Map<string, { posts: Post[]; cursor: number }>();
  for (const post of items) {
    const queue = queues.get(post.userId);
    if (queue) queue.posts.push(post);
    else queues.set(post.userId, { posts: [post], cursor: 0 });
  }

  const out: Post[] = [];
  let activeCreators = Array.from(queues.keys());
  while (activeCreators.length > 0) {
    const nextCreators: string[] = [];
    for (const creatorId of activeCreators) {
      const queue = queues.get(creatorId);
      if (!queue || queue.cursor >= queue.posts.length) continue;
      out.push(queue.posts[queue.cursor++]);
      if (queue.cursor < queue.posts.length) nextCreators.push(creatorId);
    }
    activeCreators = nextCreators;
  }
  return out;
}

function getEngagementScore(p: Post): number {
  const likes = p.likedByIds?.length || 0;
  const comments = p.comments?.length || 0;
  const reposts = p.repostedByIds?.length || 0;
  const raw = likes + comments * 2.3 + reposts * 2.6 + (p.media.length > 0 ? 1.2 : 0) + (p.poll ? 0.8 : 0);
  return Math.log1p(Math.max(0, raw));
}

function getRecencyFactor(timestampMs: number, nowMs: number, halfLifeHours = 48): number {
  const ageHours = Math.max(0, (nowMs - timestampMs) / 3_600_000);
  return Math.exp((-Math.LN2 * ageHours) / halfLifeHours);
}

export interface PostRankContext {
  seed: number;
  nowMs?: number;
  currentUserId: string;
  isFollowing: (userId: string) => boolean;
  mode: 'for_you' | 'following' | 'explore' | 'media' | 'ghost';
}

/**
 * Ranks posts with an Instagram-style randomized discovery + affinity + engagement + recency formula
 * and interleaves creators so the feed stays diverse and genuinely fresh on every refresh.
 */
export function rankPostsInstagramStyle(posts: Post[], ctx: PostRankContext): Post[] {
  const seenPostIds = new Set<string>();
  const candidates = posts.filter((post) => {
    if (!post.id || seenPostIds.has(post.id)) return false;
    seenPostIds.add(post.id);
    return true;
  });
  if (candidates.length <= 1) return candidates;
  const nowMs = ctx.nowMs ?? Date.now();

  const scored = candidates.map((post) => {
    const noise = seededUnitRandom(`post:${ctx.mode}:${post.id}`, ctx.seed);
    const engagement = getEngagementScore(post);
    const recency = getRecencyFactor(post.timestampMs, nowMs, ctx.mode === 'ghost' ? 12 : 56);
    const affinity =
      post.userId === ctx.currentUserId
        ? 0.22
        : ctx.isFollowing(post.userId)
        ? 0.55
        : 0.1;
    const richness =
      (post.media.length > 0 ? 0.32 : 0) +
      (post.media.length > 1 ? 0.12 : 0) +
      (post.caption.includes('[[song:') ? 0.18 : 0);

    let score: number;
    if (ctx.mode === 'explore' || ctx.mode === 'media') {
      // Heavy random discovery + visual richness + engagement momentum
      score = noise * 2.4 + Math.min(1.6, engagement * 0.42) + richness + recency * 0.35;
    } else if (ctx.mode === 'following') {
      // Balanced following feed: fresh randomization + stronger recency
      score = noise * 1.45 + recency * 1.15 + Math.min(1.2, engagement * 0.32) + affinity * 0.4;
    } else {
      // For you & Ghost: true Instagram discovery blend (randomized mix every refresh)
      score = noise * 2.25 + affinity + Math.min(1.5, engagement * 0.38) + recency * 0.72 + richness * 0.8;
    }

    return { post, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return interleaveByCreator(scored.map((x) => x.post));
}

export interface TrendingTopicItem {
  label: string;
  count: number;
  userIds: Set<string>;
  thumbSrc?: string;
  latestMs?: number;
  engagement?: number;
}

export function rankTrendingTopics(
  items: TrendingTopicItem[],
  seed: number,
  nowMs = Date.now()
): TrendingTopicItem[] {
  return [...items]
    .map((item) => {
      const noise = seededUnitRandom(`trend:${item.label.toLowerCase()}`, seed);
      const volume = Math.log1p(item.count + item.userIds.size * 0.8);
      const recency = item.latestMs ? getRecencyFactor(item.latestMs, nowMs, 72) : 0.3;
      const eng = Math.log1p(item.engagement ?? 0) * 0.25;
      const score = noise * 1.85 + volume * 0.65 + recency * 0.45 + eng;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);
}

export function rankPeopleSuggestions(
  users: User[],
  ctx: { seed: number; isFollowing: (userId: string) => boolean; hasQuery?: boolean }
): User[] {
  if (users.length <= 1) return users;
  return [...users]
    .map((u) => {
      const noise = seededUnitRandom(`person:${u.id}`, ctx.seed);
      const unfollowedBoost = ctx.isFollowing(u.id) ? 0 : 1.0;
      const popularity = Math.min(0.65, Math.log1p(u.followersCount || 0) * 0.14);
      const verifiedBoost = u.verified ? 0.2 : 0;
      const activeBoost = u.isOnline ? 0.18 : 0;
      const score = ctx.hasQuery
        ? noise * 0.9 + verifiedBoost + popularity + unfollowedBoost * 0.4
        : noise * 2.1 + unfollowedBoost + popularity + verifiedBoost + activeBoost;
      return { u, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.u);
}

export function rankSongsRandomized(songs: SongTrack[], seed: number, scope = 'songs'): SongTrack[] {
  if (songs.length <= 1) return songs;
  return seededShuffle(songs, (s) => `${scope}:${s.id}:${s.title}:${s.artist}`, seed);
}

/**
 * Ultra-fast IndexedDB warm snapshot cache for Feed.
 * Hydrates users, follows, posts, comments, likes, reposts, pollVotes, saves,
 * stories, messages, and notifications in <5ms BEFORE Firestore connects,
 * while background listeners sync fresh deltas seamlessly.
 */

const DB_NAME = 'feed_warm_cache_v1';
const STORE_NAME = 'snapshots';
const DB_VERSION = 1;

export interface FeedWarmSnapshot {
  savedAtMs: number;
  users?: unknown[];
  follows?: unknown[];
  posts?: unknown[];
  comments?: unknown[];
  likes?: unknown[];
  reposts?: unknown[];
  pollVotes?: unknown[];
  saves?: unknown[];
  stories?: unknown[];
  messages?: unknown[];
  notifications?: unknown[];
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadFeedSnapshot(uid: string): Promise<FeedWarmSnapshot | null> {
  if (!uid) return null;
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(`snap:${uid}`);
      req.onsuccess = () => {
        db.close();
        const val = req.result as FeedWarmSnapshot | undefined;
        resolve(val && typeof val === 'object' ? val : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveFeedSnapshot(uid: string, snapshot: FeedWarmSnapshot): Promise<void> {
  if (!uid) return;
  const db = await openCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(snapshot, `snap:${uid}`);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

const preloadedUrls = new Set<string>();

/** Silently warms the browser image cache for top feed media and avatars. */
export function warmMediaUrls(urls: (string | undefined)[]): void {
  if (typeof Image === 'undefined') return;
  let count = 0;
  for (const url of urls) {
    if (!url || count >= 18) continue;
    if (url.startsWith('data:') && url.length > 200000) continue;
    if (preloadedUrls.has(url)) continue;
    preloadedUrls.add(url);
    count += 1;
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
    } catch {
      // ignore
    }
  }
}

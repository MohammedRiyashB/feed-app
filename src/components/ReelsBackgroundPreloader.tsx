import React, { useEffect, useState } from 'react';
import {
  collection,
  getDocs,
  getDocsFromCache,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { firestoreDb } from '../firebase';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  getReelBackgroundWarmCount,
  getReelPlaybackInfo,
  prefetchReelBytes,
  randomizedReelOrder,
  setPrewarmedReelFeed,
  type ReelAuthUser,
  type ReelFeedItem,
  type ReelPlaybackInfo,
} from '../services/reelsPlayback';

interface WarmVideo {
  id: string;
  info: ReelPlaybackInfo;
}

export const ReelsBackgroundPreloader: React.FC = () => {
  const { authUser, authReady } = useInstagram();
  const { parsed } = useRouter();
  const [warmVideos, setWarmVideos] = useState<WarmVideo[]>([]);

  useEffect(() => {
    if (!authReady || !authUser) return;
    let cancelled = false;
    let timer = 0;

    const warmFromRecords = (records: ReelFeedItem[]) => {
      if (!records.length || cancelled) return;
      const ordered = randomizedReelOrder(records);
      setPrewarmedReelFeed(authUser.uid, ordered);
      const selected = ordered.slice(0, getReelBackgroundWarmCount());

      // Resolve URLs concurrently; the browser then warms a bounded number of MP4 streams.
      void Promise.all(selected.map(async (reel) => {
        try {
          const info = await getReelPlaybackInfo(reel.id, authUser as ReelAuthUser);
          void prefetchReelBytes(info.url);
          return { id: reel.id, info };
        } catch {
          return null;
        }
      })).then((resolved) => {
        if (cancelled) return;
        setWarmVideos(resolved.filter((item): item is WarmVideo => Boolean(item)));
      });
    };

    const run = async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const reelsQuery = query(
        collection(firestoreDb, 'reels'),
        where('visibility', '==', 'public'),
        limit(100)
      );

      try {
        const cached = await getDocsFromCache(reelsQuery);
        if (!cancelled && cached.docs.length) {
          warmFromRecords(cached.docs.map((doc) => ({
            id: doc.id,
            ...(doc.data() as Omit<ReelFeedItem, 'id'>),
          })));
        }
      } catch {
        // First launch or cleared local cache: continue with the server snapshot.
      }

      try {
        const fresh = await getDocs(reelsQuery);
        if (!cancelled && fresh.docs.length) {
          const records = fresh.docs.map((doc) => ({
            id: doc.id,
            ...(doc.data() as Omit<ReelFeedItem, 'id'>),
          }));
          warmFromRecords(records);
        }
      } catch {
        // Reels page will show its own normal retry state if the network is unavailable.
      }
    };

    const start = () => { void run(); };
    const w = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(start, { timeout: 700 });
      return () => {
        cancelled = true;
        w.cancelIdleCallback?.(id);
      };
    }
    timer = window.setTimeout(start, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [authReady, authUser]);

  const shouldKeepHiddenMediaWarm = parsed.page !== 'reels';

  return (
    <div className="fr-background-preloader" aria-hidden="true">
      {shouldKeepHiddenMediaWarm && warmVideos.map(({ id, info }) => (
        <video
          key={id}
          src={info.url}
          poster={info.posterUrl || undefined}
          muted
          playsInline
          preload="metadata"
          width={360}
          height={640}
          tabIndex={-1}
        />
      ))}
    </div>
  );
};

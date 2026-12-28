import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { firestoreDb } from '../firebase';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { ReelsIcon } from './Icons';

const REELS_API_BASE = 'https://feed-akol.onrender.com';
const MAX_REEL_BYTES = 20 * 1024 * 1024;

interface ReelRecord {
  id: string;
  ownerId: string;
  ownerUsername: string;
  ownerName: string;
  ownerAvatar: string;
  caption: string;
  createdAtMs: number;
  telegramFileId: string;
  sizeBytes: number;
  durationSeconds: number;
  width: number;
  height: number;
}

type AuthUser = { getIdToken: () => Promise<string> };

type FeedMode = 'foryou' | 'following';

const PLAYBACK_URL_CACHE_TTL_MS = 5 * 60 * 60 * 1000;
const playbackUrlCache = new Map<string, { url: string; expiresAt: number }>();
const playbackUrlRequests = new Map<string, Promise<string>>();

// Reuse signed playback URLs and in-flight requests across each Reel slide.
async function getReelPlaybackUrl(reelId: string, authUser: AuthUser): Promise<string> {
  const now = Date.now();
  const cached = playbackUrlCache.get(reelId);
  if (cached && cached.expiresAt > now) return cached.url;

  const pending = playbackUrlRequests.get(reelId);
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

    const url = new URL(result.url, REELS_API_BASE).toString();
    playbackUrlCache.set(reelId, {
      url,
      expiresAt: Date.now() + PLAYBACK_URL_CACHE_TTL_MS,
    });

    if (playbackUrlCache.size > 300) {
      const timestamp = Date.now();
      for (const [key, entry] of playbackUrlCache) {
        if (entry.expiresAt <= timestamp) playbackUrlCache.delete(key);
      }
      while (playbackUrlCache.size > 300) {
        const oldestKey = playbackUrlCache.keys().next().value;
        if (!oldestKey) break;
        playbackUrlCache.delete(oldestKey);
      }
    }

    return url;
  })();

  playbackUrlRequests.set(reelId, request);
  try {
    return await request;
  } finally {
    if (playbackUrlRequests.get(reelId) === request) {
      playbackUrlRequests.delete(reelId);
    }
  }
}

function getReelPrefetchAhead(): number {
  if (typeof navigator === 'undefined') return 3;
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;

  if (connection?.saveData) return 1;
  if (connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g') return 1;
  if (connection?.effectiveType === '3g') return 2;
  return 3;
}

// Fresh Reels receive a higher chance of appearing early, while creator
// diversity and a random exploration factor prevent a simple newest-first feed.
function randomizedReelOrder(items: ReelRecord[]): ReelRecord[] {
  const remaining = [...items];
  const ranked: ReelRecord[] = [];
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

const ReelGlyph: React.FC<{
  name: 'back' | 'plus' | 'heart' | 'comment' | 'share' | 'more' | 'volume' | 'mute' | 'play' | 'close' | 'music' | 'trash';
  size?: number;
  filled?: boolean;
}> = ({ name, size = 25, filled = false }) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  if (name === 'back') return <svg {...common}><path d="M19 12H5M12 19l-7-7 7-7" /></svg>;
  if (name === 'plus') return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>;
  if (name === 'heart') return <svg {...common} fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'currentColor' : 'currentColor'}><path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.7 4.7 0 0 1 12 6.2a4.7 4.7 0 0 1 8.8 2.5Z" /></svg>;
  if (name === 'comment') return <svg {...common}><path d="M20.2 11.2a8.2 8.2 0 0 1-8.2 8.2 8.8 8.8 0 0 1-4-.9L3 20l1.5-4.1a8.2 8.2 0 1 1 15.7-4.7Z" /></svg>;
  if (name === 'share') return <svg {...common}><path d="m21 3-7.3 18-3.9-7.8L2 9.3 21 3Z" /><path d="M9.8 13.2 21 3" /></svg>;
  if (name === 'more') return <svg {...common} fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>;
  if (name === 'volume') return <svg {...common}><path d="M4 10v4h3l5 4V6l-5 4H4Z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" /></svg>;
  if (name === 'mute') return <svg {...common}><path d="M4 10v4h3l5 4V6l-5 4H4Z" /><path d="m17 9 5 6m0-6-5 6" /></svg>;
  if (name === 'play') return <svg {...common} fill="currentColor" stroke="none"><path d="M7 4.8c0-.8.9-1.3 1.6-.9l11 7.1a1.2 1.2 0 0 1 0 2L8.6 20c-.7.5-1.6-.1-1.6-.9V4.8Z" /></svg>;
  if (name === 'close') return <svg {...common}><path d="m6 6 12 12M18 6 6 18" /></svg>;
  if (name === 'music') return <svg {...common}><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></svg>;
  return <svg {...common}><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>;
};

interface ReelSlideProps {
  reel: ReelRecord;
  authUser: AuthUser;
  currentUserId: string;
  active: boolean;
  prefetch: boolean;
  onComments: (reel: ReelRecord) => void;
  onDelete: (id: string) => void;
  onShare: (reel: ReelRecord) => void;
  onProfile: (username: string) => void;
}

const ReelSlide: React.FC<ReelSlideProps> = ({
  reel,
  authUser,
  currentUserId,
  active,
  prefetch,
  onComments,
  onDelete,
  onShare,
  onProfile,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoError, setVideoError] = useState('');
  const [videoReady, setVideoReady] = useState(false);
  const [muted, setMuted] = useState(true);
  const [liked, setLiked] = useState(false);
  const [paused, setPaused] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);

  useEffect(() => {
    if ((!active && !prefetch) || videoUrl) return;
    let alive = true;
    getReelPlaybackUrl(reel.id, authUser)
      .then((url) => {
        if (alive) setVideoUrl(url);
      })
      .catch((error) => {
        if (alive) setVideoError(error instanceof Error ? error.message : 'Video could not be loaded.');
      });
    return () => { alive = false; };
  }, [active, prefetch, authUser, reel.id, videoUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;
    if (active && videoUrl) {
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) setVideoReady(false);
      video.play().then(() => setPaused(false)).catch(() => setPaused(true));
    } else {
      video.pause();
    }
  }, [active, muted, videoUrl]);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(() => setPaused(false)).catch(() => setPaused(true));
    } else {
      video.pause();
      setPaused(true);
    }
  };

  const like = () => {
    setLiked(true);
    setHeartBurst(true);
    window.setTimeout(() => setHeartBurst(false), 760);
  };

  const openProfile = () => {
    if (reel.ownerUsername) onProfile(reel.ownerUsername);
  };

  const captionLong = reel.caption.length > 112;
  const captionText = captionExpanded || !captionLong
    ? reel.caption
    : reel.caption.slice(0, 112) + '…';

  return (
    <section className="fr-slide" aria-label={'Reel by ' + (reel.ownerName || reel.ownerUsername || 'FEED user')}>
      <div className="fr-frame">
        {videoUrl ? (
          <>
            <video
              ref={videoRef}
              className="fr-video"
              src={videoUrl}
              playsInline
              loop
              muted={muted}
              preload={active || prefetch ? 'auto' : 'none'}
              onClick={togglePlayback}
              onDoubleClick={like}
              onLoadedData={() => setVideoReady(true)}
              onCanPlay={() => setVideoReady(true)}
              onPlaying={() => setVideoReady(true)}
              onWaiting={() => { if (active) setVideoReady(false); }}
              onPlay={() => setPaused(false)}
              onPause={() => setPaused(true)}
              onError={() => {
                setVideoReady(false);
                setVideoError('This video could not be played. Refresh the Reels feed.');
              }}
              aria-label="Reel video. Tap to pause or play; double-tap to like."
            />
            {active && !videoReady && !videoError && (
              <div className="fr-video-loading fr-video-buffering">
                <span className="fr-spinner" />
                <span>Preparing playback…</span>
              </div>
            )}
          </>
        ) : (
          <div className="fr-video-loading">
            {videoError ? <span>{videoError}</span> : <><span className="fr-spinner" /><span>Preparing Reel…</span></>}
          </div>
        )}

        {paused && videoUrl && (
          <button type="button" className="fr-play-overlay" onClick={togglePlayback} aria-label="Play Reel">
            <ReelGlyph name="play" size={34} />
          </button>
        )}

        {heartBurst && (
          <div className="fr-heart-burst" aria-hidden="true">
            <ReelGlyph name="heart" size={82} filled />
          </div>
        )}

        <div className="fr-media-shade" />

        <aside className="fr-action-rail" aria-label="Reel actions">
          <button
            type="button"
            className={'fr-action ' + (liked ? 'is-liked' : '')}
            onClick={() => setLiked((value) => !value)}
            aria-label={liked ? 'Unlike Reel' : 'Like Reel'}
            title="Like"
          >
            <ReelGlyph name="heart" size={29} filled={liked} />
            <span>{liked ? 'Liked' : 'Like'}</span>
          </button>
          <button type="button" className="fr-action" onClick={() => onComments(reel)} aria-label="Comments" title="Comments">
            <ReelGlyph name="comment" size={28} />
            <span>Comment</span>
          </button>
          <button type="button" className="fr-action" onClick={() => onShare(reel)} aria-label="Share Reel" title="Share">
            <ReelGlyph name="share" size={27} />
            <span>Share</span>
          </button>
          {reel.ownerId === currentUserId && (
            <button type="button" className="fr-action" onClick={() => onDelete(reel.id)} aria-label="Delete Reel" title="Delete">
              <ReelGlyph name="trash" size={25} />
              <span>Delete</span>
            </button>
          )}
          <button
            type="button"
            className="fr-volume-button"
            onClick={() => setMuted((value) => !value)}
            aria-label={muted ? 'Turn sound on' : 'Mute video'}
            title={muted ? 'Turn sound on' : 'Mute'}
          >
            <ReelGlyph name={muted ? 'mute' : 'volume'} size={20} />
          </button>
        </aside>

        <div className="fr-reel-details">
          <div className="fr-owner-row">
            <button type="button" className="fr-owner" onClick={openProfile} aria-label={'Open ' + reel.ownerUsername + ' profile'}>
              {reel.ownerAvatar ? (
                <img src={reel.ownerAvatar} alt="" className="fr-avatar" />
              ) : (
                <span className="fr-avatar fr-avatar-fallback">{(reel.ownerName || 'F').slice(0, 1).toUpperCase()}</span>
              )}
              <span className="fr-owner-name">{reel.ownerUsername || reel.ownerName || 'feeduser'}</span>
            </button>
            <button type="button" className="fr-follow-cta" onClick={openProfile}>View profile</button>
          </div>
          {reel.caption && (
            <div className="fr-caption">
              <span>{captionText}</span>
              {captionLong && (
                <button type="button" className="fr-caption-more" onClick={() => setCaptionExpanded((value) => !value)}>
                  {captionExpanded ? 'less' : 'more'}
                </button>
              )}
            </div>
          )}
          <div className="fr-audio-line">
            <ReelGlyph name="music" size={14} />
            <span>Original audio · {reel.ownerUsername || 'FEED'}</span>
          </div>
        </div>

        <button type="button" className="fr-sound-chip" onClick={() => setMuted((value) => !value)} aria-label={muted ? 'Unmute' : 'Mute'}>
          <ReelGlyph name={muted ? 'mute' : 'volume'} size={16} />
        </button>
      </div>
    </section>
  );
};

export const ReelsBetaPage: React.FC = () => {
  const { currentUser, authUser, authReady, showToast } = useInstagram();
  const { navigate } = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollFrameRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [reels, setReels] = useState<ReelRecord[]>([]);
  const [followedIds, setFollowedIds] = useState<string[]>([]);
  const [feedMode, setFeedMode] = useState<FeedMode>('foryou');
  const [activeReelId, setActiveReelId] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [commentsReel, setCommentsReel] = useState<ReelRecord | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [videoWidth, setVideoWidth] = useState(0);
  const [videoHeight, setVideoHeight] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [storageReady, setStorageReady] = useState<boolean | null>(null);

  const loadReels = useCallback(async () => {
    if (!authUser) {
      setReels([]);
      setLoading(false);
      return;
    }
    setRefreshing(true);
    try {
      const result = await getDocs(
        query(collection(firestoreDb, 'reels'), where('visibility', '==', 'public'), limit(100))
      );
      const records = result.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<ReelRecord, 'id'>),
      }));
      const rankedRecords = randomizedReelOrder(records);
      setReels(rankedRecords);
      setActiveReelId(rankedRecords[0]?.id || '');
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load Reels.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authUser]);

  useEffect(() => {
    if (!authReady) return;
    if (!authUser) {
      setLoading(false);
      return;
    }
    void loadReels();
  }, [authReady, authUser, loadReels]);

  useEffect(() => {
    if (!authUser || !currentUser.id) return;
    let active = true;
    getDocs(query(
      collection(firestoreDb, 'follows'),
      where('followerId', '==', currentUser.id),
      limit(200)
    )).then((result) => {
      if (active) setFollowedIds(result.docs.map((item) => String(item.data().targetId || '')));
    }).catch(() => {
      if (active) setFollowedIds([]);
    });
    return () => { active = false; };
  }, [authUser, currentUser.id]);

  useEffect(() => {
    let active = true;
    fetch(REELS_API_BASE + '/api/reels/status')
      .then((response) => response.json())
      .then((result) => {
        if (active) setStorageReady(Boolean(result.ready && result.channelReady));
      })
      .catch(() => {
        if (active) setStorageReady(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      setDurationSeconds(0);
      setVideoWidth(0);
      setVideoHeight(0);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    if (!composerOpen && !commentsReel) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [composerOpen, commentsReel]);

  const visibleReels = feedMode === 'following'
    ? reels.filter((reel) => followedIds.includes(reel.ownerId) || reel.ownerId === currentUser.id)
    : reels;
  const activeReelIndex = Math.max(0, visibleReels.findIndex((reel) => reel.id === activeReelId));
  const prefetchAhead = getReelPrefetchAhead();

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    setActiveReelId(visibleReels[0]?.id || '');
  }, [feedMode, visibleReels.length]);

  const onScroll = () => {
    const root = scrollRef.current;
    if (!root || scrollFrameRef.current !== null) return;

    // One lightweight active-slide calculation per animation frame.
    scrollFrameRef.current = window.requestAnimationFrame(() => {
      scrollFrameRef.current = null;
      const currentRoot = scrollRef.current;
      if (!currentRoot || currentRoot.clientHeight <= 0 || visibleReels.length === 0) return;
      const index = Math.min(
        visibleReels.length - 1,
        Math.max(0, Math.round(currentRoot.scrollTop / currentRoot.clientHeight))
      );
      const nextId = visibleReels[index]?.id || '';
      if (nextId) setActiveReelId((currentId) => currentId === nextId ? currentId : nextId);
    });
  };

  useEffect(() => () => {
    if (scrollFrameRef.current !== null) window.cancelAnimationFrame(scrollFrameRef.current);
  }, []);

  const chooseVideo = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.mp4') && file.type !== 'video/mp4') {
      setError('Choose an MP4 video. Other formats are not accepted yet.');
      return;
    }
    if (file.size > MAX_REEL_BYTES) {
      setError('This video is ' + (file.size / (1024 * 1024)).toFixed(1) + ' MB. The current in-app playback limit is 20 MB.');
      return;
    }
    setError('');
    setSelectedFile(file);
  };

  const uploadReel = async () => {
    if (!authUser || !selectedFile || uploading) return;
    if (selectedFile.size > MAX_REEL_BYTES) {
      setError('Reels are limited to 20 MB.');
      return;
    }
    setUploading(true);
    setUploadProgress(0);
    setError('');
    try {
      const idToken = await authUser.getIdToken();
      const avatar = currentUser.avatar && /^https?:\/\//i.test(currentUser.avatar) && currentUser.avatar.length <= 1200
        ? currentUser.avatar
        : '';
      const response = await new Promise<{ ok: boolean; status: number; body: any }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', REELS_API_BASE + '/api/reels/upload');
        xhr.setRequestHeader('Authorization', 'Bearer ' + idToken);
        xhr.setRequestHeader('Content-Type', 'video/mp4');
        xhr.setRequestHeader('X-Reel-Caption', encodeURIComponent(caption.slice(0, 1000)));
        xhr.setRequestHeader('X-Owner-Username', encodeURIComponent(currentUser.username || 'user'));
        xhr.setRequestHeader('X-Owner-Name', encodeURIComponent(currentUser.fullName || currentUser.username || 'FEED user'));
        xhr.setRequestHeader('X-Owner-Avatar', encodeURIComponent(avatar));
        xhr.setRequestHeader('X-Reel-Duration', String(durationSeconds));
        xhr.setRequestHeader('X-Reel-Width', String(videoWidth));
        xhr.setRequestHeader('X-Reel-Height', String(videoHeight));
        xhr.timeout = 180000;
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) setUploadProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
        };
        xhr.onload = () => {
          let body: any = {};
          try { body = JSON.parse(xhr.responseText || '{}'); } catch { body = {}; }
          resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, body });
        };
        xhr.onerror = () => reject(new Error('Network error while uploading. Check your connection and retry.'));
        xhr.ontimeout = () => reject(new Error('Upload timed out. Retry with a smaller MP4.'));
        xhr.onabort = () => reject(new Error('Upload cancelled.'));
        xhr.send(selectedFile);
      });
      if (!response.ok) throw new Error(response.body.error || ('Upload failed (' + response.status + ').'));
      setUploadProgress(100);
      setSelectedFile(null);
      setCaption('');
      setComposerOpen(false);
      await loadReels();
      showToast('Your Reel is live.');
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Reel upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const deleteReel = async (reelId: string) => {
    if (!authUser || !window.confirm('Delete this Reel and its Telegram storage message?')) return;
    setError('');
    try {
      const token = await authUser.getIdToken();
      const response = await fetch(REELS_API_BASE + '/api/reels/' + encodeURIComponent(reelId), {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + token },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not delete Reel.');
      setReels((items) => items.filter((item) => item.id !== reelId));
      showToast('Reel deleted.');
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete Reel.');
    }
  };

  const shareReel = async (reel: ReelRecord) => {
    const shareUrl = window.location.origin + '/reels';
    const shareData = {
      title: 'FEED Reel',
      text: (reel.caption ? reel.caption + ' · ' : '') + '@' + (reel.ownerUsername || 'FEED'),
      url: shareUrl,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Reels link copied.');
      } else {
        showToast('Sharing is not supported on this browser.');
      }
    } catch (shareError) {
      if (shareError instanceof Error && shareError.name !== 'AbortError') {
        showToast('Could not share this Reel.');
      }
    }
  };

  if (!authReady) {
    return <div className="fr-auth-state"><span className="fr-spinner" />Preparing your Reels…</div>;
  }

  if (!authUser) {
    return (
      <div className="fr-auth-state">
        <ReelsIcon size={42} />
        <h1>Reels</h1>
        <p>Sign in to FEED to watch and publish short videos.</p>
        <button type="button" className="fr-primary-button" onClick={() => navigate('/login')}>Sign in</button>
      </div>
    );
  }

  return (
    <div className="fr-page">
      <div className="fr-topbar">
        <button type="button" className="fr-back-button" onClick={() => navigate('/')} aria-label="Back to FEED">
          <ReelGlyph name="back" size={23} />
        </button>
        <div className="fr-feed-tabs" role="tablist" aria-label="Reels feed">
          <button type="button" role="tab" aria-selected={feedMode === 'foryou'} className={feedMode === 'foryou' ? 'is-active' : ''} onClick={() => setFeedMode('foryou')}>For you</button>
          <button type="button" role="tab" aria-selected={feedMode === 'following'} className={feedMode === 'following' ? 'is-active' : ''} onClick={() => setFeedMode('following')}>Following</button>
        </div>
        <button type="button" className="fr-create-button" onClick={() => { setError(''); setComposerOpen(true); }} aria-label="Create a Reel" title="Create a Reel">
          <ReelGlyph name="plus" size={25} />
        </button>
      </div>

      {error && !composerOpen && (
        <div className="fr-error-toast" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss error"><ReelGlyph name="close" size={17} /></button>
        </div>
      )}

      <div ref={scrollRef} className="fr-feed-scroll" onScroll={onScroll}>
        {loading ? (
          <div className="fr-feed-state"><span className="fr-spinner" /><span>Loading Reels…</span></div>
        ) : visibleReels.length === 0 ? (
          <div className="fr-feed-state fr-empty-state">
            <div className="fr-empty-icon"><ReelsIcon size={38} /></div>
            <h2>{feedMode === 'following' ? 'No Reels from followed accounts' : 'Your Reels feed starts here'}</h2>
            <p>{feedMode === 'following' ? 'Follow people on FEED and their public Reels will appear here.' : 'Be the first to share a short video with the FEED community.'}</p>
            <button type="button" className="fr-primary-button" onClick={() => setComposerOpen(true)}>
              <ReelGlyph name="plus" size={18} /> Create a Reel
            </button>
            <button type="button" className="fr-text-button" onClick={() => void loadReels()} disabled={refreshing}>
              {refreshing ? 'Refreshing…' : 'Refresh feed'}
            </button>
          </div>
        ) : (
          visibleReels.map((reel, index) => (
            <div className="fr-slide-wrap" key={reel.id} data-reel-id={reel.id}>
              <ReelSlide
                reel={reel}
                authUser={authUser}
                currentUserId={currentUser.id}
                active={activeReelId ? activeReelId === reel.id : index === 0}
                prefetch={index > activeReelIndex && index <= activeReelIndex + prefetchAhead}
                onComments={setCommentsReel}
                onDelete={deleteReel}
                onShare={shareReel}
                onProfile={(username) => navigate('/@' + username)}
              />
            </div>
          ))
        )}
      </div>

      {commentsReel && (
        <div className="fr-modal-backdrop" role="presentation" onClick={() => setCommentsReel(null)}>
          <section className="fr-sheet fr-comments-sheet" role="dialog" aria-modal="true" aria-label="Comments" onClick={(event) => event.stopPropagation()}>
            <div className="fr-sheet-handle" />
            <div className="fr-sheet-head">
              <strong>Comments</strong>
              <button type="button" onClick={() => setCommentsReel(null)} aria-label="Close comments"><ReelGlyph name="close" size={21} /></button>
            </div>
            <div className="fr-comments-empty">
              <ReelGlyph name="comment" size={34} />
              <strong>Comments are coming soon</strong>
              <span>Reel comments are not available yet.</span>
            </div>
          </section>
        </div>
      )}

      {composerOpen && (
        <div className="fr-modal-backdrop" role="presentation" onClick={() => { if (!uploading) setComposerOpen(false); }}>
          <section className="fr-sheet fr-composer-sheet" role="dialog" aria-modal="true" aria-label="Create a Reel" onClick={(event) => event.stopPropagation()}>
            <div className="fr-sheet-handle" />
            <div className="fr-sheet-head">
              <div>
                <strong>Create Reel</strong>
                <span>MP4 · up to 20 MB · public</span>
              </div>
              <button type="button" onClick={() => { if (!uploading) { setComposerOpen(false); setSelectedFile(null); } }} aria-label="Close uploader" disabled={uploading}>
                <ReelGlyph name="close" size={21} />
              </button>
            </div>

            <input ref={fileInputRef} type="file" accept="video/mp4,.mp4" onChange={chooseVideo} hidden />

            {!selectedFile ? (
              <button type="button" className="fr-picker-zone" onClick={() => fileInputRef.current?.click()}>
                <div className="fr-picker-icon"><ReelsIcon size={34} /></div>
                <strong>Select a video</strong>
                <span>Choose an MP4 from your device</span>
              </button>
            ) : (
              <div className="fr-upload-preview">
                <video
                  src={previewUrl}
                  controls
                  playsInline
                  onLoadedMetadata={(event) => {
                    setDurationSeconds(Math.max(0, Math.round(event.currentTarget.duration || 0)));
                    setVideoWidth(event.currentTarget.videoWidth || 0);
                    setVideoHeight(event.currentTarget.videoHeight || 0);
                  }}
                />
                <div className="fr-upload-fields">
                  <div className="fr-file-details">
                    <strong>{selectedFile.name}</strong>
                    <span>
                      {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                      {durationSeconds ? ' · ' + durationSeconds + ' sec' : ''}
                      {videoWidth && videoHeight ? ' · ' + videoWidth + '×' + videoHeight : ''}
                    </span>
                  </div>
                  <textarea value={caption} onChange={(event) => setCaption(event.target.value.slice(0, 1000))} maxLength={1000} rows={3} placeholder="Write a caption…" />
                  <div className="fr-upload-actions">
                    <button type="button" className="fr-secondary-button" onClick={() => setSelectedFile(null)} disabled={uploading}>Change video</button>
                    <button type="button" className="fr-primary-button" onClick={() => void uploadReel()} disabled={uploading}>
                      {uploading ? 'Uploading ' + uploadProgress + '%' : 'Share Reel'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {uploading && <div className="fr-progress"><span style={{ width: uploadProgress + '%' }} /></div>}
            {error && <div className="fr-modal-error" role="alert">{error}</div>}
            <div className="fr-storage-note">
              <span className={'fr-storage-dot ' + (storageReady ? 'is-ready' : '')} />
              {storageReady === null ? 'Checking video storage…' : storageReady ? 'Video storage connected' : 'Storage connection unavailable'}
              <span>Videos are stored separately from posts and stories.</span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getDocsFromCache,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { firestoreDb } from '../firebase';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { ReelsIcon } from './Icons';
import { FeedReelPlayer } from './FeedReelPlayer';
import { createReelThumbnail } from '../services/reelThumbnail';
import { extractSongFromCaption, getSongSlug } from '../services/musicService';
import { ReelsCreatorFlow } from './ReelsCreatorFlow';
import {
  getCachedReelPlaybackInfo,
  getReelPlaybackInfo,
  refreshReelPlaybackInfo,
  getReelPrefetchAhead,
  prefetchReelBytes,
  getPrewarmedReelFeed,
  randomizedReelOrder,
  setPrewarmedReelFeed,
  REELS_API_BASE,
  type ReelAuthUser,
} from '../services/reelsPlayback';


const MAX_REEL_BYTES = 100 * 1024 * 1024;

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

type AuthUser = ReelAuthUser;
type FeedMode = 'foryou' | 'following';

interface ReelInteractionState {
  liked: boolean;
  reposted: boolean;
  saved: boolean;
}

interface ReelCommentRecord {
  id: string;
  reelId: string;
  ownerId: string;
  ownerUsername: string;
  ownerName: string;
  ownerAvatar: string;
  text: string;
  createdAtMs: number;
}

const ReelGlyph: React.FC<{
  name: 'back' | 'plus' | 'heart' | 'comment' | 'share' | 'repost' | 'save' | 'more' | 'volume' | 'mute' | 'close' | 'music' | 'trash';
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
  if (name === 'repost') return <svg {...common}><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></svg>;
  if (name === 'save') return <svg {...common} fill={filled ? 'currentColor' : 'none'}><path d="M6 3.8A1.8 1.8 0 0 1 7.8 2h8.4A1.8 1.8 0 0 1 18 3.8V22l-6-4-6 4V3.8Z" /></svg>;
  if (name === 'more') return <svg {...common} fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>;
  if (name === 'volume') return <svg {...common}><path d="M4 10v4h3l5 4V6l-5 4H4Z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" /></svg>;
  if (name === 'mute') return <svg {...common}><path d="M4 10v4h3l5 4V6l-5 4H4Z" /><path d="m17 9 5 6m0-6-5 6" /></svg>;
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
  muted: boolean;
  onMutedChange: (muted: boolean) => void;
  onAutoplayBlocked: () => void;
  onComments: (reel: ReelRecord) => void;
  onShare: (reel: ReelRecord) => void;
  onProfile: (username: string) => void;
  onAudioPage: (slug: string) => void;
  onDelete: (reel: ReelRecord) => void;
  showToast: (message: string) => void;
}

const ReelSlide: React.FC<ReelSlideProps> = ({
  reel,
  authUser,
  currentUserId,
  active,
  prefetch,
  muted,
  onMutedChange,
  onAutoplayBlocked,
  onComments,
  onShare,
  onProfile,
  onAudioPage,
  onDelete,
  showToast,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const reelSongAudioRef = useRef<HTMLAudioElement | null>(null);
  const [videoUrl, setVideoUrl] = useState(() => getCachedReelPlaybackInfo(reel.id)?.url || '');
  const [posterUrl, setPosterUrl] = useState(() => getCachedReelPlaybackInfo(reel.id)?.posterUrl || '');
  const [frameReady, setFrameReady] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [playbackTime, setPlaybackTime] = useState(0);
  const [playbackDuration, setPlaybackDuration] = useState(0);
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const playbackRetryRef = useRef(false);
  const [liked, setLiked] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [saved, setSaved] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const tapTimerRef = useRef<number | null>(null);
  const heartTimerRef = useRef<number | null>(null);
  const immersiveHoldTimerRef = useRef<number | null>(null);
  const immersiveClickResetTimerRef = useRef<number | null>(null);
  const immersiveHoldOriginRef = useRef<{ x: number; y: number } | null>(null);
  const immersivePointerIdRef = useRef<number | null>(null);
  const immersiveHeldRef = useRef(false);
  const suppressVideoTapRef = useRef(false);
  const [immersiveHeld, setImmersiveHeld] = useState(false);
  const interactionsRef = useRef<ReelInteractionState>({ liked: false, reposted: false, saved: false });

  const reelAudio = useMemo(() => extractSongFromCaption(reel.caption), [reel.caption]);

  useEffect(() => {
    if (immersiveHeld) document.body.classList.add('fr-reel-immersive');
    else document.body.classList.remove('fr-reel-immersive');
    return () => document.body.classList.remove('fr-reel-immersive');
  }, [immersiveHeld]);

  useEffect(() => {
    const clearHoldTimer = () => {
      if (immersiveHoldTimerRef.current !== null) {
        window.clearTimeout(immersiveHoldTimerRef.current);
        immersiveHoldTimerRef.current = null;
      }
    };

    const finishHold = (cancelled: boolean, pointerId?: number) => {
      if (pointerId !== undefined && immersivePointerIdRef.current !== pointerId) return;
      clearHoldTimer();
      immersiveHoldOriginRef.current = null;
      immersivePointerIdRef.current = null;

      if (!immersiveHeldRef.current) return;
      immersiveHeldRef.current = false;
      setImmersiveHeld(false);

      if (!cancelled) {
        suppressVideoTapRef.current = true;
        if (immersiveClickResetTimerRef.current !== null) {
          window.clearTimeout(immersiveClickResetTimerRef.current);
        }
        immersiveClickResetTimerRef.current = window.setTimeout(() => {
          suppressVideoTapRef.current = false;
          immersiveClickResetTimerRef.current = null;
        }, 700);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (immersivePointerIdRef.current !== event.pointerId || !immersiveHoldOriginRef.current || immersiveHeldRef.current) return;
      const dx = event.clientX - immersiveHoldOriginRef.current.x;
      const dy = event.clientY - immersiveHoldOriginRef.current.y;
      if (Math.hypot(dx, dy) > 12) finishHold(true, event.pointerId);
    };
    const onPointerUp = (event: PointerEvent) => finishHold(false, event.pointerId);
    const onPointerCancel = (event: PointerEvent) => finishHold(true, event.pointerId);

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      clearHoldTimer();
      if (immersiveClickResetTimerRef.current !== null) {
        window.clearTimeout(immersiveClickResetTimerRef.current);
      }
      document.body.classList.remove('fr-reel-immersive');
    };
  }, []);

  const startImmersiveHold = (event: React.PointerEvent<HTMLVideoElement>) => {
    if (!active || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (immersiveHoldTimerRef.current !== null) window.clearTimeout(immersiveHoldTimerRef.current);
    immersiveHoldOriginRef.current = { x: event.clientX, y: event.clientY };
    immersivePointerIdRef.current = event.pointerId;
    immersiveHoldTimerRef.current = window.setTimeout(() => {
      immersiveHoldTimerRef.current = null;
      immersiveHeldRef.current = true;
      if (tapTimerRef.current !== null) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      setImmersiveHeld(true);
    }, 230);
  };

  useEffect(() => setAvatarFailed(false), [reel.ownerAvatar]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !moreMenuRef.current?.contains(event.target)) {
        setMoreMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [moreMenuOpen]);

  // Reels owns its own audio element and mute state, independent of Home feed music.
  useEffect(() => {
    if (!reelAudio.song || !active || muted) {
      reelSongAudioRef.current?.pause();
      return;
    }
    let audio = reelSongAudioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.loop = true;
      audio.preload = 'none';
      reelSongAudioRef.current = audio;
    }
    if (audio.src !== reelAudio.song.previewUrl) audio.src = reelAudio.song.previewUrl;
    audio.muted = false;
    audio.volume = 1;
    void audio.play().catch(() => {
      // Some WebViews require a user gesture before audible playback.
    });
    return () => audio.pause();
  }, [active, muted, reelAudio.song]);

  useEffect(() => {
    let alive = true;
    getDoc(doc(firestoreDb, 'reelInteractions', reel.id + '_' + currentUserId))
      .then((snapshot) => {
        if (!alive || !snapshot.exists()) return;
        const data = snapshot.data();
        const state = {
          liked: data.liked === true,
          reposted: data.reposted === true,
          saved: data.saved === true,
        };
        interactionsRef.current = state;
        setLiked(state.liked);
        setReposted(state.reposted);
        setSaved(state.saved);
      })
      .catch(() => {
        // Interaction rules may not yet be published; playback remains available.
      });
    return () => { alive = false; };
  }, [reel.id, currentUserId]);

  const updateInteraction = async (patch: Partial<ReelInteractionState>) => {
    const previous = interactionsRef.current;
    const next = { ...previous, ...patch };
    interactionsRef.current = next;
    setLiked(next.liked);
    setReposted(next.reposted);
    setSaved(next.saved);
    try {
      await setDoc(
        doc(firestoreDb, 'reelInteractions', reel.id + '_' + currentUserId),
        {
          reelId: reel.id,
          ownerId: currentUserId,
          ...next,
          updatedAtMs: Date.now(),
        },
        { merge: true }
      );
    } catch (interactionError) {
      interactionsRef.current = previous;
      setLiked(previous.liked);
      setReposted(previous.reposted);
      setSaved(previous.saved);
      showToast('Could not save this Reel action. Firestore rules may need publishing.');
      console.error('Reel interaction error:', interactionError);
    }
  };

  useEffect(() => {
    if ((!active && !prefetch) || videoUrl) return;
    let alive = true;
    getReelPlaybackInfo(reel.id, authUser)
      .then((info) => {
        if (alive) {
          setFrameReady(false);
          setPosterFailed(false);
          setPosterUrl(info.posterUrl);
          setVideoUrl(info.url);
          if (prefetch) void prefetchReelBytes(info.url);
        }
      })
      .catch(() => {
        // Keep the visual cover in place; never replace the Reel with a blocking loader.
      });
    return () => { alive = false; };
  }, [active, prefetch, authUser, reel.id, videoUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = Boolean(reelAudio.song) || muted;
    if (active && videoUrl) {
      void video.play().catch(() => {
        if (!muted) {
          // Start silently if the WebView blocks audible autoplay.
          video.muted = true;
          onAutoplayBlocked();
        }
      });
    } else {
      video.pause();
    }
  }, [active, muted, videoUrl, onAutoplayBlocked, reelAudio.song]);

  useEffect(() => () => {
    if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    if (heartTimerRef.current !== null) window.clearTimeout(heartTimerRef.current);
    if (immersiveHoldTimerRef.current !== null) window.clearTimeout(immersiveHoldTimerRef.current);
    if (immersiveClickResetTimerRef.current !== null) window.clearTimeout(immersiveClickResetTimerRef.current);
    if (reelSongAudioRef.current) {
      reelSongAudioRef.current.pause();
      reelSongAudioRef.current.removeAttribute('src');
      reelSongAudioRef.current.load();
      reelSongAudioRef.current = null;
    }
  }, []);

  const syncPlaybackMetrics = () => {
    const video = videoRef.current;
    if (!video) return;
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    setPlaybackTime(Number.isFinite(video.currentTime) ? video.currentTime : 0);
    setPlaybackDuration(duration);
    if (duration > 0 && video.buffered.length) {
      const bufferedEnd = video.buffered.end(video.buffered.length - 1);
      setBufferedPercent(Math.max(0, Math.min(100, (bufferedEnd / duration) * 100)));
    }
  };

  const seekReel = (event: React.ChangeEvent<HTMLInputElement>) => {
    event.stopPropagation();
    const video = videoRef.current;
    const nextTime = Number(event.currentTarget.value);
    if (!video || !Number.isFinite(nextTime)) return;
    video.currentTime = nextTime;
    setPlaybackTime(nextTime);
  };

  const handlePlaybackError = () => {
    setFrameReady(false);
    if (playbackRetryRef.current) return;
    playbackRetryRef.current = true;
    // Refresh the short-lived signed URL once if a Telegram playback URL has expired.
    void refreshReelPlaybackInfo(reel.id, authUser)
      .then((info) => {
        setPosterFailed(false);
        setPosterUrl(info.posterUrl);
        setVideoUrl(info.url);
      })
      .catch(() => {
        showToast('This Reel could not be loaded. Check your connection and retry.');
      });
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => {});
    } else {
      video.pause();
    }
  };

  const like = () => {
    void updateInteraction({ liked: true });
    setHeartBurst(true);
    if (heartTimerRef.current !== null) window.clearTimeout(heartTimerRef.current);
    heartTimerRef.current = window.setTimeout(() => setHeartBurst(false), 760);
  };

  // Delay a single-tap pause briefly so a second tap can become a like,
  // without ever toggling playback twice during a double tap.
  const handleVideoTap = () => {
    if (suppressVideoTapRef.current) {
      suppressVideoTapRef.current = false;
      if (immersiveClickResetTimerRef.current !== null) {
        window.clearTimeout(immersiveClickResetTimerRef.current);
        immersiveClickResetTimerRef.current = null;
      }
      return;
    }
    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
      like();
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapTimerRef.current = null;
      togglePlayback();
    }, 260);
  };

  const toggleSound = () => {
    const video = videoRef.current;
    const nextMuted = !muted;
    if (reelAudio.song) {
      if (video) video.muted = true;
      onMutedChange(nextMuted);
      return;
    }
    if (video) video.muted = nextMuted;
    if (!nextMuted && video) {
      video.play()
        .then(() => { onMutedChange(false); })
        .catch(() => { onAutoplayBlocked(); });
    } else {
      onMutedChange(nextMuted);
    }
  };

  const openProfile = () => {
    if (reel.ownerUsername) onProfile(reel.ownerUsername);
  };

  const visibleCaption = reelAudio.text;
  const captionLong = visibleCaption.length > 112;
  const captionText = captionExpanded || !captionLong
    ? visibleCaption
    : visibleCaption.slice(0, 112) + '…';

  return (
    <section className="fr-slide" aria-label={'Reel by ' + (reel.ownerName || reel.ownerUsername || 'FEED user')}>
      <div className="fr-frame">
        <FeedReelPlayer
          ref={videoRef}
          className={'fr-video' + (frameReady ? ' is-ready' : '')}
          src={videoUrl || undefined}
          poster={posterUrl || undefined}
          active={active}
          prefetch={prefetch}
          muted={muted}
          width={reel.width || 360}
          height={reel.height || 640}
          onClick={handleVideoTap}
          onPointerDown={startImmersiveHold}
          onLoadedData={() => { syncPlaybackMetrics(); setFrameReady(true); }}
          onLoadedMetadata={syncPlaybackMetrics}
          onDurationChange={syncPlaybackMetrics}
          onTimeUpdate={syncPlaybackMetrics}
          onProgress={syncPlaybackMetrics}
          onCanPlay={() => { syncPlaybackMetrics(); setFrameReady(true); }}
          onError={handlePlaybackError}
          aria-label="FEED player. Tap to pause or play; double-tap to like."
        />

        {!frameReady && (
          <div className="fr-poster-cover" aria-hidden="true">
            {posterUrl && !posterFailed && (
              <img
                className="fr-poster-image"
                src={posterUrl}
                alt=""
                draggable={false}
                onError={() => setPosterFailed(true)}
              />
            )}
          </div>
        )}

        {heartBurst && (
          <div className="fr-heart-burst" aria-hidden="true">
            <ReelGlyph name="heart" size={82} filled />
          </div>
        )}

        <div className="fr-media-shade" />
        <div className="fr-player-timeline" aria-label="Reel playback timeline" onClick={(event) => event.stopPropagation()}>
          <span className="fr-player-time">{Math.floor(playbackTime / 60)}:{String(Math.floor(playbackTime % 60)).padStart(2, '0')}</span>
          <input
            type="range"
            className="fr-player-seek"
            min={0}
            max={Math.max(playbackDuration, 0.1)}
            step={0.1}
            value={Math.min(playbackTime, playbackDuration || 0)}
            disabled={!playbackDuration}
            onChange={seekReel}
            onPointerDown={(event) => event.stopPropagation()}
            onTouchStart={(event) => event.stopPropagation()}
            aria-label="Seek video"
            style={{
              background: `linear-gradient(90deg, #fff 0%, #fff ${playbackDuration ? Math.min(100, (playbackTime / playbackDuration) * 100) : 0}%, rgba(255,255,255,.55) ${playbackDuration ? Math.min(100, Math.max(playbackTime / playbackDuration * 100, bufferedPercent)) : 0}%, rgba(255,255,255,.24) 100%)`,
            }}
          />
          <span className="fr-player-time">{Math.floor(playbackDuration / 60)}:{String(Math.floor(playbackDuration % 60)).padStart(2, '0')}</span>
        </div>

        <aside className="fr-action-rail" aria-label="Reel actions">
          <button
            type="button"
            className={'fr-action ' + (liked ? 'is-liked' : '')}
            onClick={() => void updateInteraction({ liked: !interactionsRef.current.liked })}
            aria-label={liked ? 'Unlike Reel' : 'Like Reel'}
            title="Like"
          >
            <ReelGlyph name="heart" size={29} filled={liked} />
            <span>{liked ? 'Liked' : 'Like'}</span>
          </button>
          <button type="button" className="fr-action" onClick={() => onComments(reel)} aria-label="Comments" title="Comments">
            <ReelGlyph name="comment" size={27} />
            <span>Comment</span>
          </button>
          <button
            type="button"
            className={'fr-action ' + (reposted ? 'is-reposted' : '')}
            onClick={() => {
              const next = !interactionsRef.current.reposted;
              void updateInteraction({ reposted: next });
              showToast(next ? 'Reposted to your profile.' : 'Repost removed.');
            }}
            aria-label={reposted ? 'Remove repost' : 'Repost'}
            title="Repost"
          >
            <ReelGlyph name="repost" size={27} />
            <span>{reposted ? 'Reposted' : 'Repost'}</span>
          </button>
          <button type="button" className="fr-action" onClick={() => onShare(reel)} aria-label="Share Reel" title="Share">
            <ReelGlyph name="share" size={27} />
            <span>Share</span>
          </button>
          <button
            type="button"
            className={'fr-action ' + (saved ? 'is-saved' : '')}
            onClick={() => {
              const next = !interactionsRef.current.saved;
              void updateInteraction({ saved: next });
              showToast(next ? 'Saved to your Reels.' : 'Removed from saved Reels.');
            }}
            aria-label={saved ? 'Remove saved Reel' : 'Save Reel'}
            title="Save"
          >
            <ReelGlyph name="save" size={26} filled={saved} />
            <span>{saved ? 'Saved' : 'Save'}</span>
          </button>
          <button
            type="button"
            className="fr-volume-button"
            onClick={toggleSound}
            aria-label={muted ? 'Turn sound on' : 'Mute video'}
            title={muted ? 'Turn sound on' : 'Mute'}
          >
            <ReelGlyph name={muted ? 'mute' : 'volume'} size={19} />
            <span>{muted ? 'Unmute' : 'Mute'}</span>
          </button>
          <div className="fr-more-wrap" ref={moreMenuRef}>
            <button
              type="button"
              className="fr-more-button"
              aria-label="More Reel options"
              aria-haspopup="menu"
              aria-expanded={moreMenuOpen}
              onClick={(event) => {
                event.stopPropagation();
                setMoreMenuOpen((open) => !open);
              }}
            >
              <ReelGlyph name="more" size={22} />
            </button>
            {moreMenuOpen && (
              <div className="fr-more-menu" role="menu" aria-label="Reel options" onClick={(event) => event.stopPropagation()}>
                {reelAudio.song ? (
                  <button
                    type="button"
                    className="fr-more-item"
                    role="menuitem"
                    onClick={() => {
                      onAudioPage(getSongSlug(reelAudio.song!));
                      setMoreMenuOpen(false);
                    }}
                  >
                    <ReelGlyph name="music" size={18} />
                    <span>Audio page</span>
                  </button>
                ) : (
                  <div className="fr-more-empty">Original audio</div>
                )}
                {reel.ownerId === currentUserId && (
                  <>
                    <div className="fr-more-divider" />
                    <button
                      type="button"
                      className="fr-more-item fr-more-item--danger"
                      role="menuitem"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        onDelete(reel);
                      }}
                    >
                      <ReelGlyph name="trash" size={18} />
                      <span>Delete Reel</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </aside>

        <div className="fr-reel-details">
          <div className="fr-owner-row">
            <button type="button" className="fr-owner" onClick={openProfile} aria-label={'Open ' + reel.ownerUsername + ' profile'}>
              {reel.ownerAvatar && !avatarFailed ? (
                <img src={reel.ownerAvatar} alt="" className="fr-avatar" onError={() => setAvatarFailed(true)} />
              ) : (
                <span className="fr-avatar fr-avatar-fallback">{(reel.ownerName || reel.ownerUsername || 'F').slice(0, 1).toUpperCase()}</span>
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
        </div>

      </div>
    </section>
  );
};

export const ReelsBetaPage: React.FC = () => {
  const { db, currentUser, authUser, authReady, showToast, sendMessage, startOrOpenThread } = useInstagram();
  const { navigate } = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollFrameRef = useRef<number | null>(null);

  const [reels, setReels] = useState<ReelRecord[]>([]);
  const [followedIds, setFollowedIds] = useState<string[]>([]);
  const [feedMode, setFeedMode] = useState<FeedMode>('foryou');
  const [activeReelId, setActiveReelId] = useState('');
  const [muted, setMuted] = useState(false);
  const [topbarVisible, setTopbarVisible] = useState(true);
  const lastScrollTopRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [commentsReel, setCommentsReel] = useState<ReelRecord | null>(null);
  const [reelComments, setReelComments] = useState<ReelCommentRecord[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [commentSending, setCommentSending] = useState(false);
  const [shareReelTarget, setShareReelTarget] = useState<ReelRecord | null>(null);
  const [deleteReelTarget, setDeleteReelTarget] = useState<ReelRecord | null>(null);
  const [deletingReelId, setDeletingReelId] = useState('');
  const [shareSearch, setShareSearch] = useState('');
  const [sharingToId, setSharingToId] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [storageReady, setStorageReady] = useState<boolean | null>(null);

  useEffect(() => {
    const creatorClass = 'fr-creator-open';
    document.body.classList.toggle(creatorClass, composerOpen);
    return () => document.body.classList.remove(creatorClass);
  }, [composerOpen]);

  const loadReels = useCallback(async () => {
    if (!authUser) {
      setReels([]);
      setLoading(false);
      return;
    }
    setRefreshing(true);
    try {
      const reelsQuery = query(
        collection(firestoreDb, 'reels'),
        where('visibility', '==', 'public'),
        limit(100)
      );
      const applyRecords = (records: ReelRecord[]) => {
        const warmOrder = getPrewarmedReelFeed<ReelRecord>(authUser.uid);
        const byId = new Map(records.map((record) => [record.id, record]));
        const warmed = warmOrder.map((record) => byId.get(record.id)).filter((record): record is ReelRecord => Boolean(record));
        const warmedIds = new Set(warmed.map((record) => record.id));
        const newlyFound = records.filter((record) => !warmedIds.has(record.id));
        const rankedRecords = warmed.length
          ? [...randomizedReelOrder(newlyFound), ...warmed]
          : randomizedReelOrder(records);
        setPrewarmedReelFeed(authUser.uid, rankedRecords);
        setReels(rankedRecords);
        setActiveReelId((currentId) => currentId && rankedRecords.some((record) => record.id === currentId)
          ? currentId
          : rankedRecords[0]?.id || '');
        setError('');
        setLoading(false);
      };

      try {
        const cached = await getDocsFromCache(reelsQuery);
        if (cached.docs.length) {
          applyRecords(cached.docs.map((item) => ({
            id: item.id,
            ...(item.data() as Omit<ReelRecord, 'id'>),
          })));
        }
      } catch {
        // First launch or an empty local cache: wait for the network snapshot.
      }

      const result = await getDocs(reelsQuery);
      applyRecords(result.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<ReelRecord, 'id'>),
      })));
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
    if (!composerOpen && !commentsReel && !shareReelTarget) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [composerOpen, commentsReel, shareReelTarget]);

  const visibleReels = useMemo(() => {
    const filtered = feedMode === 'following'
      ? reels.filter((reel) => followedIds.includes(reel.ownerId) || reel.ownerId === currentUser.id)
      : reels;
    return filtered.map((reel) => {
      const profile = db.users.find((user) => user.id === reel.ownerId);
      return {
        ...reel,
        ownerAvatar: reel.ownerAvatar || profile?.avatar || '',
      };
    });
  }, [feedMode, reels, followedIds, currentUser.id, db.users]);
  const activeReelIndex = Math.max(0, visibleReels.findIndex((reel) => reel.id === activeReelId));
  const prefetchAhead = getReelPrefetchAhead();

  useEffect(() => {
    const requestedId = new URLSearchParams(window.location.search).get('reel');
    if (!requestedId || visibleReels.length === 0 || !scrollRef.current) return;
    const requestedIndex = visibleReels.findIndex((item) => item.id === requestedId);
    if (requestedIndex < 0) return;
    setActiveReelId(requestedId);
    window.requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTo({ top: requestedIndex * scrollRef.current.clientHeight, behavior: 'auto' });
      }
    });
  }, [visibleReels]);
  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    lastScrollTopRef.current = 0;
    setTopbarVisible(true);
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
      const currentTop = currentRoot.scrollTop;
      const delta = currentTop - lastScrollTopRef.current;
      if (currentTop <= 24) {
        setTopbarVisible(true);
      } else if (delta > 8) {
        setTopbarVisible(false);
      } else if (delta < -6) {
        setTopbarVisible(true);
      }
      lastScrollTopRef.current = currentTop;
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

  useEffect(() => {
    if (!commentsReel || !authUser) {
      setReelComments([]);
      setCommentsError('');
      setCommentsLoading(false);
      return;
    }

    setCommentsLoading(true);
    setCommentsError('');
    const commentsQuery = query(
      collection(firestoreDb, 'reelComments'),
      where('reelId', '==', commentsReel.id),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      commentsQuery,
      (snapshot) => {
        const items = snapshot.docs.map((item) => ({
          id: item.id,
          ...(item.data() as Omit<ReelCommentRecord, 'id'>),
        })).sort((a, b) => a.createdAtMs - b.createdAtMs);
        setReelComments(items);
        setCommentsError('');
        setCommentsLoading(false);
      },
      (commentError) => {
        const code = 'code' in commentError ? String(commentError.code) : '';
        console.error('Load Reel comments error:', commentError);
        setReelComments([]);
        setCommentsError(code ? `Could not load comments (${code}).` : 'Could not load comments. Please retry.');
        setCommentsLoading(false);
      }
    );

    return unsubscribe;
  }, [commentsReel, authUser]);

  const submitReelComment = async () => {
    if (!commentsReel || !authUser || !commentDraft.trim() || commentSending) return;

    const text = commentDraft.trim().slice(0, 1000);
    const ownerUsername = String(currentUser.username || 'user').trim().slice(0, 30) || 'user';
    const ownerName = String(currentUser.fullName || 'FEED user').trim().slice(0, 80) || 'FEED user';
    // Profile avatars may be base64 data URLs. Keep them within the same 200 KB
    // limit used by the users collection rules; use the UI fallback if oversized.
    const ownerAvatar = typeof currentUser.avatar === 'string' && currentUser.avatar.length <= 200000
      ? currentUser.avatar
      : '';

    setCommentSending(true);
    try {
      await addDoc(collection(firestoreDb, 'reelComments'), {
        reelId: commentsReel.id,
        ownerId: authUser.uid,
        ownerUsername,
        ownerName,
        ownerAvatar,
        text,
        createdAtMs: Date.now(),
      });
      setCommentDraft('');
      setCommentsError('');
    } catch (commentError) {
      const code = commentError && typeof commentError === 'object' && 'code' in commentError
        ? String((commentError as { code?: unknown }).code || '')
        : '';
      console.error('Reel comment error:', commentError);
      showToast(code === 'permission-denied'
        ? 'Comment blocked by Firestore rules. Publish the updated firestore.rules.'
        : code
          ? `Could not post comment (${code}).`
          : 'Could not post comment. Please retry.');
    } finally {
      setCommentSending(false);
    }
  };

  const shareUrlFor = (reel: ReelRecord) =>
    new URL('/reels?reel=' + encodeURIComponent(reel.id), window.location.origin).toString();

  const shareExternally = async () => {
    if (!shareReelTarget) return;
    const shareUrl = shareUrlFor(shareReelTarget);
    const shareData = {
      title: 'FEED Reel',
      text: (shareReelTarget.caption ? shareReelTarget.caption + ' · ' : '') +
        '@' + (shareReelTarget.ownerUsername || 'FEED'),
      url: shareUrl,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Reel link copied.');
      } else {
        showToast('Sharing is unavailable on this browser.');
      }
    } catch (shareError) {
      if (shareError instanceof Error && shareError.name !== 'AbortError') {
        showToast('Could not open the share sheet.');
      }
    }
  };

  const shareToFriend = async (friendId: string) => {
    if (!shareReelTarget || !friendId || sharingToId) return;
    const friend = db.users.find((item) => item.id === friendId);
    if (!friend) return;
    setSharingToId(friendId);
    try {
      const threadId = startOrOpenThread(friendId);
      const url = shareUrlFor(shareReelTarget);
      const text = 'Check out this Reel on FEED: ' + url;
      const ok = await sendMessage(threadId, { recipientId: friendId, text });
      if (ok) {
        showToast('Reel sent to @' + friend.username);
        setShareReelTarget(null);
        setShareSearch('');
      }
    } finally {
      setSharingToId('');
    }
  };

  const shareFriends = db.users
    .filter((friend) =>
      friend.id !== currentUser.id &&
      (currentUser.followingIds.includes(friend.id) || friend.followingIds.includes(currentUser.id))
    )
    .filter((friend) => {
      const term = shareSearch.trim().toLowerCase();
      return !term || friend.username.toLowerCase().includes(term) ||
        friend.fullName.toLowerCase().includes(term);
    })
    .sort((a, b) => {
      const aFollow = currentUser.followingIds.includes(a.id) ? 1 : 0;
      const bFollow = currentUser.followingIds.includes(b.id) ? 1 : 0;
      return bFollow - aFollow || a.username.localeCompare(b.username);
    })
    .slice(0, 30);

  const uploadReel = async (filesToUpload: File[], captionText: string, selectedCover: Blob | null = null) => {
    if (!authUser || !filesToUpload.length || uploading) return;
    const invalidFile = filesToUpload.find((file) =>
      (file.type !== 'video/mp4' && !file.name.toLowerCase().endsWith('.mp4')) ||
      file.size > MAX_REEL_BYTES
    );
    if (invalidFile) {
      setError(invalidFile.size > MAX_REEL_BYTES
        ? invalidFile.name + ' is over the 100 MB upload limit.'
        : 'Choose MP4 video clips only.');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setError('');
    let completedCount = 0;
    let thumbnailCount = 0;

    const readVideoMetadata = (file: File): Promise<{ durationSeconds: number; width: number; height: number }> =>
      new Promise((resolve) => {
        const video = document.createElement('video');
        const objectUrl = URL.createObjectURL(file);
        let settled = false;
        let timeoutId = 0;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          const result = {
            durationSeconds: Number.isFinite(video.duration) ? Math.max(0, Math.round(video.duration)) : 0,
            width: video.videoWidth || 0,
            height: video.videoHeight || 0,
          };
          video.onloadedmetadata = null;
          video.onerror = null;
          video.removeAttribute('src');
          video.load();
          URL.revokeObjectURL(objectUrl);
          resolve(result);
        };
        video.preload = 'metadata';
        video.onloadedmetadata = finish;
        video.onerror = finish;
        video.src = objectUrl;
        timeoutId = window.setTimeout(finish, 7000);
      });

    try {
      const idToken = await authUser.getIdToken();
      for (let index = 0; index < filesToUpload.length; index += 1) {
        const file = filesToUpload[index];
        const metadata = await readVideoMetadata(file);
        let thumbnailBlob: Blob | null = index === 0 && selectedCover ? selectedCover : null;
        try {
          if (!thumbnailBlob) thumbnailBlob = await createReelThumbnail(file);
        } catch (thumbnailError) {
          // A Reel still publishes if this device cannot decode a preview frame.
          console.warn('Could not generate Reel thumbnail:', thumbnailError);
        }

        const response = await new Promise<{ ok: boolean; status: number; body: any }>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', REELS_API_BASE + '/api/reels/upload');
          xhr.setRequestHeader('Authorization', 'Bearer ' + idToken);
          xhr.setRequestHeader('Content-Type', 'video/mp4');
          xhr.setRequestHeader('X-Reel-Caption', encodeURIComponent(captionText.slice(0, 1000)));
          xhr.setRequestHeader('X-Owner-Username', encodeURIComponent(currentUser.username || 'user'));
          xhr.setRequestHeader('X-Owner-Name', encodeURIComponent(currentUser.fullName || currentUser.username || 'FEED user'));
          xhr.setRequestHeader('X-Reel-Duration', String(metadata.durationSeconds));
          xhr.setRequestHeader('X-Reel-Width', String(metadata.width));
          xhr.setRequestHeader('X-Reel-Height', String(metadata.height));
          xhr.timeout = 600000;
          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              const current = (index + event.loaded / event.total) / filesToUpload.length;
              setUploadProgress(Math.min(99, Math.round(current * 100)));
            }
          };
          xhr.onload = () => {
            let body: any = {};
            try { body = JSON.parse(xhr.responseText || '{}'); } catch { body = {}; }
            resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, body });
          };
          xhr.onerror = () => reject(new Error('Network error while uploading. Check your connection and retry.'));
          xhr.ontimeout = () => reject(new Error('Upload timed out. Retry with a smaller MP4.'));
          xhr.onabort = () => reject(new Error('Upload cancelled.'));
          xhr.send(file);
        });
        if (!response.ok) throw new Error(response.body.error || ('Upload failed (' + response.status + ').'));

        if (thumbnailBlob && response.body.reelId) {
          try {
            const thumbnailResponse = await fetch(
              REELS_API_BASE + '/api/reels/' + encodeURIComponent(response.body.reelId) + '/thumbnail',
              {
                method: 'POST',
                headers: {
                  Authorization: 'Bearer ' + idToken,
                  'Content-Type': 'image/jpeg',
                },
                body: thumbnailBlob,
              }
            );
            const thumbnailResult = await thumbnailResponse.json().catch(() => ({}));
            if (!thumbnailResponse.ok || thumbnailResult.ok !== true) {
              throw new Error(thumbnailResult.error || 'Thumbnail upload failed.');
            }
            thumbnailCount += 1;
          } catch (thumbnailError) {
            // The Reel is already published; Telegram's native thumbnail remains the fallback.
            console.warn('Reel published without generated cover:', thumbnailError);
          }
        }
        completedCount += 1;
        setUploadProgress(Math.min(99, Math.round((completedCount / filesToUpload.length) * 100)));
      }

      setUploadProgress(100);
      setComposerOpen(false);
      await loadReels();
      if (filesToUpload.length === 1) {
        showToast(thumbnailCount ? 'Your Reel is live with a thumbnail.' : 'Your Reel is live.');
      } else {
        showToast(completedCount + ' Reels published' + (thumbnailCount ? ' · ' + thumbnailCount + ' covers saved.' : '.'));
      }
    } catch (uploadError) {
      const message = uploadError instanceof Error ? uploadError.message : 'Reel upload failed.';
      setError(completedCount
        ? completedCount + ' Reel' + (completedCount === 1 ? '' : 's') + ' published. ' + message
        : message);
    } finally {
      setUploading(false);
    }
  };

  const shareReel = (reel: ReelRecord) => {
    setShareReelTarget(reel);
    setShareSearch('');
  };

  const confirmDeleteReel = async () => {
    const target = deleteReelTarget;
    if (!target || !authUser || deletingReelId) return;
    if (target.ownerId !== currentUser.id) {
      setDeleteReelTarget(null);
      showToast('Only the person who posted this Reel can delete it.');
      return;
    }

    setDeletingReelId(target.id);
    try {
      const idToken = await authUser.getIdToken();
      const response = await fetch(REELS_API_BASE + '/api/reels/' + encodeURIComponent(target.id), {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + idToken },
        cache: 'no-store',
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok !== true) {
        throw new Error(result.error || 'Could not delete this Reel. Please retry.');
      }

      const oldVisibleIndex = Math.max(0, visibleReels.findIndex((item) => item.id === target.id));
      const nextReels = reels.filter((item) => item.id !== target.id);
      const nextVisible = feedMode === 'following'
        ? nextReels.filter((item) => followedIds.includes(item.ownerId) || item.ownerId === currentUser.id)
        : nextReels;
      const nextIndex = nextVisible.length ? Math.min(oldVisibleIndex, nextVisible.length - 1) : 0;

      setReels(nextReels);
      setPrewarmedReelFeed(authUser.uid, nextReels);
      setActiveReelId(nextVisible[nextIndex]?.id || '');
      setCommentsReel((current) => current?.id === target.id ? null : current);
      setShareReelTarget((current) => current?.id === target.id ? null : current);
      setDeleteReelTarget(null);
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        const root = scrollRef.current;
        if (root) root.scrollTo({ top: nextIndex * root.clientHeight, behavior: 'auto' });
      }));
      showToast(result.storageCleanup?.failed
        ? 'Reel removed from FEED. Some older storage copies could not be cleared.'
        : 'Your Reel was deleted.');
    } catch (deleteError) {
      showToast(deleteError instanceof Error ? deleteError.message : 'Could not delete this Reel.');
    } finally {
      setDeletingReelId('');
    }
  };

  if (!authReady) {
    return <div className="fr-auth-state" aria-label="Preparing your Reels" />;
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
      <div className={'fr-topbar ' + (topbarVisible ? '' : 'is-hidden')}>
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

      <div
        ref={scrollRef}
        className="fr-feed-scroll"
        onScroll={onScroll}

      >
        {loading ? (
          <div className="fr-feed-state fr-instant-state" aria-hidden="true" />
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
                muted={muted}
                onMutedChange={setMuted}
                onAutoplayBlocked={() => setMuted(true)}
                onComments={setCommentsReel}
                onShare={shareReel}
                onProfile={(username) => navigate('/@' + username)}
                onAudioPage={(slug) => navigate('/audio/' + encodeURIComponent(slug))}
                onDelete={setDeleteReelTarget}
                showToast={showToast}
              />
            </div>
          ))
        )}
      </div>

      {deleteReelTarget && (
        <div className="fr-modal-backdrop" role="presentation" onClick={() => !deletingReelId && setDeleteReelTarget(null)}>
          <section className="fr-sheet fr-delete-sheet" role="dialog" aria-modal="true" aria-label="Delete Reel confirmation" onClick={(event) => event.stopPropagation()}>
            <div className="fr-sheet-handle" />
            <div className="fr-sheet-head">
              <div>
                <strong>Delete this Reel?</strong>
                <span>This action cannot be undone.</span>
              </div>
              <button type="button" onClick={() => setDeleteReelTarget(null)} disabled={Boolean(deletingReelId)} aria-label="Close delete confirmation"><ReelGlyph name="close" size={21} /></button>
            </div>
            <p className="fr-delete-copy">Your Reel will be removed from the public Reels feed, including its stored video and cover where storage allows.</p>
            <div className="fr-delete-actions">
              <button type="button" className="fr-delete-confirm" onClick={() => void confirmDeleteReel()} disabled={deletingReelId === deleteReelTarget.id}>
                {deletingReelId === deleteReelTarget.id ? 'Deleting…' : 'Delete Reel'}
              </button>
              <button type="button" className="fr-delete-cancel" onClick={() => setDeleteReelTarget(null)} disabled={Boolean(deletingReelId)}>Cancel</button>
            </div>
          </section>
        </div>
      )}

      {commentsReel && (
        <div className="fr-modal-backdrop" role="presentation" onClick={() => setCommentsReel(null)}>
          <section className="fr-sheet fr-comments-sheet" role="dialog" aria-modal="true" aria-label="Comments" onClick={(event) => event.stopPropagation()}>
            <div className="fr-sheet-handle" />
            <div className="fr-sheet-head">
              <strong>Comments</strong>
              <button type="button" onClick={() => setCommentsReel(null)} aria-label="Close comments"><ReelGlyph name="close" size={21} /></button>
            </div>
            <div className="fr-comments-list">
              {commentsLoading ? (
                <div className="fr-comments-empty"><span className="fr-spinner" /><span>Loading comments…</span></div>
              ) : commentsError ? (
                <div className="fr-comments-empty">
                  <ReelGlyph name="comment" size={34} />
                  <strong>Comments unavailable</strong>
                  <span>{commentsError}</span>
                </div>
              ) : reelComments.length === 0 ? (
                <div className="fr-comments-empty">
                  <ReelGlyph name="comment" size={34} />
                  <strong>Start the conversation</strong>
                  <span>Be the first to comment on this Reel.</span>
                </div>
              ) : reelComments.map((comment) => (
                <div className="fr-comment-row" key={comment.id}>
                  {comment.ownerAvatar ? <img src={comment.ownerAvatar} alt="" /> : <span className="fr-comment-avatar">{comment.ownerName.slice(0,1)}</span>}
                  <div>
                    <strong>@{comment.ownerUsername || 'feeduser'}</strong>
                    <p>{comment.text}</p>
                    <time>{new Date(comment.createdAtMs).toLocaleString()}</time>
                  </div>
                </div>
              ))}
            </div>
            <form className="fr-comment-compose" onSubmit={(event) => { event.preventDefault(); void submitReelComment(); }}>
              {currentUser.avatar ? <img src={currentUser.avatar} alt="" /> : <span className="fr-comment-avatar">{(currentUser.fullName || 'F').slice(0, 1)}</span>}
              <input
                value={commentDraft}
                onChange={(event) => setCommentDraft(event.target.value.slice(0, 1000))}
                placeholder="Add a comment…"
                maxLength={1000}
                aria-label="Add a comment"
              />
              <button type="submit" disabled={!commentDraft.trim() || commentSending}>
                {commentSending ? 'Sending…' : 'Post'}
              </button>
            </form>
          </section>
        </div>
      )}

      {shareReelTarget && (
        <div className="fr-modal-backdrop" role="presentation" onClick={() => setShareReelTarget(null)}>
          <section className="fr-sheet fr-share-sheet" role="dialog" aria-modal="true" aria-label="Share Reel" onClick={(event) => event.stopPropagation()}>
            <div className="fr-sheet-handle" />
            <div className="fr-sheet-head">
              <div><strong>Share Reel</strong><span>Send to a FEED friend or another app.</span></div>
              <button type="button" onClick={() => setShareReelTarget(null)} aria-label="Close share sheet"><ReelGlyph name="close" size={21} /></button>
            </div>
            <button type="button" className="fr-native-share" onClick={() => void shareExternally()}>
              <ReelGlyph name="share" size={20} />
              <span>Share to apps</span>
              <small>WhatsApp · Instagram · More</small>
            </button>
            <input
              className="fr-share-search"
              value={shareSearch}
              onChange={(event) => setShareSearch(event.target.value)}
              placeholder="Search friends…"
              aria-label="Search FEED friends"
            />
            <div className="fr-share-friends">
              {shareFriends.length === 0 ? (
                <p>No matching friends yet.</p>
              ) : shareFriends.map((friend) => (
                <div className="fr-share-friend" key={friend.id}>
                  <img src={friend.avatar} alt="" />
                  <div><strong>{friend.fullName}</strong><span>@{friend.username}</span></div>
                  <button type="button" onClick={() => void shareToFriend(friend.id)} disabled={Boolean(sharingToId)}>
                    {sharingToId === friend.id ? 'Sending…' : 'Send'}
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="fr-copy-link" onClick={() => {
              void navigator.clipboard?.writeText(shareUrlFor(shareReelTarget))
                .then(() => showToast('Reel link copied.'))
                .catch(() => showToast('Could not copy link.'));
            }}>Copy link</button>
          </section>
        </div>
      )}

      {composerOpen && (
        <ReelsCreatorFlow
          onClose={() => { if (!uploading) setComposerOpen(false); }}
          onPublish={(files, captionText, coverBlob) => { void uploadReel(files, captionText, coverBlob); }}
          uploading={uploading}
          uploadProgress={uploadProgress}
          uploadError={error}
          storageReady={storageReady}
        />
      )}
    </div>
  );
};

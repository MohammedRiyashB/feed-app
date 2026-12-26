import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  BookmarkIcon,
  ChevronIcon,
  CommentIcon,
  HeartIcon,
  MessagesIcon,
  MoreDotsIcon,
  MusicNoteIcon,
  PlayIcon,
  VerifiedBadge,
  VolumeIcon,
} from './Icons';
import { MotionReelCanvas } from './MotionReelCanvas';
import { RichText } from './RichText';

export const ReelsView: React.FC = () => {
  const {
    db,
    currentUser,
    getUser,
    isFollowing,
    toggleFollow,
    toggleLikePost,
    toggleSavePost,
    openProfile,
    setModal,
    showToast,
  } = useInstagram();

  const reels = useMemo(
    () =>
      db.posts
        .filter((p) => p.kind === 'reel')
        .sort((a, b) => b.timestampMs - a.timestampMs),
    [db.posts]
  );

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'up' | 'down'>('down');
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastTapRef = useRef(0);
  const wheelLockRef = useRef(0);

  const activeReel = reels[index] ?? reels[0];

  const goReel = (dir: -1 | 1) => {
    setIndex((i) => {
      const next = Math.max(0, Math.min(reels.length - 1, i + dir));
      if (next !== i) {
        setDirection(dir > 0 ? 'down' : 'up');
        setPlaying(true);
        setProgress(0);
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        goReel(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        goReel(-1);
      } else if (e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          setPlaying((p) => !p);
        }
      } else if (e.key === 'm' || e.key === 'M') {
        setMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reels.length]);

  const handleWheel = (e: React.WheelEvent) => {
    const now = Date.now();
    if (now - wheelLockRef.current < 480) return;
    if (Math.abs(e.deltaY) < 30) return;
    wheelLockRef.current = now;
    goReel(e.deltaY > 0 ? 1 : -1);
  };

  // Soft ambient chord tone when user explicitly unmutes a Reel
  useEffect(() => {
    if (muted || !playing) {
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      const baseFreqs = [220, 246.94, 261.63, 293.66, 329.63];
      const root = baseFreqs[index % baseFreqs.length];
      osc1.frequency.value = root;
      osc2.frequency.value = root * 1.5;
      gain.gain.value = 0.02;
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      audioCtxRef.current = ctx;
      return () => {
        osc1.stop();
        osc2.stop();
        ctx.close().catch(() => {});
      };
    } catch {
      return undefined;
    }
  }, [muted, playing, index]);

  if (!activeReel) {
    return (
      <div className="ig-reels-page">
        <div className="ig-empty-state">
          <h2>No Reels yet</h2>
          <p>Create the first Reel on Feed to kick off the stream.</p>
          <button
            type="button"
            className="ig-btn ig-btn--primary"
            onClick={() => setModal({ type: 'create', initialMode: 'reel' })}
          >
            Create a Reel
          </button>
        </div>
      </div>
    );
  }

  const author = getUser(activeReel.userId);
  if (!author) return null;

  const isLiked = activeReel.likedByIds.includes(currentUser.id);
  const isSaved = activeReel.savedByUserIds.includes(currentUser.id);
  const following = isFollowing(author.id);

  const handleStageClick = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      setBurstKey((k) => k + 1);
      toggleLikePost(activeReel.id, true);
    } else {
      setPlaying((p) => !p);
    }
    lastTapRef.current = now;
  };

  return (
    <div className="ig-reels-page" onWheel={handleWheel}>
      <h1 className="sr-only">Feed Reels</h1>

      {/* Center Stage + Desktop External Action Rail */}
      <div className="ig-reel-unit">
        <div
          key={activeReel.id}
          className={`ig-reel-stage ${
            direction === 'down' ? 'ig-reel-slide-down' : 'ig-reel-slide-up'
          }`}
          onClick={handleStageClick}
        >
          {activeReel.media[0].type === 'video' ? (
            <video
              src={activeReel.media[0].src}
              autoPlay={playing}
              muted={muted}
              loop
              playsInline
              className="ig-reel-canvas"
              style={{ objectFit: 'cover' }}
            />
          ) : (
            <MotionReelCanvas
              src={activeReel.media[0].src}
              theme={activeReel.media[0].reelTheme}
              filter={activeReel.media[0].filter}
              playing={playing}
              onProgress={setProgress}
              className="ig-reel-canvas"
            />
          )}
          <div className="ig-reel-gradient" />

          {/* Top Bar */}
          <div className="ig-reel-top">
            <span style={{ fontWeight: 700, fontSize: 18 }}>Reels</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12, opacity: 0.85 }}>
                {index + 1} / {reels.length}
              </span>
              <button
                type="button"
                aria-label={muted ? 'Unmute reel' : 'Mute reel'}
                onClick={(e) => {
                  e.stopPropagation();
                  setMuted((m) => !m);
                }}
                className="ig-reel-circle-overlay-btn"
              >
                <VolumeIcon muted={muted} size={17} />
              </button>
            </div>
          </div>

          {/* Center Pause Indicator */}
          {!playing && (
            <div className="ig-reel-pause-overlay">
              <div className="ig-reel-pause-circle">
                <PlayIcon size={26} />
              </div>
            </div>
          )}

          {/* Double-tap heart burst */}
          {burstKey > 0 && (
            <div key={burstKey} className="ig-heart-burst">
              <HeartIcon active size={96} color="#ffffff" />
            </div>
          )}

          {/* Bottom Creator & Caption */}
          <div className="ig-reel-bottom" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <button
                type="button"
                style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fff' }}
                onClick={() => openProfile(author.id)}
              >
                <img
                  src={author.avatar}
                  alt={author.username}
                  style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }}
                />
                <span style={{ fontWeight: 600, fontSize: 14 }}>{author.username}</span>
                {author.verified && <VerifiedBadge size={13} />}
              </button>

              {author.id !== currentUser.id && (
                <button
                  type="button"
                  onClick={() => toggleFollow(author.id)}
                  className="ig-reel-follow-pill"
                  style={{
                    background: following ? 'rgba(255,255,255,0.2)' : 'transparent',
                  }}
                >
                  {following ? 'Following' : 'Follow'}
                </button>
              )}
            </div>

            <div style={{ fontSize: 14, lineHeight: 1.4, marginBottom: 10, color: '#fff' }}>
              <RichText text={activeReel.caption} />
            </div>

            <button
              type="button"
              className="ig-reel-audio-pill"
              onClick={() => openProfile(author.id)}
              aria-label={`Audio: ${activeReel.audioTitle ?? `Original Audio by ${author.username}`}`}
            >
              <MusicNoteIcon size={12} />
              <span>{activeReel.audioTitle ?? `Original Audio • ${author.username}`}</span>
            </button>
          </div>

          {/* Mobile-only inline overlay action stack */}
          <div className="ig-reel-actions-mobile" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={`ig-reel-action-overlay ${isLiked ? 'is-liked' : ''}`}
              aria-label={isLiked ? `Unlike reel (${activeReel.likedByIds.length} likes)` : `Like reel (${activeReel.likedByIds.length} likes)`}
              onClick={() => toggleLikePost(activeReel.id)}
            >
              <HeartIcon active={isLiked} size={26} color={isLiked ? 'var(--ig-like)' : '#ffffff'} />
              <span>{formatCompactNumber(activeReel.likedByIds.length)}</span>
            </button>

            <button
              type="button"
              className="ig-reel-action-overlay"
              aria-label={`Open comments (${activeReel.comments.length})`}
              onClick={() => setModal({ type: 'post', postId: activeReel.id })}
            >
              <CommentIcon size={25} />
              <span>{activeReel.comments.length}</span>
            </button>

            <button
              type="button"
              className="ig-reel-action-overlay"
              aria-label="Share reel"
              onClick={() => setModal({ type: 'share', postId: activeReel.id })}
            >
              <MessagesIcon size={24} />
            </button>

            <button
              type="button"
              className={`ig-reel-action-overlay ${isSaved ? 'is-saved' : ''}`}
              aria-label={isSaved ? 'Remove reel from saved' : 'Save reel'}
              onClick={() => toggleSavePost(activeReel.id)}
            >
              <BookmarkIcon active={isSaved} size={24} />
            </button>

            <button
              type="button"
              className={`ig-audio-disc ${playing ? 'is-spinning' : ''}`}
              aria-label={`View ${author.username}'s profile`}
              onClick={() => openProfile(author.id)}
            >
              <img src={author.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </button>
          </div>

          {/* Bottom Progress Scrubber */}
          <div className="ig-reel-progress">
            <div className="ig-reel-progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {/* Desktop External Vertical Action Rail (authentic Instagram Web) */}
        <div className="ig-reel-actions-col" aria-label="Reel actions">
          <button
            id={`reel-like-btn-${activeReel.id}`}
            type="button"
            className={`ig-reel-action-item ig-action-btn ${isLiked ? 'is-liked' : ''}`}
            aria-label={isLiked ? `Unlike reel (${activeReel.likedByIds.length} likes)` : `Like reel (${activeReel.likedByIds.length} likes)`}
            onClick={() => toggleLikePost(activeReel.id)}
          >
            <HeartIcon active={isLiked} size={25} color={isLiked ? 'var(--ig-like)' : 'currentColor'} />
            <span>{formatCompactNumber(activeReel.likedByIds.length)}</span>
          </button>

          <button
            type="button"
            className="ig-reel-action-item ig-action-btn"
            aria-label={`Comment on reel (${activeReel.comments.length} comments)`}
            onClick={() => setModal({ type: 'post', postId: activeReel.id })}
          >
            <CommentIcon size={25} />
            <span>{activeReel.comments.length}</span>
          </button>

          <button
            type="button"
            className="ig-reel-action-item ig-action-btn"
            aria-label="Share reel"
            onClick={() => setModal({ type: 'share', postId: activeReel.id })}
          >
            <MessagesIcon size={24} />
          </button>

          <button
            type="button"
            className={`ig-reel-action-item ig-action-btn ${isSaved ? 'is-saved' : ''}`}
            aria-label={isSaved ? 'Remove reel from saved' : 'Save reel'}
            onClick={() => toggleSavePost(activeReel.id)}
          >
            <BookmarkIcon active={isSaved} size={24} />
          </button>

          <button
            type="button"
            className="ig-reel-action-item ig-action-btn"
            aria-label="More reel options"
            onClick={() => setOptionsOpen(true)}
          >
            <MoreDotsIcon size={22} />
          </button>

          <button
            type="button"
            className={`ig-audio-disc ig-audio-disc--desktop ${playing ? 'is-spinning' : ''}`}
            aria-label={`Open ${author.username}'s profile`}
            onClick={() => openProfile(author.id)}
          >
            <img src={author.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </button>
        </div>
      </div>

      {/* Desktop Far-Right Up / Down Switcher */}
      <div className="ig-reel-nav-arrows">
        <button
          id="reel-prev-btn"
          type="button"
          className="ig-reel-nav-btn"
          disabled={index === 0}
          style={{ opacity: index === 0 ? 0.35 : 1 }}
          aria-label="Navigate to previous Reel"
          onClick={() => goReel(-1)}
        >
          <ChevronIcon dir="up" size={18} />
        </button>
        <button
          id="reel-next-btn"
          type="button"
          className="ig-reel-nav-btn"
          disabled={index === reels.length - 1}
          style={{ opacity: index === reels.length - 1 ? 0.35 : 1 }}
          aria-label="Navigate to next Reel"
          onClick={() => goReel(1)}
        >
          <ChevronIcon dir="down" size={18} />
        </button>
      </div>

      {optionsOpen && (
        <div
          className="ig-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Reel options"
          onClick={() => setOptionsOpen(false)}
        >
          <div className="ig-modal-card" style={{ maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ig-sheet-btn"
              onClick={() => {
                setOptionsOpen(false);
                openProfile(author.id);
              }}
            >
              Go to @{author.username}
            </button>
            <button
              type="button"
              className="ig-sheet-btn"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                setOptionsOpen(false);
                showToast('Reel link copied');
              }}
            >
              Copy link
            </button>
            <button
              type="button"
              className="ig-sheet-btn"
              onClick={() => {
                setOptionsOpen(false);
                setModal({ type: 'share', postId: activeReel.id });
              }}
            >
              Share to Direct Message
            </button>
            <button
              type="button"
              className="ig-sheet-btn"
              style={{ color: 'var(--ig-text-secondary)', borderBottom: 'none' }}
              onClick={() => setOptionsOpen(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

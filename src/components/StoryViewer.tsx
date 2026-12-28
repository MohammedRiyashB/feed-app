import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { extractStoryLocation, getLocationSlug } from '../services/locationService';
import {
  extractSongFromCaption,
  getSongSlug,
  playSongForSource,
  pauseSongPlayback,
  resumeSongPlayback,
  setAudioContext,
  setAudioMutedOnly,
  stopSongPreview,
} from '../services/musicService';
import type { StoryHighlight } from '../types/instagram';
import {
  ChevronIcon,
  CloseIcon,
  HeartIcon,
  LinkChainIcon,
  MoreDotsIcon,
  MusicNoteIcon,
  ShareArrowIcon,
  TrashIcon,
  VerifiedBadge,
  VolumeIcon,
} from './Icons';

interface StoryViewerProps {
  initialUserId: string;
  highlight?: StoryHighlight;
}

const STORY_DURATION_MS = 5000;

export const StoryViewer: React.FC<StoryViewerProps> = ({ initialUserId, highlight }) => {
  const {
    db,
    currentUser,
    getUser,
    setModal,
    markStoryViewed,
    toggleLikeStory,
    deleteStory,
    replyToStory,
    openProfile,
    showToast,
  } = useInstagram();
  const { navigate } = useRouter();

  const userOrder = useMemo(() => {
    if (highlight) return [highlight.userId];
    const myFollowing = new Set(currentUser.followingIds ?? []);
    const allIds = Array.from(new Set(db.stories.map((s) => s.userId)));

    // Keep mutual-follow friends (plus self if viewing own story) in clean sequential order
    const mutualStoryIds = allIds.filter((uid) => {
      if (uid === initialUserId) return true;
      if (uid === currentUser.id) return false;
      const u = db.users.find((x) => x.id === uid);
      if (!u) return false;
      const iFollow = myFollowing.has(uid);
      const followsMe = Array.isArray(u.followingIds) && u.followingIds.includes(currentUser.id);
      return iFollow && followsMe;
    });

    const unseenFirst = mutualStoryIds
      .filter((uid) => uid !== initialUserId)
      .sort((a, b) => {
        const aSeen = db.stories.filter((s) => s.userId === a).every((s) => s.viewedByIds.includes(currentUser.id));
        const bSeen = db.stories.filter((s) => s.userId === b).every((s) => s.viewedByIds.includes(currentUser.id));
        return Number(aSeen) - Number(bSeen);
      });

    return mutualStoryIds.includes(initialUserId) ? [initialUserId, ...unseenFirst] : unseenFirst;
  }, [db.stories, db.users, initialUserId, highlight, currentUser.id, currentUser.followingIds]);

  const [userIdx, setUserIdx] = useState(0);
  const [itemIdx, setItemIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [typing, setTyping] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [muted, setMuted] = useState(false); // Music ON by default when opening a story
  const [audioPulse, setAudioPulse] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [sendPop, setSendPop] = useState(false);
  const [showBigHeart, setShowBigHeart] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [vvHeight, setVvHeight] = useState<number | null>(null);

  const mutedRef = useRef(false);
  const elapsedRef = useRef(0);
  const holdTimerRef = useRef<number | null>(null);
  const heldLongRef = useRef(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeAxisRef = useRef<'none' | 'x' | 'y'>('none');
  const swipedRef = useRef(false);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' }>({ time: 0, side: 'right' });
  const singleTapTimerRef = useRef<number | null>(null);
  const audioPulseTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const paused = holding || typing || menuOpen;

  const activeUserId = userOrder[userIdx];
  const activeUser = getUser(activeUserId);

  const prevUserId = userIdx > 0 ? userOrder[userIdx - 1] : undefined;
  const nextUserId = userIdx < userOrder.length - 1 ? userOrder[userIdx + 1] : undefined;
  const prevUser = prevUserId ? getUser(prevUserId) : undefined;
  const nextUser = nextUserId ? getUser(nextUserId) : undefined;
  const prevPreview = prevUserId ? db.stories.find((s) => s.userId === prevUserId) : undefined;
  const nextPreview = nextUserId ? db.stories.find((s) => s.userId === nextUserId) : undefined;

  const items = useMemo(() => {
    if (highlight) return highlight.items;
    return db.stories.filter((s) => s.userId === activeUserId);
  }, [db.stories, activeUserId, highlight]);

  const activeStory = items[itemIdx];
  const parsedStory = useMemo(
    () => extractSongFromCaption(activeStory?.caption),
    [activeStory?.caption]
  );
  const { location: storyLocation, sticker: storySticker } = useMemo(
    () => extractStoryLocation(activeStory?.stickerText),
    [activeStory?.stickerText]
  );

  // Claim exclusive story audio mode so post music NEVER leaks into stories
  useEffect(() => {
    setAudioContext('story');
    return () => {
      if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
      if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
      if (audioPulseTimerRef.current) window.clearTimeout(audioPulseTimerRef.current);
      stopSongPreview();
    };
  }, []);

  // Track mobile virtual keyboard height cleanly
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => setVvHeight(Math.round(vv.height));
    onResize();
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  // Play ONLY this story's song — ON by default when opening, preserving mute toggle across slides
  useEffect(() => {
    if (!activeStory) return;
    if (!parsedStory.song) {
      stopSongPreview();
      return;
    }
    playSongForSource(parsedStory.song, `story:${activeStory.id}`, !mutedRef.current);
    if (mutedRef.current) {
      setAudioMutedOnly(true);
    }
  }, [activeStory, parsedStory.song]);

  // Pause/resume music ONLY for hold/typing/menu — NEVER on mute/unmute!
  useEffect(() => {
    if (!parsedStory.song) return;
    if (paused) {
      pauseSongPlayback('story:');
    } else {
      resumeSongPlayback('story:');
    }
  }, [paused, parsedStory.song]);

  useEffect(() => {
    if (activeStory && !highlight) {
      markStoryViewed(activeStory.id);
    }
  }, [activeStory, highlight, markStoryViewed]);

  const jumpToUser = (targetIdx: number) => {
    elapsedRef.current = 0;
    setUserIdx(targetIdx);
    setItemIdx(0);
    setProgress(0);
  };

  const goNext = () => {
    elapsedRef.current = 0;
    if (itemIdx < items.length - 1) {
      setItemIdx(itemIdx + 1);
      setProgress(0);
    } else if (userIdx < userOrder.length - 1) {
      setUserIdx(userIdx + 1);
      setItemIdx(0);
      setProgress(0);
    } else {
      setModal({ type: 'none' });
      if (!highlight) {
        navigate('/');
      }
    }
  };

  const goNextFriend = () => {
    elapsedRef.current = 0;
    if (userIdx < userOrder.length - 1) {
      setUserIdx(userIdx + 1);
      setItemIdx(0);
      setProgress(0);
    } else {
      setModal({ type: 'none' });
      if (!highlight) {
        navigate('/');
      }
    }
  };

  const goPrevFriend = () => {
    elapsedRef.current = 0;
    if (userIdx > 0) {
      setUserIdx(userIdx - 1);
      setItemIdx(0);
      setProgress(0);
    } else {
      setModal({ type: 'none' });
      if (!highlight) {
        navigate('/');
      }
    }
  };

  const goPrev = () => {
    elapsedRef.current = 0;
    if (itemIdx > 0) {
      setItemIdx(itemIdx - 1);
      setProgress(0);
    } else if (userIdx > 0) {
      setUserIdx(userIdx - 1);
      setItemIdx(0);
      setProgress(0);
    }
  };

  const toggleMute = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    setAudioMutedOnly(next);
    setAudioPulse(true);
    if (audioPulseTimerRef.current) window.clearTimeout(audioPulseTimerRef.current);
    audioPulseTimerRef.current = window.setTimeout(() => setAudioPulse(false), 620);
  };

  useEffect(() => {
    if (paused || !activeStory) return;
    const stepMs = 50;
    const timer = window.setInterval(() => {
      elapsedRef.current += stepMs;
      if (elapsedRef.current >= STORY_DURATION_MS) {
        elapsedRef.current = 0;
        goNext();
      } else {
        setProgress((elapsedRef.current / STORY_DURATION_MS) * 100);
      }
    }, stepMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, activeStory, itemIdx, userIdx, items.length, userOrder.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing) return;
      if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === 'Escape') {
        if (menuOpen) setMenuOpen(false);
        else setModal({ type: 'none' });
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemIdx, userIdx, items.length, typing, menuOpen, parsedStory.song, activeStory?.id]);

  if (!activeStory || !activeUser) return null;

  const isLiked = activeStory.likedByIds.includes(currentUser.id);
  const filterClass =
    activeStory.filter && activeStory.filter !== 'normal'
      ? `ig-filter-${activeStory.filter}`
      : '';
  const storyDeepLink = `${window.location.origin}/@${activeUser.username}?story=${encodeURIComponent(activeStory.id)}`;

  const triggerDoubleTapLike = () => {
    if (!isLiked) {
      toggleLikeStory(activeStory.id);
    }
    setShowBigHeart(true);
    window.setTimeout(() => setShowBigHeart(false), 680);
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input, form, a, .rb-sheet-backdrop')) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
    swipeAxisRef.current = 'none';
    swipedRef.current = false;
    heldLongRef.current = false;
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      if (!swipedRef.current) {
        heldLongRef.current = true;
        setHolding(true);
      }
    }, 180);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start) return;
    const rawDy = e.clientY - start.y;
    const rawDx = e.clientX - start.x;

    if (swipeAxisRef.current === 'none') {
      if (Math.abs(rawDx) > 14 && Math.abs(rawDx) > Math.abs(rawDy) * 1.2) {
        swipeAxisRef.current = 'x';
        swipedRef.current = true;
      } else if (Math.abs(rawDy) > 16 && Math.abs(rawDy) > Math.abs(rawDx) * 1.15) {
        swipeAxisRef.current = 'y';
        swipedRef.current = true;
      }
      if (swipedRef.current) {
        if (holdTimerRef.current) {
          window.clearTimeout(holdTimerRef.current);
          holdTimerRef.current = null;
        }
        setHolding(false);
      }
    }

    if (swipeAxisRef.current === 'x') {
      setDragX(Math.max(-140, Math.min(140, rawDx * 0.65)));
    } else if (swipeAxisRef.current === 'y' && rawDy > 0) {
      setDragY(Math.min(rawDy * 0.85, 220));
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    const axis = swipeAxisRef.current;
    swipeStartRef.current = null;
    swipeAxisRef.current = 'none';
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    if (swipedRef.current && start) {
      const dy = e.clientY - start.y;
      const dx = e.clientX - start.x;
      setDragY(0);
      setDragX(0);
      swipedRef.current = false;
      heldLongRef.current = false;
      if (axis === 'x') {
        if (dx < -50) {
          goNextFriend();
          return;
        }
        if (dx > 50) {
          goPrevFriend();
          return;
        }
        return;
      }
      if (dy > 75 && dy > Math.abs(dx) * 1.1) {
        setModal({ type: 'none' });
        return;
      }
      if (dy < -60 && Math.abs(dy) > Math.abs(dx) * 1.1 && activeUser.id !== currentUser.id) {
        setTyping(true);
        window.setTimeout(() => inputRef.current?.focus(), 40);
        return;
      }
      return;
    }

    setDragY(0);
    setDragX(0);
    if (heldLongRef.current) {
      setHolding(false);
      heldLongRef.current = false;
      return;
    }
    if ((e.target as HTMLElement).closest('button, input, form, a, .rb-sheet-backdrop')) return;
    if (typing) {
      inputRef.current?.blur();
      setTyping(false);
      return;
    }
    if (menuOpen) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const side: 'left' | 'right' = relX < 0.34 ? 'left' : 'right';
    const now = Date.now();

    if (now - lastTapRef.current.time < 260) {
      if (singleTapTimerRef.current) {
        window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = { time: 0, side };
      triggerDoubleTapLike();
      return;
    }

    lastTapRef.current = { time: now, side };
    singleTapTimerRef.current = window.setTimeout(() => {
      if (side === 'left') goPrev();
      else goNext();
      singleTapTimerRef.current = null;
    }, 220);
  };

  const handleStagePointerCancel = () => {
    swipeStartRef.current = null;
    swipeAxisRef.current = 'none';
    swipedRef.current = false;
    setDragY(0);
    setDragX(0);
    if (holdTimerRef.current) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHolding(false);
    heldLongRef.current = false;
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = replyText.trim();
    if (!msg || sendingReply) return;
    setSendPop(true);
    window.setTimeout(() => setSendPop(false), 420);
    setSendingReply(true);
    try {
      if (activeUser.id !== currentUser.id) {
        await replyToStory(activeUser.id, msg);
      }
      setReplyText('');
      inputRef.current?.blur();
      setTyping(false);
      showToast('Sent to messages');
    } finally {
      setSendingReply(false);
    }
  };

  const shareStoryLink = () => {
    if (navigator.share) {
      void navigator.share({ title: `${activeUser.username}'s story`, url: storyDeepLink }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(storyDeepLink).catch(() => {});
      showToast('Story link copied');
    }
  };

  const backdropStyle: React.CSSProperties | undefined = vvHeight
    ? { height: `${vvHeight}px` }
    : undefined;
  const stageStyle: React.CSSProperties | undefined =
    dragY > 0
      ? {
          transform: `translate3d(0, ${dragY}px, 0) scale(${Math.max(0.88, 1 - dragY / 1600)})`,
          transition: 'none',
        }
      : dragX !== 0
      ? {
          transform: `translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.02}deg)`,
          transition: 'none',
        }
      : undefined;

  return createPortal(
    <>
      <div
        className="ig-story-viewer-backdrop tr-story-fullscreen-backdrop"
        style={backdropStyle}
        role="dialog"
        aria-modal="true"
        aria-label="Story viewer"
        onClick={() => setModal({ type: 'none' })}
      >
        <div className="ig-story-carousel" onClick={(e) => e.stopPropagation()}>
          {/* Adjacent Previous Story Preview Card (Desktop) */}
          <div className="ig-story-peek-slot">
            {!highlight && prevUser && prevPreview && (
              <button
                type="button"
                className="ig-story-peek-card"
                aria-label={`View ${prevUser.username}'s story`}
                onClick={() => jumpToUser(userIdx - 1)}
              >
                <img src={prevPreview.mediaSrc} alt={prevUser.username} />
                <div className="ig-story-peek-overlay">
                  <span className="ig-story-peek-ring">
                    <img src={prevUser.avatar} alt="" />
                  </span>
                  <span className="ig-story-peek-name">{prevUser.username}</span>
                  <span className="ig-story-peek-time">{prevPreview.createdAt}</span>
                </div>
              </button>
            )}
          </div>

          {/* Desktop Prev Arrow */}
          <button
            type="button"
            className="ig-story-arrow"
            style={{ visibility: userIdx > 0 || itemIdx > 0 ? 'visible' : 'hidden' }}
            aria-label="Previous story"
            onClick={goPrev}
          >
            <ChevronIcon dir="left" size={18} />
          </button>

          {/* True Edge-to-Edge Fullscreen Story Stage */}
          <div
            key={`${activeUser.id}-${activeStory.id}`}
            className={`ig-story-stage ig-story-swap tr-story-exact ${holding ? 'is-holding' : ''} ${typing ? 'is-typing-dim' : ''}`}
            style={stageStyle}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerCancel}
          >
            <img
              src={activeStory.mediaSrc}
              alt={parsedStory.text || activeUser.username}
              className={filterClass}
              style={{ width: '100%', height: '100%', objectFit: 'cover', userSelect: 'none' }}
              draggable={false}
            />

            <div className="tr-story-scrim" aria-hidden="true" />
            {typing && <div className="tr-story-typing-scrim" aria-hidden="true" />}

            {/* Progress Bars */}
            <div className="ig-story-bars tr-story-bars">
              {items.map((st, idx) => (
                <div key={st.id} className="ig-story-bar-bg">
                  <div
                    className="ig-story-bar-fill"
                    style={{
                      width: idx < itemIdx ? '100%' : idx === itemIdx ? `${progress}%` : '0%',
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Author Header + Music Subtitle + 3-Dots Menu */}
            <div className="ig-story-top-meta tr-story-top">
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                <button
                  type="button"
                  className="tr-story-avatar-btn"
                  onClick={() => {
                    setModal({ type: 'none' });
                    openProfile(activeUser.id);
                  }}
                >
                  <img src={activeUser.avatar} alt={activeUser.username} />
                </button>
                <div style={{ minWidth: 0 }}>
                  <div className="tr-story-userline">
                    <button
                      type="button"
                      className="tr-story-username"
                      onClick={() => {
                        setModal({ type: 'none' });
                        openProfile(activeUser.id);
                      }}
                    >
                      {highlight ? highlight.title : activeUser.fullName}
                    </button>
                    {activeUser.verified && <VerifiedBadge size={12} />}
                    <span className="tr-story-age">{activeStory.createdAt}</span>
                    {activeStory.isCloseFriends && (
                      <span className="tr-story-cf">★ Close</span>
                    )}
                  </div>

                  {parsedStory.song && (
                    <button
                      type="button"
                      className="tr-story-songline"
                      onClick={() => {
                        setModal({ type: 'none' });
                        navigate(`/audio/${getSongSlug(parsedStory.song!)}`);
                      }}
                    >
                      <MusicNoteIcon size={11} />
                      <span>
                        {parsedStory.song.artist} · {parsedStory.song.title}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="tr-story-top-actions">
                {parsedStory.song && (
                  <button
                    type="button"
                    className="tr-story-top-btn"
                    aria-label={muted ? 'Unmute story audio' : 'Mute story audio'}
                    onClick={toggleMute}
                  >
                    <VolumeIcon muted={muted} size={17} />
                  </button>
                )}
                <button
                  type="button"
                  className="tr-story-top-btn"
                  aria-label="Story options"
                  onClick={() => setMenuOpen(true)}
                >
                  <MoreDotsIcon size={20} />
                </button>
                <button
                  type="button"
                  className="tr-story-top-btn"
                  aria-label="Close story"
                  onClick={() => setModal({ type: 'none' })}
                >
                  <CloseIcon size={20} />
                </button>
              </div>
            </div>

            {/* Tappable Location Pill Badge */}
            {storyLocation && (
              <button
                type="button"
                className="tr-story-loc-pill"
                onClick={() => {
                  setModal({ type: 'none' });
                  navigate(`/location/${getLocationSlug(storyLocation)}`);
                }}
              >
                <span>📍 {storyLocation}</span>
              </button>
            )}

            {/* Optional Text Sticker */}
            {storySticker && <div className="ig-story-sticker">{storySticker}</div>}

            {/* Clean Text Caption */}
            {parsedStory.text && <div className="ig-story-caption">{parsedStory.text}</div>}

            {/* Double-Tap Burst Heart */}
            {showBigHeart && (
              <span className="hy-double-heart" aria-hidden="true">
                <HeartIcon active size={88} color="#ffffff" />
              </span>
            )}

            {/* Middle Audio Mute/Unmute Toggle (preserves story & song position continuously) */}
            {parsedStory.song && !typing && !menuOpen && (
              <button
                type="button"
                className={`tr-story-mid-audio ${muted ? 'is-muted' : ''} ${audioPulse ? 'is-pulse' : ''}`}
                aria-label={muted ? 'Unmute story music' : 'Mute story music'}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleMute();
                }}
              >
                <VolumeIcon muted={muted} size={22} />
              </button>
            )}

            {/* Instagram Exact Bottom Bar: Send message pill + Heart + Share (NO EMOJIS) */}
            <div className={`tr-story-bottom ${typing ? 'is-typing' : ''}`}>
              {activeUser.id === currentUser.id ? (
                <div className="tr-story-views-row">
                  <span>
                    {activeStory.viewedByIds.length}{' '}
                    {activeStory.viewedByIds.length === 1 ? 'view' : 'views'}
                  </span>
                  <button
                    type="button"
                    className={`ig-action-btn ${isLiked ? 'is-liked' : ''}`}
                    aria-label={isLiked ? 'Unlike story' : 'Like story'}
                    onClick={() => toggleLikeStory(activeStory.id)}
                    style={{ color: '#fff', padding: 4 }}
                  >
                    <HeartIcon active={isLiked} size={24} color={isLiked ? '#ff3040' : '#ffffff'} />
                  </button>
                </div>
              ) : (
                <>
                  <form className="tr-story-reply-form" onSubmit={(e) => void handleReplySubmit(e)}>
                    <div className={`tr-story-pill-wrap ${typing ? 'is-focused' : ''}`}>
                      <input
                        ref={inputRef}
                        type="text"
                        placeholder="Send message"
                        value={replyText}
                        onFocus={() => setTyping(true)}
                        onBlur={() => {
                          window.setTimeout(() => {
                            if (document.activeElement !== inputRef.current) setTyping(false);
                          }, 130);
                        }}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="tr-story-reply-pill"
                      />
                      {replyText.trim().length > 0 && (
                        <button
                          type="submit"
                          className={`tr-story-send-pill ${sendPop ? 'is-flying' : ''}`}
                          aria-label="Send message"
                          disabled={sendingReply}
                          onPointerDown={(e) => e.preventDefault()}
                        >
                          <ShareArrowIcon size={17} />
                        </button>
                      )}
                    </div>
                  </form>

                  {!typing && (
                    <div className="tr-story-bottom-icons">
                      <button
                        type="button"
                        className="tr-story-bot-btn"
                        aria-label={isLiked ? 'Unlike story' : 'Like story'}
                        onClick={() => toggleLikeStory(activeStory.id)}
                      >
                        <HeartIcon active={isLiked} size={25} color={isLiked ? '#ff3040' : '#ffffff'} />
                      </button>
                      <button
                        type="button"
                        className="tr-story-bot-btn"
                        aria-label="Share story"
                        onClick={shareStoryLink}
                      >
                        <ShareArrowIcon size={23} />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Desktop Next Arrow */}
          <button
            type="button"
            className="ig-story-arrow"
            style={{
              visibility: userIdx < userOrder.length - 1 || itemIdx < items.length - 1 ? 'visible' : 'hidden',
            }}
            aria-label="Next story"
            onClick={goNext}
          >
            <ChevronIcon dir="right" size={18} />
          </button>

          {/* Adjacent Next Story Preview Card (Desktop) */}
          <div className="ig-story-peek-slot">
            {!highlight && nextUser && nextPreview && (
              <button
                type="button"
                className="ig-story-peek-card"
                aria-label={`View ${nextUser.username}'s story`}
                onClick={() => jumpToUser(userIdx + 1)}
              >
                <img src={nextPreview.mediaSrc} alt={nextUser.username} />
                <div className="ig-story-peek-overlay">
                  <span className="ig-story-peek-ring">
                    <img src={nextUser.avatar} alt="" />
                  </span>
                  <span className="ig-story-peek-name">{nextUser.username}</span>
                  <span className="ig-story-peek-time">{nextPreview.createdAt}</span>
                </div>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3-Dots Bottom Action Sheet rendered at viewport root */}
      {menuOpen && (
        <div
          className="rb-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Story options"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen(false);
          }}
        >
          <div className="rb-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="rb-sheet-handle" />
            <div className="tr-action-sheet">
              <div className="tr-action-group">
                <button
                  type="button"
                  className="tr-action-row"
                  onClick={() => {
                    toggleMute();
                    setMenuOpen(false);
                  }}
                >
                  <span>{muted ? 'Unmute audio' : 'Mute audio'}</span>
                  <VolumeIcon muted={!muted} size={18} />
                </button>
                {parsedStory.song && (
                  <button
                    type="button"
                    className="tr-action-row"
                    onClick={() => {
                      setMenuOpen(false);
                      setModal({ type: 'none' });
                      navigate(`/audio/${getSongSlug(parsedStory.song!)}`);
                    }}
                  >
                    <span>View audio</span>
                    <MusicNoteIcon size={17} />
                  </button>
                )}
                <button
                  type="button"
                  className="tr-action-row"
                  onClick={() => {
                    navigator.clipboard?.writeText(storyDeepLink).catch(() => {});
                    showToast('Story link copied');
                    setMenuOpen(false);
                  }}
                >
                  <span>Copy link</span>
                  <LinkChainIcon size={17} />
                </button>
              </div>
              {activeUser.id === currentUser.id && !highlight && (
                <div className="tr-action-group">
                  <button
                    type="button"
                    className="tr-action-row is-danger"
                    onClick={() => {
                      setMenuOpen(false);
                      deleteStory(activeStory.id);
                    }}
                  >
                    <span>Delete story</span>
                    <TrashIcon size={17} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>,
    document.body
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { extractSongFromCaption } from '../services/musicService';
import type { StoryHighlight } from '../types/instagram';
import { SongPill } from './SongPill';
import {
  ChevronIcon,
  CloseIcon,
  HeartIcon,
  InstagramGlyph,
  InstagramWordmark,
  MessagesIcon,
  PauseIcon,
  PlayIcon,
  TrashIcon,
  VerifiedBadge,
  VolumeIcon,
} from './Icons';

interface StoryViewerProps {
  initialUserId: string;
  highlight?: StoryHighlight;
}

const REACTION_EMOJIS = ['😂', '😮', '😍', '😢', '👏', '🔥'];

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
  } = useInstagram();

  const userOrder = useMemo(() => {
    if (highlight) return [highlight.userId];
    const idsWithStories = Array.from(new Set(db.stories.map((s) => s.userId)));
    const idx = idsWithStories.indexOf(initialUserId);
    if (idx === -1) return idsWithStories;
    return [...idsWithStories.slice(idx), ...idsWithStories.slice(0, idx)];
  }, [db.stories, initialUserId, highlight]);

  const [userIdx, setUserIdx] = useState(0);
  const [itemIdx, setItemIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [floatingEmojis, setFloatingEmojis] = useState<{ id: number; emoji: string }[]>([]);
  const elapsedRef = useRef(0);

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

  useEffect(() => {
    if (paused || !activeStory) return;
    const stepMs = 50;
    const totalMs = 5000;
    const timer = window.setInterval(() => {
      elapsedRef.current += stepMs;
      if (elapsedRef.current >= totalMs) {
        elapsedRef.current = 0;
        goNext();
      } else {
        setProgress((elapsedRef.current / totalMs) * 100);
      }
    }, stepMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, activeStory, itemIdx, userIdx, items.length, userOrder.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'm' || e.key === 'M') {
        setMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemIdx, userIdx, items.length]);

  if (!activeStory || !activeUser) return null;

  const isLiked = activeStory.likedByIds.includes(currentUser.id);
  const filterClass =
    activeStory.filter && activeStory.filter !== 'normal'
      ? `ig-filter-${activeStory.filter}`
      : '';

  const triggerReaction = (emoji: string) => {
    const id = Date.now() + Math.random();
    setFloatingEmojis((prev) => [...prev, { id, emoji }]);
    if (!highlight && activeUser.id !== currentUser.id) {
      replyToStory(activeUser.id, emoji);
    }
    window.setTimeout(() => {
      setFloatingEmojis((prev) => prev.filter((item) => item.id !== id));
    }, 1150);
  };

  const handleReplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    if (activeUser.id !== currentUser.id) {
      replyToStory(activeUser.id, replyText);
    }
    setReplyText('');
    setPaused(false);
  };

  return (
    <div
      className="ig-story-viewer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Story viewer"
      onClick={() => setModal({ type: 'none' })}
    >
      {/* Top-left Feed watermark */}
      <div className="ig-story-brand-mark" onClick={(e) => e.stopPropagation()}>
        <InstagramGlyph size={22} />
        <InstagramWordmark height={22} />
      </div>

      <button
        id="story-close-btn"
        type="button"
        className="ig-modal-close-floating"
        aria-label="Close story"
        onClick={() => setModal({ type: 'none' })}
      >
        <CloseIcon size={20} />
      </button>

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

        {/* Prev Arrow */}
        <button
          type="button"
          className="ig-story-arrow"
          style={{ visibility: userIdx > 0 || itemIdx > 0 ? 'visible' : 'hidden' }}
          aria-label="Previous story"
          onClick={goPrev}
        >
          <ChevronIcon dir="left" size={18} />
        </button>

        {/* Active Story Stage */}
        <div
          key={`${activeUser.id}-${activeStory.id}`}
          className="ig-story-stage ig-story-swap"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button, input, form')) return;
            setPaused(true);
          }}
          onPointerUp={() => setPaused(false)}
          onPointerCancel={() => setPaused(false)}
        >
          <img
            src={activeStory.mediaSrc}
            alt={activeStory.caption || activeUser.username}
            className={filterClass}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />

          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(to bottom, rgba(0,0,0,0.58) 0%, transparent 26%, transparent 70%, rgba(0,0,0,0.72) 100%)',
              pointerEvents: 'none',
            }}
          />

          {/* Progress Bars */}
          <div className="ig-story-bars">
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

          {/* Author Header + Icon Controls */}
          <div className="ig-story-top-meta">
            <button
              type="button"
              style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#fff' }}
              onClick={() => openProfile(activeUser.id)}
            >
              <img
                src={activeUser.avatar}
                alt={activeUser.username}
                style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }}
              />
              <div style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 600, fontSize: 13 }}>
                  <span>{highlight ? highlight.title : activeUser.username}</span>
                  {activeUser.verified && <VerifiedBadge size={12} />}
                  <span style={{ opacity: 0.78, fontWeight: 400 }}>{activeStory.createdAt}</span>
                </div>
                {activeStory.isCloseFriends && (
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      background: 'var(--ig-close-friends)',
                      color: '#052e16',
                      padding: '1px 7px',
                      borderRadius: 999,
                    }}
                  >
                    ★ Close Friends
                  </span>
                )}
              </div>
            </button>

            <div className="ig-story-controls">
              <button
                type="button"
                className="ig-story-icon-ctrl"
                aria-label={paused ? 'Play story' : 'Pause story'}
                onClick={() => setPaused((p) => !p)}
              >
                {paused ? <PlayIcon size={16} /> : <PauseIcon size={16} />}
              </button>
              <button
                type="button"
                className="ig-story-icon-ctrl"
                aria-label={muted ? 'Unmute story' : 'Mute story'}
                onClick={() => setMuted((m) => !m)}
              >
                <VolumeIcon muted={muted} size={17} />
              </button>
              {activeUser.id === currentUser.id && !highlight && (
                <button
                  type="button"
                  className="ig-story-icon-ctrl"
                  aria-label="Delete story"
                  onClick={() => deleteStory(activeStory.id)}
                >
                  <TrashIcon size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Sticker & Caption */}
          {activeStory.stickerText && (
            <div className="ig-story-sticker">{activeStory.stickerText}</div>
          )}

          {activeStory.caption && (() => {
            const parsedStory = extractSongFromCaption(activeStory.caption);
            return (
              <>
                {parsedStory.song && (
                  <div style={{ position: 'absolute', top: 68, left: 14, zIndex: 8 }}>
                    <SongPill song={parsedStory.song} compact />
                  </div>
                )}
                {parsedStory.text && (
                  <div className="ig-story-caption">{parsedStory.text}</div>
                )}
              </>
            );
          })()}

          {/* Tap Zones */}
          <div className="ig-story-tap-left" onClick={goPrev} />
          <div className="ig-story-tap-right" onClick={goNext} />

          {/* Floating Reactions */}
          {floatingEmojis.map((f) => (
            <span key={f.id} className="ig-floating-emoji">
              {f.emoji}
            </span>
          ))}

          {/* Bottom Reply & Quick Reactions */}
          <div className="ig-story-bottom-bar">
            {activeUser.id !== currentUser.id && (
              <div className="ig-story-emoji-row">
                {REACTION_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className="ig-story-emoji-btn"
                    aria-label={`React with ${em}`}
                    onClick={() => triggerReaction(em)}
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {activeUser.id === currentUser.id ? (
                <div style={{ color: '#fff', fontSize: 13, fontWeight: 600 }}>
                  {activeStory.viewedByIds.length}{' '}
                  {activeStory.viewedByIds.length === 1 ? 'view' : 'views'}
                </div>
              ) : (
                <form onSubmit={handleReplySubmit} style={{ flex: 1, display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    placeholder={`Reply to ${activeUser.username}...`}
                    value={replyText}
                    onFocus={() => setPaused(true)}
                    onBlur={() => setPaused(false)}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="ig-story-reply-input"
                  />
                  {replyText.trim() && (
                    <button
                      type="submit"
                      aria-label="Send reply"
                      className="ig-story-send-btn"
                    >
                      <MessagesIcon size={17} />
                    </button>
                  )}
                </form>
              )}

              <button
                type="button"
                className={`ig-action-btn ${isLiked ? 'is-liked' : ''}`}
                aria-label={isLiked ? 'Unlike story' : 'Like story'}
                onClick={() => toggleLikeStory(activeStory.id)}
                style={{ color: '#fff', padding: 6 }}
              >
                <HeartIcon active={isLiked} size={24} color={isLiked ? 'var(--ig-like)' : '#ffffff'} />
              </button>
            </div>
          </div>
        </div>

        {/* Next Arrow */}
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
  );
};

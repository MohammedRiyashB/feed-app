import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import type { StoryHighlight } from '../types/instagram';
import { ChevronIcon, CloseIcon, HeartIcon, MessagesIcon, VerifiedBadge } from './Icons';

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
  const [replyText, setReplyText] = useState('');
  const [floatingEmojis, setFloatingEmojis] = useState<{ id: number; emoji: string }[]>([]);
  const elapsedRef = useRef(0);

  const activeUserId = userOrder[userIdx];
  const activeUser = getUser(activeUserId);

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
      <button
        id="story-close-btn"
        type="button"
        className="ig-modal-close-floating"
        aria-label="Close story"
        onClick={() => setModal({ type: 'none' })}
      >
        <CloseIcon size={20} />
      </button>

      {userIdx > 0 && (
        <button
          type="button"
          className="ig-reel-nav-btn"
          style={{ marginRight: 16 }}
          aria-label="Previous user story"
          onClick={(e) => {
            e.stopPropagation();
            goPrev();
          }}
        >
          <ChevronIcon dir="left" size={18} />
        </button>
      )}

      <div className="ig-story-stage" onClick={(e) => e.stopPropagation()}>
        <img
          src={activeStory.mediaSrc}
          alt={activeStory.caption || activeUser.username}
          className={filterClass}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />

        {/* Top gradient */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(to bottom, rgba(0,0,0,0.55) 0%, transparent 25%, transparent 72%, rgba(0,0,0,0.68) 100%)',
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
                  width:
                    idx < itemIdx ? '100%' : idx === itemIdx ? `${progress}%` : '0%',
                }}
              />
            </div>
          ))}
        </div>

        {/* Author Header */}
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
                <span style={{ opacity: 0.75, fontWeight: 400 }}>{activeStory.createdAt}</span>
              </div>
              {activeStory.isCloseFriends && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    background: 'var(--ig-close-friends)',
                    color: '#000',
                    padding: '1px 7px',
                    borderRadius: 999,
                  }}
                >
                  Close Friends
                </span>
              )}
            </div>
          </button>

          <button
            type="button"
            style={{
              color: '#fff',
              background: 'rgba(0,0,0,0.45)',
              padding: '4px 10px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
            }}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? 'Play' : 'Pause'}
          </button>
        </div>

        {/* Sticker & Caption Overlay */}
        {activeStory.stickerText && (
          <div
            style={{
              position: 'absolute',
              top: '48%',
              left: '50%',
              transform: 'translate(-50%, -50%) rotate(-2deg)',
              padding: '8px 16px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.94)',
              color: '#111',
              fontWeight: 700,
              fontSize: 15,
              boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
              zIndex: 5,
              pointerEvents: 'none',
            }}
          >
            {activeStory.stickerText}
          </div>
        )}

        {activeStory.caption && (
          <div
            style={{
              position: 'absolute',
              bottom: 108,
              left: 16,
              right: 16,
              textAlign: 'center',
              color: '#fff',
              fontSize: 15,
              fontWeight: 500,
              textShadow: '0 2px 8px rgba(0,0,0,0.75)',
              zIndex: 5,
              pointerEvents: 'none',
            }}
          >
            {activeStory.caption}
          </div>
        )}

        {/* Tap Zones */}
        <div className="ig-story-tap-left" onClick={goPrev} />
        <div className="ig-story-tap-right" onClick={goNext} />

        {/* Floating Reactions */}
        {floatingEmojis.map((f) => (
          <span key={f.id} className="ig-floating-emoji">
            {f.emoji}
          </span>
        ))}

        {/* Bottom Reply & Reactions */}
        <div className="ig-story-bottom-bar">
          {activeUser.id !== currentUser.id && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
              {REACTION_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  style={{
                    fontSize: 22,
                    filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))',
                    transition: 'transform 120ms ease',
                  }}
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
                👁 {Math.max(12, activeStory.viewedByIds.length * 47)} views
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
                  style={{
                    flex: 1,
                    height: 40,
                    borderRadius: 999,
                    border: '1px solid rgba(255,255,255,0.5)',
                    background: 'rgba(0,0,0,0.35)',
                    color: '#fff',
                    padding: '0 16px',
                    fontSize: 14,
                    outline: 'none',
                  }}
                />
                {replyText.trim() && (
                  <button
                    type="submit"
                    aria-label="Send reply"
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: '50%',
                      background: 'var(--ig-primary)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <MessagesIcon size={18} />
                  </button>
                )}
              </form>
            )}

            <button
              type="button"
              aria-label="Like story"
              onClick={() => toggleLikeStory(activeStory.id)}
              style={{ color: '#fff', padding: 6 }}
            >
              <HeartIcon active={isLiked} size={24} color={isLiked ? '#ff3040' : '#ffffff'} />
            </button>
          </div>
        </div>
      </div>

      {userIdx < userOrder.length - 1 && (
        <button
          type="button"
          className="ig-reel-nav-btn"
          style={{ marginLeft: 16 }}
          aria-label="Next user story"
          onClick={(e) => {
            e.stopPropagation();
            goNext();
          }}
        >
          <ChevronIcon dir="right" size={18} />
        </button>
      )}
    </div>
  );
};

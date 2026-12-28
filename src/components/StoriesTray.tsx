import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { extractSongFromCaption, playSongForSource } from '../services/musicService';
import { ChevronIcon } from './Icons';

export const StoriesTray: React.FC = () => {
  const { db, currentUser, setModal } = useInstagram();
  const { navigate } = useRouter();
  const trayRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const storyGroups = useMemo(() => {
    const map = new Map<string, typeof db.stories>();
    for (const st of db.stories) {
      const list = map.get(st.userId) ?? [];
      list.push(st);
      map.set(st.userId, list);
    }

    const myStories = map.get(currentUser.id) ?? [];
    const myFollowing = new Set(currentUser.followingIds ?? []);

    // Mutual-follow friends only (real-time via Firestore snapshots in InstagramContext)
    const mutualFriends = db.users
      .filter((u) => {
        if (u.id === currentUser.id) return false;
        if (!map.has(u.id)) return false;
        const iFollowThem = myFollowing.has(u.id);
        const theyFollowMe = Array.isArray(u.followingIds) && u.followingIds.includes(currentUser.id);
        return iFollowThem && theyFollowMe;
      })
      .map((u) => {
        const items = map.get(u.id)!;
        const allSeen = items.every((s) => s.viewedByIds.includes(currentUser.id));
        const hasClose = items.some((s) => s.isCloseFriends);
        return { user: u, items, allSeen, hasClose };
      })
      .sort((a, b) => Number(a.allSeen) - Number(b.allSeen));

    return { myStories, others: mutualFriends };
  }, [db.stories, db.users, currentUser.id, currentUser.followingIds]);

  const syncScrollArrows = useCallback(() => {
    const el = trayRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    syncScrollArrows();
    window.addEventListener('resize', syncScrollArrows);
    return () => window.removeEventListener('resize', syncScrollArrows);
  }, [syncScrollArrows, storyGroups.others.length]);

  const scrollTray = (dir: -1 | 1) => {
    trayRef.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  const hasMyStory = storyGroups.myStories.length > 0;
  const myAllSeen =
    hasMyStory && storyGroups.myStories.every((s) => s.viewedByIds.includes(currentUser.id));

  return (
    <div className="ig-stories-wrap">
      {canScrollLeft && (
        <button
          type="button"
          className="ig-scroll-arrow ig-scroll-arrow--left"
          aria-label="Scroll stories left"
          onClick={() => scrollTray(-1)}
        >
          <ChevronIcon dir="left" size={14} />
        </button>
      )}

      <div
        ref={trayRef}
        className="ig-stories-tray no-scrollbar"
        data-no-swipe="true"
        onScroll={syncScrollArrows}
      >
        {/* Your Story (always shown; no thread ring if empty; dim grey if viewed; tap goes straight to Story Editor when empty) */}
        <div className="ig-story-chip">
          <div className="nool-chip-box">
            <button
              id="your-story-btn"
              type="button"
              className={`ig-story-ring ${
                !hasMyStory
                  ? 'ig-story-ring--none'
                  : myAllSeen
                  ? 'ig-story-ring--seen'
                  : 'ig-story-ring--nool'
              }`}
              onClick={() => {
                if (hasMyStory) {
                  const { song } = extractSongFromCaption(storyGroups.myStories[0]?.caption);
                  if (song) playSongForSource(song, `story:${storyGroups.myStories[0].id}`, true);
                  setModal({ type: 'story', userId: currentUser.id });
                } else {
                  navigate('/compose/story');
                }
              }}
              aria-label={hasMyStory ? 'View your story' : 'Add to your story'}
            >
              {hasMyStory && !myAllSeen && <span className="nool-thread-orbit" aria-hidden="true" />}
              <div className="ig-story-ring-inner">
                <img
                  className="ig-story-avatar"
                  src={currentUser.avatar}
                  alt={currentUser.username}
                />
              </div>
            </button>
          </div>
          <span className="ig-story-name">Your story</span>
        </div>

        {/* Reel Studio publishes a permanent public Reel, separate from 24-hour Stories. */}
        <button
          id="story-reel-studio-btn"
          type="button"
          className="feed-reel-story-studio"
          aria-label="Open Reel Studio beta"
          onClick={() => navigate('/reels/create')}
        >
          <span className="feed-reel-story-studio-orb">
            <span>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.8" />
                <path d="M10 8.2 16 12l-6 3.8V8.2Z" fill="currentColor" />
                <path d="M8 3 12 8M15 3l4 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </span>
          </span>
          <small>Reel Studio · Beta</small>
        </button>

        {/* Circular Live Spaces Shortcut next to Your Story — Alive Animated Feed Logo */}
        <button
          id="story-live-spaces-btn"
          type="button"
          className="ig-story-chip ig-spaces-story-chip"
          aria-label="Open Live Spaces"
          onClick={() => navigate('/spaces')}
        >
          <span className="lsp-orb-wrap" aria-hidden="true">
            <span className="lsp-sonar lsp-sonar--a" />
            <span className="lsp-sonar lsp-sonar--b" />
            <span className="lsp-plasma-ring" />
            <span className="lsp-core">
              <svg
                className="lsp-feed-logo"
                width="30"
                height="30"
                viewBox="0 0 100 100"
                focusable="false"
              >
                <rect className="lsp-bar lsp-bar--1" x="18" y="21" width="40" height="14" rx="7" />
                <circle className="lsp-dot" cx="74" cy="28" r="8" />
                <rect className="lsp-bar lsp-bar--2" x="18" y="43" width="64" height="14" rx="7" />
                <rect className="lsp-bar lsp-bar--3" x="18" y="65" width="42" height="14" rx="7" />
              </svg>
            </span>
          </span>
          <span className="ig-story-name ig-spaces-story-label">Live Spaces</span>
        </button>

        {/* Mutual Friends' Active Stories Only */}
        {storyGroups.others.map(({ user, items, allSeen, hasClose }) => {
          const safeHandle = user.username.replace(/[^a-zA-Z0-9_-]/g, '-');
          const ringClass = allSeen
            ? 'ig-story-ring--seen'
            : hasClose
            ? 'ig-story-ring--nool ig-story-ring--close'
            : 'ig-story-ring--nool';
          return (
            <button
              key={user.id}
              id={`story-chip-${safeHandle}`}
              type="button"
              className="ig-story-chip"
              onClick={() => {
                const { song } = extractSongFromCaption(items[0]?.caption);
                if (song) playSongForSource(song, `story:${items[0].id}`, true);
                setModal({ type: 'story', userId: user.id });
              }}
            >
              <div className={`ig-story-ring ${ringClass}`}>
                {!allSeen && <span className="nool-thread-orbit" aria-hidden="true" />}
                <div className="ig-story-ring-inner">
                  <img className="ig-story-avatar" src={user.avatar} alt={user.username} />
                </div>
              </div>
              <span className={`ig-story-name ${allSeen ? 'ig-story-name--seen' : ''}`}>
                {user.username}
              </span>
            </button>
          );
        })}
      </div>

      {canScrollRight && (
        <button
          type="button"
          className="ig-scroll-arrow ig-scroll-arrow--right"
          aria-label="Scroll stories right"
          onClick={() => scrollTray(1)}
        >
          <ChevronIcon dir="right" size={14} />
        </button>
      )}
    </div>
  );
};

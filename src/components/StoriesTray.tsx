import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { ChevronIcon } from './Icons';

export const StoriesTray: React.FC = () => {
  const { db, currentUser, setModal } = useInstagram();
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
    const others = db.users
      .filter((u) => u.id !== currentUser.id && map.has(u.id))
      .map((u) => {
        const items = map.get(u.id)!;
        const allSeen = items.every((s) => s.viewedByIds.includes(currentUser.id));
        const hasClose = items.some((s) => s.isCloseFriends);
        return { user: u, items, allSeen, hasClose };
      })
      .sort((a, b) => Number(a.allSeen) - Number(b.allSeen));

    return { myStories, others };
  }, [db.stories, db.users, currentUser.id]);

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
        onScroll={syncScrollArrows}
      >
        {/* Your Story */}
        <div className="ig-story-chip">
          <div style={{ position: 'relative' }}>
            <button
              id="your-story-btn"
              type="button"
              className={`ig-story-ring ${
                storyGroups.myStories.length > 0 ? '' : 'ig-story-ring--none'
              }`}
              onClick={() => {
                if (storyGroups.myStories.length > 0) {
                  setModal({ type: 'story', userId: currentUser.id });
                } else {
                  setModal({ type: 'create', initialMode: 'story' });
                }
              }}
              aria-label="Your story"
            >
              <div className="ig-story-ring-inner">
                <img
                  className="ig-story-avatar"
                  src={currentUser.avatar}
                  alt={currentUser.username}
                />
              </div>
            </button>
            <button
              id="add-story-plus-btn"
              type="button"
              className="ig-story-plus"
              aria-label="Add to your story"
              onClick={(e) => {
                e.stopPropagation();
                setModal({ type: 'create', initialMode: 'story' });
              }}
            >
              +
            </button>
          </div>
          <span className="ig-story-name">Your story</span>
        </div>

        {/* Following & Creator Stories */}
        {storyGroups.others.map(({ user, allSeen, hasClose }) => {
          const safeHandle = user.username.replace(/[^a-zA-Z0-9_-]/g, '-');
          return (
            <button
              key={user.id}
              id={`story-chip-${safeHandle}`}
              type="button"
              className="ig-story-chip"
              onClick={() => setModal({ type: 'story', userId: user.id })}
            >
              <div
                className={`ig-story-ring ${
                  allSeen
                    ? 'ig-story-ring--seen'
                    : hasClose
                    ? 'ig-story-ring--close'
                    : ''
                }`}
              >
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

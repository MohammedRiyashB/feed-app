import React, { useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';

interface SwipeNavShellProps {
  children: React.ReactNode;
}

const NO_SWIPE_SELECTOR = [
  'input',
  'textarea',
  'select',
  'option',
  '[contenteditable="true"]',
  '[data-no-swipe]',
  '.ig-stories-tray',
  '.fn-tray',
  '.fn-palette-carousel',
  '.nf-media-strip',
  '.tr-studio-media-strip',
  '.hy-pill-strip',
  '.sc-filter-strip',
  '.sc-shell',
  '.sp-shell',
  '.rb-sheet-backdrop',
  '.ig-modal-backdrop',
  '.fn-composer-backdrop',
  '.fn-mp-backdrop',
  '.fn-sheet-backdrop',
  '.tr-lightbox',
].join(',');

function hasHorizontalScroller(startEl: Element | null, stopEl: HTMLElement): boolean {
  let el: Element | null = startEl;
  while (el && el !== stopEl) {
    if (el instanceof HTMLElement) {
      const style = window.getComputedStyle(el);
      const ox = style.overflowX;
      if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 4) {
        return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Clean silent horizontal swipe navigation (zero floating badge/notification):
 *   Feed (/) → Messages (/chat) → Post (/create) → Notifications (/activity) → Profile (/@me)
 * Swiping left advances forward; swiping right goes back (left-edge on Home opens /compose/story).
 */
export const SwipeNavShell: React.FC<SwipeNavShellProps> = ({ children }) => {
  const { currentUser, modal, markNotificationsRead } = useInstagram();
  const { parsed, navigate } = useRouter();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const gestureRef = useRef<{
    x: number;
    y: number;
    t: number;
    locked: 'none' | 'h' | 'v';
    leftEdge: boolean;
  } | null>(null);
  const [dragX, setDragX] = useState(0);

  const sections = useMemo(
    () => [
      { key: 'home', path: '/' },
      { key: 'chat', path: '/chat' },
      { key: 'create', path: '/create' },
      { key: 'activity', path: '/activity' },
      { key: 'profile', path: `/@${currentUser.username}` },
    ],
    [currentUser.username]
  );

  const currentIdx = useMemo(() => {
    if (parsed.page === 'home') return 0;
    if (parsed.page === 'chat') return 1;
    if (parsed.page === 'create' && parsed.mode === 'post') return 2;
    if (parsed.page === 'activity') return 3;
    if (
      parsed.page === 'profile' &&
      !parsed.sub &&
      (!parsed.username || parsed.username.toLowerCase() === currentUser.username.toLowerCase()) &&
      (!parsed.userId || parsed.userId === currentUser.id)
    ) {
      return 4;
    }
    return -1;
  }, [parsed, currentUser.username, currentUser.id]);

  const canSwipe =
    currentIdx !== -1 &&
    modal.type === 'none' &&
    !(typeof document !== 'undefined' && document.body.classList.contains('feed-mobile-chat-open'));

  const onTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!canSwipe || e.touches.length !== 1) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(NO_SWIPE_SELECTOR)) return;
    if (shellRef.current && hasHorizontalScroller(target, shellRef.current)) return;

    const touch = e.touches[0];
    gestureRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      t: Date.now(),
      locked: 'none',
      leftEdge: touch.clientX <= 32,
    };
  };

  const onTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - g.x;
    const dy = touch.clientY - g.y;

    if (g.locked === 'none') {
      if (Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx) * 1.15) {
        g.locked = 'v';
        return;
      }
      if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        g.locked = 'h';
      } else {
        return;
      }
    }
    if (g.locked !== 'h') return;

    const damped = Math.max(-96, Math.min(96, dx * 0.36));
    setDragX(damped);
  };

  const onTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    gestureRef.current = null;
    if (!g || g.locked !== 'h') {
      if (dragX !== 0) setDragX(0);
      return;
    }

    const touch = e.changedTouches[0];
    const dx = touch.clientX - g.x;
    const dt = Math.max(1, Date.now() - g.t);
    const velocity = Math.abs(dx) / dt;

    setDragX(0);

    const triggered = Math.abs(dx) >= 58 || (Math.abs(dx) >= 36 && velocity > 0.3);
    if (!triggered || currentIdx === -1) return;

    // Home left-edge swipe right → Story Camera
    if (currentIdx === 0 && g.leftEdge && dx > 48) {
      navigate('/compose/story');
      return;
    }

    // Ring: Feed (/) → Messages (/chat) → Post (/create) → Notifications (/activity) → Profile (/@me)
    const step = dx < 0 ? 1 : -1;
    const nextIdx = (currentIdx + step + sections.length) % sections.length;
    const target = sections[nextIdx];
    if (target.key === 'activity') {
      markNotificationsRead();
    }
    navigate(target.path);
  };

  const onTouchCancel = () => {
    gestureRef.current = null;
    setDragX(0);
  };

  return (
    <div
      ref={shellRef}
      className={`rb-swipe-shell ${dragX !== 0 ? 'is-swiping' : ''}`}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchCancel}
    >
      <div
        className="rb-swipe-track"
        style={
          dragX !== 0
            ? {
                transform: `translate3d(${dragX}px, 0, 0)`,
                transition: 'none',
              }
            : undefined
        }
      >
        {children}
      </div>
    </div>
  );
};

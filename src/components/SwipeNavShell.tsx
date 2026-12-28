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
 * Complete silent directional swipe navigation across FEED:
 *
 *   [Story Creation (/compose/story)]  ←  [Feed (/)]  →  [Notifications (/activity)]  →  [Messages (/chat)]  →  [Profile (/@me)]
 *
 * Physical drag rules:
 * - Dragging LEFT-TO-RIGHT (dx > 0, pulling the left side in) moves LEFT along the strip:
 *     Feed (/)         → Story Creation (/compose/story)  [NEVER Profile or Messages!]
 *     Notifications    → Feed (/)
 *     Messages (/chat) → Notifications (/activity)
 *     Profile (/@me)   → Messages (/chat)
 * - Dragging RIGHT-TO-LEFT (dx < 0, swiping from the right side) moves RIGHT along the strip:
 *     Story Creation   → Feed (/)
 *     Feed (/)         → Notifications (/activity)
 *     Notifications    → Messages (/chat)
 *     Messages (/chat) → Profile (/@me)
 *     (Profile stops cleanly at the edge — no accidental wrap-around!)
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
  } | null>(null);
  const [dragX, setDragX] = useState(0);
  const [enterDir, setEnterDir] = useState<'none' | 'left' | 'right'>('none');

  const strip = useMemo(
    () => [
      { key: 'story', path: '/compose/story' },
      { key: 'home', path: '/' },
      { key: 'activity', path: '/activity' },
      { key: 'chat', path: '/chat' },
      { key: 'profile', path: `/@${currentUser.username}` },
    ],
    [currentUser.username]
  );

  const currentIdx = useMemo(() => {
    if (parsed.page === 'create' && parsed.mode === 'story') return 0;
    if (parsed.page === 'home' || parsed.page === 'post') return 1;
    if (parsed.page === 'activity') return 2;
    if (parsed.page === 'chat') return 3;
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
    // Allow swiping left out of Story Camera only from top/safe area (not the bottom filter carousel)
    if (currentIdx === 0 && target?.closest('.sc-shutter-zone, .sc-bottom-bar, .sc-left-rail, .sc-zoom-hud')) return;
    if (shellRef.current && hasHorizontalScroller(target, shellRef.current)) return;

    const touch = e.touches[0];
    gestureRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      t: Date.now(),
      locked: 'none',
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

    // Gentle rubber-band resistance at outer edges (Story left edge / Profile right edge)
    const atLeftEdge = currentIdx === 0 && dx > 0;
    const atRightEdge = currentIdx === strip.length - 1 && dx < 0;
    const factor = atLeftEdge || atRightEdge ? 0.12 : 0.38;
    setDragX(Math.max(-108, Math.min(108, dx * factor)));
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

    const triggered = Math.abs(dx) >= 56 || (Math.abs(dx) >= 34 && velocity > 0.28);
    if (!triggered || currentIdx === -1) return;

    // dx > 0 (drag right / pull left side in) -> move left (-1)
    // dx < 0 (drag left / swipe from right side) -> move right (+1)
    const step = dx > 0 ? -1 : 1;
    const nextIdx = currentIdx + step;
    if (nextIdx < 0 || nextIdx >= strip.length) return;

    const target = strip[nextIdx];
    if (target.key === 'activity') {
      markNotificationsRead();
    }
    setEnterDir(step > 0 ? 'right' : 'left');
    window.setTimeout(() => setEnterDir('none'), 280);
    navigate(target.path);
  };

  const onTouchCancel = () => {
    gestureRef.current = null;
    setDragX(0);
  };

  return (
    <div
      ref={shellRef}
      className={`rb-swipe-shell ${dragX !== 0 ? 'is-swiping' : ''} ${
        enterDir === 'right' ? 'is-enter-right' : enterDir === 'left' ? 'is-enter-left' : ''
      }`}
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

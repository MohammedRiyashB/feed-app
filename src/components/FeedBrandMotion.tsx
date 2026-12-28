import React, { useEffect, useRef, useState } from 'react';
import { SpacesIcon } from './Icons';

export const FEED_REFRESH_EVENT = 'feed:refresh';
export const FEED_REFRESH_DONE_EVENT = 'feed:refresh-done';

/** Trigger the synchronized internal Feed reload animation everywhere (no browser reload). */
export function triggerFeedRefresh(): void {
  window.dispatchEvent(new CustomEvent(FEED_REFRESH_EVENT));
}

/**
 * Pixel-exact animated SVG replica of the official Feed squircle icon
 * (measured directly from public/images/feed-icon.png on a 100×100 grid).
 */
export const FeedAnimatedMark: React.FC<{
  size?: number;
  isRefreshing?: boolean;
  isRefreshed?: boolean;
  pullProgress?: number; // 0..1 while pulling down to refresh
  className?: string;
}> = ({ size = 24, isRefreshing = false, isRefreshed = false, pullProgress, className = '' }) => {
  const pulling = typeof pullProgress === 'number' && !isRefreshing;
  const p = pulling ? Math.max(0, Math.min(1, pullProgress)) : 1;

  // Progressive bar reveal during pull-to-refresh drag
  const b1 = pulling ? Math.max(0, Math.min(1, p * 2.2)) : 1;
  const dot = pulling ? Math.max(0, Math.min(1, (p - 0.18) * 2.5)) : 1;
  const b2 = pulling ? Math.max(0, Math.min(1, (p - 0.25) * 2.1)) : 1;
  const b3 = pulling ? Math.max(0, Math.min(1, (p - 0.42) * 2.4)) : 1;

  const stateCls = isRefreshing
    ? 'is-refreshing'
    : isRefreshed
    ? 'is-refreshed'
    : pulling
    ? 'is-pulling'
    : '';

  return (
    <svg
      className={`fm-mark ${stateCls} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="fm-mark__bg" x="4" y="4" width="92" height="92" rx="22" />
      <rect
        className="fm-mark__bar fm-mark__bar--1"
        x="22.7"
        y="24.8"
        width="35.5"
        height="12.3"
        rx="6.15"
        style={pulling ? { transform: `scaleX(${b1})`, opacity: 0.2 + b1 * 0.8 } : undefined}
      />
      <circle
        className="fm-mark__dot"
        cx="70.95"
        cy="30.95"
        r="6.15"
        style={pulling ? { transform: `scale(${dot})`, opacity: dot } : undefined}
      />
      <rect
        className="fm-mark__bar fm-mark__bar--2"
        x="22.7"
        y="43.8"
        width="54.5"
        height="12.3"
        rx="6.15"
        style={pulling ? { transform: `scaleX(${b2})`, opacity: 0.2 + b2 * 0.8 } : undefined}
      />
      <rect
        className="fm-mark__bar fm-mark__bar--3"
        x="22.7"
        y="62.7"
        width="35.5"
        height="12.5"
        rx="6.25"
        style={pulling ? { transform: `scaleX(${b3})`, opacity: 0.2 + b3 * 0.8 } : undefined}
      />
    </svg>
  );
};

/**
 * Combined Official Feed Icon + Spotlight-Shimmer Masked Wordmark + Scroll Collapse/Reveal.
 * Uses public/images/feed-logo.png as a CSS alpha mask so the bright light sweep glides
 * across the exact official "Feed" lettering without any distortion.
 */
export const FeedBrandLockup: React.FC<{
  iconSize?: number;
  wordHeight?: number;
  collapsed?: boolean;
  isRefreshing?: boolean;
  isRefreshed?: boolean;
}> = ({
  iconSize = 24,
  wordHeight = 21,
  collapsed = false,
  isRefreshing = false,
  isRefreshed = false,
}) => {
  return (
    <span
      className={`fm-lockup ${collapsed ? 'is-collapsed' : ''} ${
        isRefreshing ? 'is-refreshing' : ''
      } ${isRefreshed ? 'is-refreshed' : ''}`}
    >
      <span className="fm-icon-slot">
        <FeedAnimatedMark
          size={iconSize}
          isRefreshing={isRefreshing}
          isRefreshed={isRefreshed}
        />
      </span>

      <span
        className="fm-word-wrap"
        aria-hidden={collapsed}
        style={{ height: wordHeight }}
      >
        <span className="fm-word-mask" style={{ height: wordHeight }}>
          {/* Hidden sizing image locks exact natural 620:208 aspect ratio */}
          <img
            src="/images/feed-logo.png"
            alt="Feed"
            className="fm-word-sizer"
            style={{ height: wordHeight, width: 'auto' }}
            draggable={false}
          />
          <span className="fm-word-paint" />
        </span>
      </span>
    </span>
  );
};

export type HeaderBrandPhase = 'feed' | 'live' | 'spaces';

/**
 * Continuously cycles the Home top bar between:
 *   "Feed" (brand mark + wordmark) → "Live" (live dot + text) → "Live Spaces" (prominent Spaces icon + text)
 * Clicking while in Live / Live Spaces mode (or clicking the prominent Spaces button) navigates straight to /spaces.
 */
export const FeedHeaderMorph: React.FC<{
  collapsed?: boolean;
  isRefreshing?: boolean;
  isRefreshed?: boolean;
  onFeedTap: () => void;
  onSpacesTap: () => void;
}> = ({ collapsed = false, isRefreshing = false, isRefreshed = false, onFeedTap, onSpacesTap }) => {
  const [phase, setPhase] = useState<HeaderBrandPhase>('feed');

  useEffect(() => {
    const order: HeaderBrandPhase[] = ['feed', 'live', 'spaces'];
    const timer = window.setInterval(() => {
      setPhase((prev) => order[(order.indexOf(prev) + 1) % order.length]);
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  const showSpaces = phase === 'spaces';
  const showLive = phase === 'live';

  return (
    <span className="fm-morph-row">
      <button
        id="mobile-brand-logo"
        type="button"
        className="rb-mob-brand fm-morph-btn"
        aria-label={showLive || showSpaces ? 'Open Live Spaces' : 'Feed — tap to refresh'}
        onClick={() => {
          if (showLive || showSpaces) onSpacesTap();
          else onFeedTap();
        }}
      >
        {phase === 'feed' && (
          <span key="feed" className="fm-morph-slide">
            <FeedBrandLockup
              iconSize={23}
              wordHeight={19}
              collapsed={collapsed}
              isRefreshing={isRefreshing}
              isRefreshed={isRefreshed}
            />
          </span>
        )}
        {showLive && (
          <span key="live" className="fm-morph-slide fm-morph-live">
            <span className="fm-live-dot" aria-hidden="true" />
            <span className="fm-morph-title">Live</span>
          </span>
        )}
        {showSpaces && (
          <span key="spaces" className="fm-morph-slide fm-morph-spaces">
            <span className="fm-spaces-orb" aria-hidden="true">
              <SpacesIcon size={18} />
            </span>
            <span className="fm-morph-title is-spaces">Live Spaces</span>
          </span>
        )}
      </button>

      {/* Always-accessible slightly larger Live Spaces icon shortcut */}
      <button
        id="mobile-live-spaces-btn"
        type="button"
        className={`fm-spaces-pin ${showSpaces || showLive ? 'is-pulse' : ''}`}
        aria-label="Live Spaces"
        title="Live Spaces (/spaces)"
        onClick={onSpacesTap}
      >
        <SpacesIcon size={21} />
      </button>
    </span>
  );
};

/** Read the true page scroll offset reliably across desktop, Android Chrome, and iOS Safari. */
export function getPageScrollTop(): number {
  if (typeof window === 'undefined') return 0;
  return Math.max(
    window.scrollY || 0,
    window.pageYOffset || 0,
    document.documentElement?.scrollTop || 0,
    document.body?.scrollTop || 0
  );
}

/**
 * Tracks scroll direction (collapsing "Feed" lettering when scrolling down,
 * revealing it smoothly when scrolling up) and synchronized internal refresh state.
 */
export function useFeedMotionState(resetKey?: string) {
  const [scrollState, setScrollState] = useState(() => ({
    key: resetKey,
    collapsed: false,
    scrolled: false,
  }));
  const [introHeaderCollapsed, setIntroHeaderCollapsed] = useState(false);
  const introScrollDetectedRef = useRef(false);
  const initialPageWasHomeRef = useRef(resetKey === 'home');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isRefreshed, setIsRefreshed] = useState(false);
  const [showRefreshedPill, setShowRefreshedPill] = useState(false);

  const setCollapsed = (next: boolean) => {
    setScrollState((prev) =>
      prev.key === resetKey && prev.collapsed === next
        ? prev
        : { ...prev, key: resetKey, collapsed: next }
    );
  };
  const setScrolled = (next: boolean) => {
    setScrollState((prev) =>
      prev.key === resetKey && prev.scrolled === next
        ? prev
        : { ...prev, key: resetKey, scrolled: next }
    );
  };

  // Cumulative direction-anchor scroll detector + passive touch/wheel fallback
  // for smooth auto-hide footer & header wordmark on desktop, Android Chrome, iOS Safari, and WebView.
  useEffect(() => {
    let prevY = getPageScrollTop();
    let anchorY = prevY;
    let direction: 'up' | 'down' | null = null;
    let ticking = false;
    let touchStartX: number | null = null;
    let touchStartY: number | null = null;
    let touchBlocked = false;

    const isIgnoredScrollTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      if (el === document.documentElement || el === document.body) return false;
      return Boolean(
        el.closest(
          '.ig-modal-backdrop, .ig-modal-card, .tr-modal-card, .tr-modal-body, .rb-sheet-backdrop, .rb-sheet, .tr-lightbox, .msg-scroll, .msg-list, .tr-music-list, .tr-music-chips, .hy-pill-strip, .tr-feed-tabs-scroll, .ig-stories-tray, [role="dialog"], textarea, select, input'
        )
      );
    };

    const canPageScroll = (): boolean => {
      const docH = Math.max(
        document.documentElement?.scrollHeight || 0,
        document.body?.scrollHeight || 0
      );
      return docH > (window.innerHeight || 0) + 40;
    };

    const applyDirection = (y: number, dir: 'up' | 'down') => {
      introScrollDetectedRef.current = true;
      if (y <= 20) {
        setIntroHeaderCollapsed(false);
        setScrollState((prev) => ({ ...prev, key: resetKey, collapsed: false, scrolled: y > 10 }));
        direction = null;
        anchorY = y;
        prevY = y;
        return;
      }
      if (dir === 'down' && y > 32 && canPageScroll()) {
        setCollapsed(true);
      } else if (dir === 'up') {
        setCollapsed(false);
        setIntroHeaderCollapsed(false);
      }
    };

    const evaluate = (sourceEl?: HTMLElement | null) => {
      const pageY = getPageScrollTop();
      const y = pageY > 0 ? pageY : sourceEl?.scrollTop || 0;
      if (Math.abs(y - prevY) > 1) introScrollDetectedRef.current = true;
      setScrolled(y > 10);

      if (y <= 20) {
        setCollapsed(false);
        setIntroHeaderCollapsed(false);
        direction = null;
        anchorY = y;
        prevY = y;
        ticking = false;
        return;
      }

      if (y > prevY) {
        if (direction !== 'down') {
          direction = 'down';
          anchorY = prevY;
        }
        if (y - anchorY >= 6 && y > 32 && canPageScroll()) {
          setCollapsed(true);
        }
      } else if (y < prevY) {
        if (direction !== 'up') {
          direction = 'up';
          anchorY = prevY;
        }
        if (anchorY - y >= 6) {
          setCollapsed(false);
          setIntroHeaderCollapsed(false);
        }
      }

      prevY = y;
      ticking = false;
    };

    const onScroll = (e: Event) => {
      const target = e.target;
      if (isIgnoredScrollTarget(target)) return;
      const sourceEl = target instanceof HTMLElement ? target : null;
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => evaluate(sourceEl));
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchBlocked = isIgnoredScrollTarget(e.target);
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchBlocked || touchStartY === null || touchStartX === null || e.touches.length !== 1) {
        return;
      }
      const dy = e.touches[0].clientY - touchStartY;
      const dx = Math.abs(e.touches[0].clientX - touchStartX);
      if (Math.abs(dy) < 10 || dx > Math.abs(dy)) return;
      const y = getPageScrollTop();
      if (dy < -12 && y > 20) {
        applyDirection(y, 'down');
        touchStartY = e.touches[0].clientY;
        touchStartX = e.touches[0].clientX;
      } else if (dy > 10) {
        applyDirection(y, 'up');
        touchStartY = e.touches[0].clientY;
        touchStartX = e.touches[0].clientX;
      }
    };

    const onTouchEnd = () => {
      touchStartX = null;
      touchStartY = null;
      touchBlocked = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (isIgnoredScrollTarget(e.target)) return;
      if (Math.abs(e.deltaY) < 8) return;
      const y = getPageScrollTop();
      if (e.deltaY > 10 && y > 20) {
        applyDirection(y, 'down');
      } else if (e.deltaY < -8) {
        applyDirection(y, 'up');
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    evaluate();
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('wheel', onWheel);
    };
  }, [resetKey]);

  // Initial graceful app-open shimmer & settle
  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;

    const startId = setTimeout(() => {
      setIsRefreshing(true);
    }, 60);

    const endId = setTimeout(() => {
      setIsRefreshing(false);
      setIsRefreshed(true);
    }, 1050);

    const clearId = setTimeout(() => {
      setIsRefreshed(false);
    }, 1650);

    // On the first Home entry, let the existing logo + wordmark animation finish,
    // then slide only the top header away. Any real user scroll takes control first.
    const introHideId = initialPageWasHomeRef.current
      ? setTimeout(() => {
          if (!introScrollDetectedRef.current && getPageScrollTop() <= 20) {
            setIntroHeaderCollapsed(true);
          }
        }, 1760)
      : undefined;

    return () => {
      clearTimeout(startId);
      clearTimeout(endId);
      clearTimeout(clearId);
      if (introHideId !== undefined) clearTimeout(introHideId);
    };
  }, []);

  useEffect(() => {
    if (resetKey !== 'home') setIntroHeaderCollapsed(false);
  }, [resetKey]);

  // Global manual internal refresh listener (logo tap, Home tap, pull-to-refresh)
  useEffect(() => {
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const onRefresh = () => {
      clearTimeout(endTimer);
      clearTimeout(settleTimer);
      setScrollState((prev) => ({ ...prev, collapsed: false }));
      setIsRefreshed(false);
      setShowRefreshedPill(false);
      setIsRefreshing(true);

      endTimer = setTimeout(() => {
        setIsRefreshing(false);
        setIsRefreshed(true);
        setShowRefreshedPill(true);
        window.dispatchEvent(new CustomEvent(FEED_REFRESH_DONE_EVENT));
      }, 950);

      settleTimer = setTimeout(() => {
        setIsRefreshed(false);
        setShowRefreshedPill(false);
      }, 1780);
    };

    window.addEventListener(FEED_REFRESH_EVENT, onRefresh);
    return () => {
      window.removeEventListener(FEED_REFRESH_EVENT, onRefresh);
      clearTimeout(endTimer);
      clearTimeout(settleTimer);
    };
  }, []);

  const scrollCollapsed = scrollState.key === resetKey ? scrollState.collapsed : false;
  const isScrolled = scrollState.key === resetKey ? scrollState.scrolled : false;

  return { scrollCollapsed, isScrolled, isRefreshing, isRefreshed, showRefreshedPill, introHeaderCollapsed };
}

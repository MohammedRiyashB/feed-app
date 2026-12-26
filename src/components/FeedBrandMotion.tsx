import React, { useEffect, useState } from 'react';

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

/**
 * Tracks scroll direction (collapsing "Feed" lettering when scrolling down,
 * revealing it smoothly when scrolling up) and synchronized internal refresh state.
 */
export function useFeedMotionState() {
  const [scrollCollapsed, setScrollCollapsed] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isRefreshed, setIsRefreshed] = useState(false);
  const [showRefreshedPill, setShowRefreshedPill] = useState(false);

  // Scroll direction detector
  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY;
        setIsScrolled(y > 12);
        if (y < 48) {
          setScrollCollapsed(false);
        } else if (delta > 5 && y > 72) {
          setScrollCollapsed(true);
        } else if (delta < -5) {
          setScrollCollapsed(false);
        }
        lastY = y;
        ticking = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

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

    return () => {
      clearTimeout(startId);
      clearTimeout(endId);
      clearTimeout(clearId);
    };
  }, []);

  // Global manual internal refresh listener (logo tap, Home tap, pull-to-refresh)
  useEffect(() => {
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const onRefresh = () => {
      clearTimeout(endTimer);
      clearTimeout(settleTimer);
      setScrollCollapsed(false);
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

  return { scrollCollapsed, isScrolled, isRefreshing, isRefreshed, showRefreshedPill };
}

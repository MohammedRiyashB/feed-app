import React from 'react';

export const InstagramWordmark: React.FC<{ height?: number }> = ({ height = 32 }) => (
  <img
    className="ig-feed-logo"
    src="/images/feed-logo.png"
    alt="Feed"
    style={{ height, width: 'auto' }}
  />
);

export const InstagramGlyph: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <img
    className="ig-feed-mark"
    src="/images/feed-icon.png"
    alt="Feed"
    width={size}
    height={size}
    style={{ width: size, height: size }}
  />
);

export const HomeIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 1.7 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-feed-icon="export const HomeIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 1.7 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.2 10.6 10.8 4a1.8 1.8 0 0 1 2.4 0l7.6 6.6v8.1a1.8 1.8 0 0 1-1.8 1.8H5a1.8 1.8 0 0 1-1.8-1.8v-8.1Z" />
    <path d="M9.1 21v-5.3a2.9 2.9 0 0 1 5.8 0V21" stroke={active ? 'var(--rb-canvas, #fff)' : 'currentColor'} strokeWidth={active ? 1.75 : 1.85} />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M3.2 10.6 10.8 4a1.8 1.8 0 0 1 2.4 0l7.6 6.6v8.1a1.8 1.8 0 0 1-1.8 1.8H5a1.8 1.8 0 0 1-1.8-1.8v-8.1Z" />
    <path d="M9.1 21v-5.3a2.9 2.9 0 0 1 5.8 0V21" stroke={active ? 'var(--rb-canvas, #fff)' : 'currentColor'} strokeWidth={active ? 1.75 : 1.85} />
  </svg>
);

export const SearchIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.25 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-feed-icon="export const SearchIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.25 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="10.6" cy="10.6" r="6.9" />
    <path d="M7.7 8.1c.75-1.3 1.9-2.1 3.35-2.35" stroke="var(--feed-icon-accent, #8b9bff)" strokeWidth="1.45" opacity=".78" />
    <path d="m15.7 15.7 5.1 5.1" />
    <path d="M17.7 3.4h2.1M18.75 2.35v2.1" strokeWidth="1.4" opacity={active ? 1 : .7} />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="10.6" cy="10.6" r="6.9" />
    <path d="m15.7 15.7 5.1 5.1" />
    <path d="M17.7 3.4h2.1M18.75 2.35v2.1" strokeWidth="1.4" opacity={active ? 1 : .7} />
  </svg>
);

export const ProfileIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 1.6 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-feed-icon="export const ProfileIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 1.6 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="3.65" />
    <path d="M4.2 20.1c.55-3.65 3.55-5.9 7.8-5.9s7.25 2.25 7.8 5.9" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="12" cy="8" r="3.65" />
    <path d="M4.2 20.1c.55-3.65 3.55-5.9 7.8-5.9s7.25 2.25 7.8 5.9" />
  </svg>
);

export const ExploreIcon: React.FC<{ active?: boolean; size?: number }> = ({ active, size = 24 }) =>
  active ? (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" data-feed-icon="export const ExploreIcon: React.FC<{ active?: boolean; size?: number }> = ({ active, size = 24 }) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.173 13.164 14.91 8.8l-4.364 1.737 2.627 2.627ZM12 2a10 10 0 1 0 10 10A10.011 10.011 0 0 0 12 2Zm5.6 5.2-2.75 6.87a1 1 0 0 1-.55.55l-6.87 2.75a.5.5 0 0 1-.65-.65l2.75-6.87a1 1 0 0 1 .55-.55l6.87-2.75a.5.5 0 0 1 .65.65Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13.941 13.953 7.581 16.424 10.06 10.056 16.42 7.585 13.941 13.953" />
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <path d="M13.173 13.164 14.91 8.8l-4.364 1.737 2.627 2.627ZM12 2a10 10 0 1 0 10 10A10.011 10.011 0 0 0 12 2Zm5.6 5.2-2.75 6.87a1 1 0 0 1-.55.55l-6.87 2.75a.5.5 0 0 1-.65-.65l2.75-6.87a1 1 0 0 1 .55-.55l6.87-2.75a.5.5 0 0 1 .65.65Z" />
    </svg>
  ) : (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const ExploreIcon: React.FC<{ active?: boolean; size?: number }> = ({ active, size = 24 }) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.173 13.164 14.91 8.8l-4.364 1.737 2.627 2.627ZM12 2a10 10 0 1 0 10 10A10.011 10.011 0 0 0 12 2Zm5.6 5.2-2.75 6.87a1 1 0 0 1-.55.55l-6.87 2.75a.5.5 0 0 1-.65-.65l2.75-6.87a1 1 0 0 1 .55-.55l6.87-2.75a.5.5 0 0 1 .65.65Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13.941 13.953 7.581 16.424 10.06 10.056 16.42 7.585 13.941 13.953" />
      <circle cx="12" cy="12" r="10" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <polygon points="13.941 13.953 7.581 16.424 10.06 10.056 16.42 7.585 13.941 13.953" />
      <circle cx="12" cy="12" r="10" />
    </svg>
  );

export const RepostIcon: React.FC<{ active?: boolean; size?: number }> = ({ active, size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={active ? '#00ba7c' : 'currentColor'} strokeWidth={active ? 2.3 : 1.9} strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const RepostIcon: React.FC<{ active?: boolean; size?: number }> = ({ active, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={active ? '#00ba7c' : 'currentColor'} strokeWidth={active ? 2.3 : 1.9} strokeLinecap="round" strokeLinejoin="round">
    <path d="m17 2 4 4-4 4" />
    <path d="M3 11V9a3 3 0 0 1 3-3h15" />
    <path d="m7 22-4-4 4-4" />
    <path d="M21 13v2a3 3 0 0 1-3 3H3" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="m17 2 4 4-4 4" />
    <path d="M3 11V9a3 3 0 0 1 3-3h15" />
    <path d="m7 22-4-4 4-4" />
    <path d="M21 13v2a3 3 0 0 1-3 3H3" />
  </svg>
);

export const QuoteIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const QuoteIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 21c3 0 7-1 7-8V5H4v7h3c0 3-1.5 4.5-4 5.5" />
    <path d="M14 21c3 0 7-1 7-8V5h-6v7h3c0 3-1.5 4.5-4 5.5" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M3 21c3 0 7-1 7-8V5H4v7h3c0 3-1.5 4.5-4 5.5" />
    <path d="M14 21c3 0 7-1 7-8V5h-6v7h3c0 3-1.5 4.5-4 5.5" />
  </svg>
);

export const PollIcon: React.FC<{ size?: number }> = ({ size = 19 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" data-feed-icon="export const PollIcon: React.FC<{ size?: number }> = ({ size = 19 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="4" y1="6" x2="14" y2="6" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="18" x2="10" y2="18" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <line x1="4" y1="6" x2="14" y2="6" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="18" x2="10" y2="18" />
  </svg>
);

export const ShareArrowIcon: React.FC<{ size?: number }> = ({ size = 19 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const ShareArrowIcon: React.FC<{ size?: number }> = ({ size = 19 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
    <polyline points="16 6 12 2 8 6" />
    <line x1="12" y1="2" x2="12" y2="15" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
    <polyline points="16 6 12 2 8 6" />
    <line x1="12" y1="2" x2="12" y2="15" />
  </svg>
);

export const AtMentionIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const AtMentionIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="12" cy="12" r="4" />
    <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
  </svg>
);

export const ThreadIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const ThreadIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 6h16M4 12h12M4 18h8" />
    <circle cx="19" cy="18" r="2.2" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M4 6h16M4 12h12M4 18h8" />
    <circle cx="19" cy="18" r="2.2" />
  </svg>
);

export const MessagesIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 1.65 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-feed-icon="export const MessagesIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 1.65 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3.2c5.05 0 8.8 3.25 8.8 7.65s-3.75 7.65-8.8 7.65c-1.45 0-2.85-.28-4.05-.8L3.2 20l1.15-4.15A7.2 7.2 0 0 1 3.2 10.85c0-4.4 3.75-7.65 8.8-7.65Z" />
    <path d="M15.8 7.4c2.7.65 4.4 2.45 4.4 4.8 0 1.55-.72 2.85-1.95 3.8" opacity={active ? .45 : .8} />
    <circle cx="8.2" cy="11" r=".8" fill={active ? 'var(--rb-canvas, #fff)' : 'currentColor'} stroke="none" />
    <circle cx="12" cy="11" r=".8" fill={active ? 'var(--rb-canvas, #fff)' : 'currentColor'} stroke="none" />
    <circle cx="15.8" cy="11" r=".8" fill={active ? 'var(--rb-canvas, #fff)' : 'currentColor'} stroke="none" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M12 3.2c5.05 0 8.8 3.25 8.8 7.65s-3.75 7.65-8.8 7.65c-1.45 0-2.85-.28-4.05-.8L3.2 20l1.15-4.15A7.2 7.2 0 0 1 3.2 10.85c0-4.4 3.75-7.65 8.8-7.65Z" />
    <path d="M15.8 7.4c2.7.65 4.4 2.45 4.4 4.8 0 1.55-.72 2.85-1.95 3.8" opacity={active ? .45 : .8} />
    <circle cx="8.2" cy="11" r=".8" fill={active ? 'var(--rb-canvas, #fff)' : 'currentColor'} stroke="none" />
    <circle cx="12" cy="11" r=".8" fill={active ? 'var(--rb-canvas, #fff)' : 'currentColor'} stroke="none" />
    <circle cx="15.8" cy="11" r=".8" fill={active ? 'var(--rb-canvas, #fff)' : 'currentColor'} stroke="none" />
  </svg>
);

export const ReelsIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 1.65 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-feed-icon="export const ReelsIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 1.65 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3.1" width="18" height="17.8" rx="4.1" />
    <path d="M3.4 8.3h17.2" />
    <path d="m7.1 3.5 2.7 4.6m3.1-4.6 2.7 4.6" />
    <path d="m10 11.1 5.2 3.2-5.2 3.2v-6.4Z" fill={active ? 'var(--rb-canvas, #fff)' : 'currentColor'} stroke="none" />
    <circle cx="18.2" cy="5.1" r="1.05" fill="var(--feed-icon-accent, #c084fc)" stroke="none" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="3" y="3.1" width="18" height="17.8" rx="4.1" />
    <path d="M3.4 8.3h17.2" />
    <path d="m7.1 3.5 2.7 4.6m3.1-4.6 2.7 4.6" />
    <path d="m10 11.1 5.2 3.2-5.2 3.2v-6.4Z" fill={active ? 'var(--rb-canvas, #fff)' : 'currentColor'} stroke="none" />
  </svg>
);

export const HeartIcon: React.FC<{ active?: boolean; size?: number; color?: string }> = ({
  active,
  size = 24,
  color,
}) =>
  active ? (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill={color ?? 'var(--ig-like)'} data-feed-icon="export const HeartIcon: React.FC<{ active?: boolean; size?: number; color?: string }> = ({
  active,
  size = 24,
  color,
}) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color ?? 'var(--ig-like)'}>
      <path d="M16.792 3.904A4.989 4.989 0 0 1 21.5 9.122c0 3.072-2.652 4.959-5.197 7.222-2.512 2.243-3.865 3.469-4.303 3.752-.477-.309-2.143-1.823-4.303-3.752C5.141 14.072 2.5 12.167 2.5 9.122a4.989 4.989 0 0 1 4.708-5.218 4.21 4.21 0 0 1 3.675 1.941c.84 1.175.98 1.763 1.12 1.763s.278-.588 1.11-1.766a4.17 4.17 0 0 1 3.679-1.938Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16.792 3.904A4.989 4.989 0 0 1 21.5 9.122c0 3.072-2.652 4.959-5.197 7.222-2.512 2.243-3.865 3.469-4.303 3.752-.477-.309-2.143-1.823-4.303-3.752C5.141 14.072 2.5 12.167 2.5 9.122a4.989 4.989 0 0 1 4.708-5.218 4.21 4.21 0 0 1 3.675 1.941c.84 1.175.98 1.763 1.12 1.763s.278-.588 1.11-1.766a4.17 4.17 0 0 1 3.679-1.938Z" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <path d="M16.792 3.904A4.989 4.989 0 0 1 21.5 9.122c0 3.072-2.652 4.959-5.197 7.222-2.512 2.243-3.865 3.469-4.303 3.752-.477-.309-2.143-1.823-4.303-3.752C5.141 14.072 2.5 12.167 2.5 9.122a4.989 4.989 0 0 1 4.708-5.218 4.21 4.21 0 0 1 3.675 1.941c.84 1.175.98 1.763 1.12 1.763s.278-.588 1.11-1.766a4.17 4.17 0 0 1 3.679-1.938Z" />
    </svg>
  ) : (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const HeartIcon: React.FC<{ active?: boolean; size?: number; color?: string }> = ({
  active,
  size = 24,
  color,
}) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color ?? 'var(--ig-like)'}>
      <path d="M16.792 3.904A4.989 4.989 0 0 1 21.5 9.122c0 3.072-2.652 4.959-5.197 7.222-2.512 2.243-3.865 3.469-4.303 3.752-.477-.309-2.143-1.823-4.303-3.752C5.141 14.072 2.5 12.167 2.5 9.122a4.989 4.989 0 0 1 4.708-5.218 4.21 4.21 0 0 1 3.675 1.941c.84 1.175.98 1.763 1.12 1.763s.278-.588 1.11-1.766a4.17 4.17 0 0 1 3.679-1.938Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color ?? 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16.792 3.904A4.989 4.989 0 0 1 21.5 9.122c0 3.072-2.652 4.959-5.197 7.222-2.512 2.243-3.865 3.469-4.303 3.752-.477-.309-2.143-1.823-4.303-3.752C5.141 14.072 2.5 12.167 2.5 9.122a4.989 4.989 0 0 1 4.708-5.218 4.21 4.21 0 0 1 3.675 1.941c.84 1.175.98 1.763 1.12 1.763s.278-.588 1.11-1.766a4.17 4.17 0 0 1 3.679-1.938Z" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <path d="M16.792 3.904A4.989 4.989 0 0 1 21.5 9.122c0 3.072-2.652 4.959-5.197 7.222-2.512 2.243-3.865 3.469-4.303 3.752-.477-.309-2.143-1.823-4.303-3.752C5.141 14.072 2.5 12.167 2.5 9.122a4.989 4.989 0 0 1 4.708-5.218 4.21 4.21 0 0 1 3.675 1.941c.84 1.175.98 1.763 1.12 1.763s.278-.588 1.11-1.766a4.17 4.17 0 0 1 3.679-1.938Z" />
    </svg>
  );

export const CreateIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.1 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-feed-icon="export const CreateIcon: React.FC<{ active?: boolean; size?: number }> = ({ active = false, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.1 : 1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6.2 3.2h8.1l4.5 4.5v6.1" />
    <path d="M14.1 3.5v4.7h4.6" />
    <path d="M6.2 3.2A2.2 2.2 0 0 0 4 5.4v13.2a2.2 2.2 0 0 0 2.2 2.2h5.5" />
    <path d="m13.2 17.2 5.6-5.6 2.6 2.6-5.6 5.6-3.5.9.9-3.5Z" fill={active ? 'currentColor' : 'none'} />
    <path d="M7.5 11h5.2M7.5 14.3h3.4" opacity=".75" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M6.2 3.2h8.1l4.5 4.5v6.1" />
    <path d="M14.1 3.5v4.7h4.6" />
    <path d="M6.2 3.2A2.2 2.2 0 0 0 4 5.4v13.2a2.2 2.2 0 0 0 2.2 2.2h5.5" />
    <path d="m13.2 17.2 5.6-5.6 2.6 2.6-5.6 5.6-3.5.9.9-3.5Z" fill={active ? 'currentColor' : 'none'} />
    <path d="M7.5 11h5.2M7.5 14.3h3.4" opacity=".75" />
  </svg>
);

export const CommentIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" data-feed-icon="export const CommentIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M20.656 17.008a9.993 9.993 0 1 0-3.59 3.615L22 22Z" />
    <circle cx="8.2" cy="11.9" r=".75" fill="currentColor" stroke="none" />
    <circle cx="12" cy="11.9" r=".75" fill="currentColor" stroke="none" />
    <circle cx="15.8" cy="11.9" r=".75" fill="currentColor" stroke="none" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M20.656 17.008a9.993 9.993 0 1 0-3.59 3.615L22 22Z" />
  </svg>
);

export const BookmarkIcon: React.FC<{ active?: boolean; size?: number }> = ({ active, size = 24 }) =>
  active ? (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" data-feed-icon="export const BookmarkIcon: React.FC<{ active?: boolean; size?: number }> = ({ active, size = 24 }) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M20 22a.999.999 0 0 1-.687-.273L12 14.815l-7.313 6.912A1 1 0 0 1 3 21V3a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="20 21 12 13.44 4 21 4 3 20 3 20 21" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <path d="M20 22a.999.999 0 0 1-.687-.273L12 14.815l-7.313 6.912A1 1 0 0 1 3 21V3a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1Z" />
    </svg>
  ) : (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const BookmarkIcon: React.FC<{ active?: boolean; size?: number }> = ({ active, size = 24 }) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M20 22a.999.999 0 0 1-.687-.273L12 14.815l-7.313 6.912A1 1 0 0 1 3 21V3a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="20 21 12 13.44 4 21 4 3 20 3 20 21" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <polygon points="20 21 12 13.44 4 21 4 3 20 3 20 21" />
    </svg>
  );

export const VerifiedBadge: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg className="feed-icon-glyph"
    aria-label="Verified"
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle' }}
   data-feed-icon="export const VerifiedBadge: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg
    aria-label="Verified"
    width={size}
    height={size}
    viewBox="0 0 40 40"
    fill="none"
    style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle' }}
  >
    <path
      d="M20 2.2c2.2 0 4 1.25 5.4 2.42 1.67-.3 3.74-.13 5.26 1.39 1.52 1.52 1.69 3.59 1.39 5.26 1.17 1.4 2.42 3.2 2.42 5.4s-1.25 4-2.42 5.4c.3 1.67.13 3.74-1.39 5.26-1.52 1.52-3.59 1.69-5.26 1.39-1.4 1.17-3.2 2.42-5.4 2.42s-4-1.25-5.4-2.42c-1.67.3-3.74.13-5.26-1.39-1.52-1.52-1.69-3.59-1.39-5.26-1.17-1.4-2.42-3.2-2.42-5.4s1.25-4 2.42-5.4c-.3-1.67-.13-3.74 1.39-5.26 1.52-1.52 3.59-1.69 5.26-1.39 1.4-1.17 3.2-2.42 5.4-2.42Z"
      fill="#2D9BF0"
      transform="scale(1.16) translate(-2.75 -0.85)"
    />
    <path
      d="M17.3 26.8 11.1 20.6l2.55-2.55 3.65 3.65 9.15-9.15 2.55 2.55L17.3 26.8Z"
      fill="#FFFFFF"
    />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path
      d="M20 2.2c2.2 0 4 1.25 5.4 2.42 1.67-.3 3.74-.13 5.26 1.39 1.52 1.52 1.69 3.59 1.39 5.26 1.17 1.4 2.42 3.2 2.42 5.4s-1.25 4-2.42 5.4c.3 1.67.13 3.74-1.39 5.26-1.52 1.52-3.59 1.69-5.26 1.39-1.4 1.17-3.2 2.42-5.4 2.42s-4-1.25-5.4-2.42c-1.67.3-3.74.13-5.26-1.39-1.52-1.52-1.69-3.59-1.39-5.26-1.17-1.4-2.42-3.2-2.42-5.4s1.25-4 2.42-5.4c-.3-1.67-.13-3.74 1.39-5.26 1.52-1.52 3.59-1.69 5.26-1.39 1.4-1.17 3.2-2.42 5.4-2.42Z"
      fill="#2D9BF0"
      transform="scale(1.16) translate(-2.75 -0.85)"
    />
    <path
      d="M17.3 26.8 11.1 20.6l2.55-2.55 3.65 3.65 9.15-9.15 2.55 2.55L17.3 26.8Z"
      fill="#FFFFFF"
    />
  </svg>
);

export const MoreDotsIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" data-feed-icon="export const MoreDotsIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <circle cx="12" cy="12" r="1.6" />
    <circle cx="6" cy="12" r="1.6" />
    <circle cx="18" cy="12" r="1.6" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="12" cy="12" r="1.6" />
    <circle cx="6" cy="12" r="1.6" />
    <circle cx="18" cy="12" r="1.6" />
  </svg>
);

export const MenuBarsIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" data-feed-icon="export const MenuBarsIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

export const GridIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" data-feed-icon="export const GridIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="3" width="18" height="18" />
    <line x1="9" y1="3" x2="9" y2="21" />
    <line x1="15" y1="3" x2="15" y2="21" />
    <line x1="3" y1="9" x2="21" y2="9" />
    <line x1="3" y1="15" x2="21" y2="15" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="3" y="3" width="18" height="18" />
    <line x1="9" y1="3" x2="9" y2="21" />
    <line x1="15" y1="3" x2="15" y2="21" />
    <line x1="3" y1="9" x2="21" y2="9" />
    <line x1="3" y1="15" x2="21" y2="15" />
  </svg>
);

export const TagPersonIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const TagPersonIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z" />
    <path d="M4 21v-1a7 7 0 0 1 14 0v1" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z" />
    <path d="M4 21v-1a7 7 0 0 1 14 0v1" />
  </svg>
);

export const CarouselBadgeIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" data-feed-icon="export const CarouselBadgeIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19 3H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2ZM3 9v10a2 2 0 0 0 2 2h10v-2H5V9H3Z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M19 3H7a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2ZM3 9v10a2 2 0 0 0 2 2h10v-2H5V9H3Z" />
  </svg>
);

export const ChevronIcon: React.FC<{ dir: 'left' | 'right' | 'up' | 'down'; size?: number }> = ({
  dir,
  size = 16,
}) => {
  const rot = dir === 'left' ? 180 : dir === 'up' ? -90 : dir === 'down' ? 90 : 0;
  return (
    <svg className="feed-icon-glyph"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transform: `rotate(${rot}deg)` }}
     data-feed-icon="export const ChevronIcon: React.FC<{ dir: 'left' | 'right' | 'up' | 'down'; size?: number }> = ({
  dir,
  size = 16,
}) => {
  const rot = dir === 'left' ? 180 : dir === 'up' ? -90 : dir === 'down' ? 90 : 0;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transform: `rotate(${rot}deg)` }}
    >
      <polyline points="9 6 15 12 9 18" />
    </svg>
  );
};
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <polyline points="9 6 15 12 9 18" />
    </svg>
  );
};

export const CloseIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" data-feed-icon="export const CloseIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export const VolumeIcon: React.FC<{ muted: boolean; size?: number }> = ({ muted, size = 18 }) =>
  muted ? (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const VolumeIcon: React.FC<{ muted: boolean; size?: number }> = ({ muted, size = 18 }) =>
  muted ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      <line x1="23" y1="9" x2="17" y2="15" />
      <line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      <line x1="23" y1="9" x2="17" y2="15" />
      <line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  ) : (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const VolumeIcon: React.FC<{ muted: boolean; size?: number }> = ({ muted, size = 18 }) =>
  muted ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      <line x1="23" y1="9" x2="17" y2="15" />
      <line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );

export const MusicNoteIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" data-feed-icon="export const MusicNoteIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
  </svg>
);

export const SunMoonIcon: React.FC<{ isDark: boolean; size?: number }> = ({ isDark, size = 18 }) =>
  isDark ? (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" data-feed-icon="export const SunMoonIcon: React.FC<{ isDark: boolean; size?: number }> = ({ isDark, size = 18 }) =>
  isDark ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  ) : (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const SunMoonIcon: React.FC<{ isDark: boolean; size?: number }> = ({ isDark, size = 18 }) =>
  isDark ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
    </svg>
  );

export const EmojiSmileIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const EmojiSmileIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9.5" />
    <path d="M8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2" />
    <circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="12" cy="12" r="9.5" />
    <path d="M8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2" />
    <circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const GalleryIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const GalleryIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="m21 15-4.5-4.5L7 20" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="m21 15-4.5-4.5L7 20" />
  </svg>
);

export const PlayIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" data-feed-icon="export const PlayIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M7 4.5v15a1 1 0 0 0 1.53.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5Z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M7 4.5v15a1 1 0 0 0 1.53.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5Z" />
  </svg>
);

export const PauseIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" data-feed-icon="export const PauseIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <rect x="6" y="4" width="4.5" height="16" rx="1.2" />
    <rect x="13.5" y="4" width="4.5" height="16" rx="1.2" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="6" y="4" width="4.5" height="16" rx="1.2" />
    <rect x="13.5" y="4" width="4.5" height="16" rx="1.2" />
  </svg>
);

export const LinkChainIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const LinkChainIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 1 0-7.07-7.07L11.2 4.7" />
    <path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 1 0 7.07 7.07l1.6-1.6" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 1 0-7.07-7.07L11.2 4.7" />
    <path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 1 0 7.07 7.07l1.6-1.6" />
  </svg>
);

export const InfoIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const InfoIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9.5" />
    <line x1="12" y1="16" x2="12" y2="11.5" />
    <circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="12" cy="12" r="9.5" />
    <line x1="12" y1="16" x2="12" y2="11.5" />
    <circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

export const AlertCircleIcon: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" data-feed-icon="export const AlertCircleIcon: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="9.5" />
    <line x1="12" y1="7.5" x2="12" y2="13" />
    <circle cx="12" cy="16.5" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="12" cy="12" r="9.5" />
    <line x1="12" y1="7.5" x2="12" y2="13" />
    <circle cx="12" cy="16.5" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

export const ReplyIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const ReplyIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="9 14 4 9 9 4" />
    <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <polyline points="9 14 4 9 9 4" />
    <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
  </svg>
);

export const CopyIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const CopyIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="12" height="12" rx="2.5" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="9" y="9" width="12" height="12" rx="2.5" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

export const TrashIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const TrashIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
);

export const CheckIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const CheckIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const UploadCloudIcon: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const UploadCloudIcon: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <circle cx="8.5" cy="9.5" r="1.6" />
    <path d="m21 15-4.5-4.5L7 20" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <circle cx="8.5" cy="9.5" r="1.6" />
    <path d="m21 15-4.5-4.5L7 20" />
  </svg>
);

export const CameraIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const CameraIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.4-2h4.2l1.4 2h2A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5Z" />
    <circle cx="17.2" cy="8.2" r=".7" fill="var(--feed-icon-accent, #c084fc)" stroke="none" />
    <circle cx="12" cy="12.5" r="3.4" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.4-2h4.2l1.4 2h2A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5Z" />
    <circle cx="12" cy="12.5" r="3.4" />
  </svg>
);

export const FlashIcon: React.FC<{ off?: boolean; size?: number }> = ({ off, size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const FlashIcon: React.FC<{ off?: boolean; size?: number }> = ({ off, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2" fill={off ? 'none' : 'currentColor'} />
    {off && <line x1="3" y1="3" x2="21" y2="21" />}
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2" fill={off ? 'none' : 'currentColor'} />
    {off && <line x1="3" y1="3" x2="21" y2="21" />}
  </svg>
);

export const FlipCameraIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const FlipCameraIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 12a9 9 0 0 1 15.3-6.4L21 8" />
    <polyline points="21 3 21 8 16 8" />
    <path d="M21 12a9 9 0 0 1-15.3 6.4L3 16" />
    <polyline points="3 21 3 16 8 16" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M3 12a9 9 0 0 1 15.3-6.4L21 8" />
    <polyline points="21 3 21 8 16 8" />
    <path d="M21 12a9 9 0 0 1-15.3 6.4L3 16" />
    <polyline points="3 21 3 16 8 16" />
  </svg>
);

export const SettingsGearIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const SettingsGearIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3.2" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
  </svg>
);

export const AspectCropIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const AspectCropIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="15 3 21 3 21 9" />
    <polyline points="9 21 3 21 3 15" />
    <line x1="21" y1="3" x2="14" y2="10" />
    <line x1="3" y1="21" x2="10" y2="14" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <polyline points="15 3 21 3 21 9" />
    <polyline points="9 21 3 21 3 15" />
    <line x1="21" y1="3" x2="14" y2="10" />
    <line x1="3" y1="21" x2="10" y2="14" />
  </svg>
);

export const MultiSelectIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const MultiSelectIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="7" y="3" width="14" height="14" rx="2.5" />
    <path d="M3 8.5V18a3 3 0 0 0 3 3h9.5" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="7" y="3" width="14" height="14" rx="2.5" />
    <path d="M3 8.5V18a3 3 0 0 0 3 3h9.5" />
  </svg>
);

export const InfinityIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const InfinityIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8Z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8Z" />
  </svg>
);

export const LayoutGridIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const LayoutGridIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <line x1="12" y1="3" x2="12" y2="21" />
    <line x1="12" y1="12" x2="21" y2="12" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <line x1="12" y1="3" x2="12" y2="21" />
    <line x1="12" y1="12" x2="21" y2="12" />
  </svg>
);

export const DraftsIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3.2 2.4" data-feed-icon="export const DraftsIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3.2 2.4">
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <line x1="12" y1="8" x2="12" y2="16" strokeDasharray="none" />
    <line x1="8" y1="12" x2="16" y2="12" strokeDasharray="none" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <line x1="12" y1="8" x2="12" y2="16" strokeDasharray="none" />
    <line x1="8" y1="12" x2="16" y2="12" strokeDasharray="none" />
  </svg>
);

export const TemplatesIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const TemplatesIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="7" y="4" width="13" height="15" rx="2.5" />
    <path d="M4 8v9a3 3 0 0 0 3 3h8" />
    <line x1="13.5" y1="8.5" x2="13.5" y2="14.5" />
    <line x1="10.5" y1="11.5" x2="16.5" y2="11.5" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="7" y="4" width="13" height="15" rx="2.5" />
    <path d="M4 8v9a3 3 0 0 0 3 3h8" />
    <line x1="13.5" y1="8.5" x2="13.5" y2="14.5" />
    <line x1="10.5" y1="11.5" x2="16.5" y2="11.5" />
  </svg>
);

export const PlusIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" data-feed-icon="export const PlusIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

export const BellIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const BellIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

export const BellOffIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const BellOffIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    <path d="M18.63 13A17.89 17.89 0 0 1 18 8" />
    <path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14" />
    <path d="M18 8a6 6 0 0 0-9.33-5" />
    <line x1="2" y1="2" x2="22" y2="22" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    <path d="M18.63 13A17.89 17.89 0 0 1 18 8" />
    <path d="M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14" />
    <path d="M18 8a6 6 0 0 0-9.33-5" />
    <line x1="2" y1="2" x2="22" y2="22" />
  </svg>
);

export const PencilSquareIcon: React.FC<{ size?: number }> = ({ size = 21 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const PencilSquareIcon: React.FC<{ size?: number }> = ({ size = 21 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6" />
    <path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M11 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-6" />
    <path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5Z" />
  </svg>
);

export const FilterSlidersIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" data-feed-icon="export const FilterSlidersIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="7" y1="12" x2="17" y2="12" />
    <line x1="10" y1="18" x2="14" y2="18" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="7" y1="12" x2="17" y2="12" />
    <line x1="10" y1="18" x2="14" y2="18" />
  </svg>
);

export const UsersGroupIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const UsersGroupIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

export const EyeOffIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const EyeOffIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);

export const ArrowLeftIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const ArrowLeftIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);

export const UserPlusIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const UserPlusIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="8.5" cy="7" r="4" />
    <line x1="20" y1="8" x2="20" y2="14" />
    <line x1="23" y1="11" x2="17" y2="11" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="8.5" cy="7" r="4" />
    <line x1="20" y1="8" x2="20" y2="14" />
    <line x1="23" y1="11" x2="17" y2="11" />
  </svg>
);

export const GifBadgeIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const GifBadgeIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="5" width="20" height="14" rx="4" />
    <text x="12" y="15" textAnchor="middle" fill="currentColor" stroke="none" fontSize="8.2" fontWeight="800" fontFamily="system-ui, -apple-system, sans-serif">GIF</text>
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="2" y="5" width="20" height="14" rx="4" />
    <text x="12" y="15" textAnchor="middle" fill="currentColor" stroke="none" fontSize="8.2" fontWeight="800" fontFamily="system-ui, -apple-system, sans-serif">GIF</text>
  </svg>
);

export const LogOutIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const LogOutIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

export const QrCodeIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const QrCodeIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h.01" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <path d="M14 14h3v3h-3zM20 14v3M14 20h3M20 20h.01" />
  </svg>
);

export const QrScanIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const QrScanIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7V5a2 2 0 0 1 2-2h2" />
    <path d="M17 3h2a2 2 0 0 1 2 2v2" />
    <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
    <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
    <rect x="7" y="7" width="4" height="4" rx="0.8" />
    <rect x="13" y="7" width="4" height="4" rx="0.8" />
    <rect x="7" y="13" width="4" height="4" rx="0.8" />
    <path d="M13 13h4v4" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M3 7V5a2 2 0 0 1 2-2h2" />
    <path d="M17 3h2a2 2 0 0 1 2 2v2" />
    <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
    <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
    <rect x="7" y="7" width="4" height="4" rx="0.8" />
    <rect x="13" y="7" width="4" height="4" rx="0.8" />
    <rect x="7" y="13" width="4" height="4" rx="0.8" />
    <path d="M13 13h4v4" />
  </svg>
);

export const DownloadIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const DownloadIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

export const PhoneCallIcon: React.FC<{ size?: number; filled?: boolean }> = ({ size = 21, filled = false }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const PhoneCallIcon: React.FC<{ size?: number; filled?: boolean }> = ({ size = 21, filled = false }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
  </svg>
);

export const PhoneOffIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" data-feed-icon="export const PhoneOffIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08a.996.996 0 0 1 0-1.41C3.35 8.77 7.46 7 12 7s8.65 1.77 11.71 4.67c.39.39.39 1.02 0 1.41l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.1-.7-.28a11.27 11.27 0 0 0-2.66-1.85.996.996 0 0 1-.56-.9v-3.1C15.15 9.25 13.6 9 12 9Z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08a.996.996 0 0 1 0-1.41C3.35 8.77 7.46 7 12 7s8.65 1.77 11.71 4.67c.39.39.39 1.02 0 1.41l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.1-.7-.28a11.27 11.27 0 0 0-2.66-1.85.996.996 0 0 1-.56-.9v-3.1C15.15 9.25 13.6 9 12 9Z" />
  </svg>
);

export const VideoCallIcon: React.FC<{ size?: number; filled?: boolean }> = ({ size = 22, filled = false }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const VideoCallIcon: React.FC<{ size?: number; filled?: boolean }> = ({ size = 22, filled = false }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="m22 8-6 4 6 4V8Z" />
    <rect x="2" y="6" width="14" height="12" rx="3" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="m22 8-6 4 6 4V8Z" />
    <rect x="2" y="6" width="14" height="12" rx="3" />
  </svg>
);

export const VideoOffIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const VideoOffIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.66 6H14a2 2 0 0 1 2 2v2.34l1 1L22 8v8" />
    <path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2" />
    <line x1="2" y1="2" x2="22" y2="22" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M10.66 6H14a2 2 0 0 1 2 2v2.34l1 1L22 8v8" />
    <path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2" />
    <line x1="2" y1="2" x2="22" y2="22" />
  </svg>
);

export const MicIcon: React.FC<{ muted?: boolean; size?: number }> = ({ muted = false, size = 22 }) =>
  muted ? (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const MicIcon: React.FC<{ muted?: boolean; size?: number }> = ({ muted = false, size = 22 }) =>
  muted ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <line x1="2" y1="2" x2="22" y2="22" />
      <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
      <path d="M5 10v2a7 7 0 0 0 12 5" />
      <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <line x1="2" y1="2" x2="22" y2="22" />
      <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
      <path d="M5 10v2a7 7 0 0 0 12 5" />
      <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  ) : (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const MicIcon: React.FC<{ muted?: boolean; size?: number }> = ({ muted = false, size = 22 }) =>
  muted ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <line x1="2" y1="2" x2="22" y2="22" />
      <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
      <path d="M5 10v2a7 7 0 0 0 12 5" />
      <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );

export const LockShieldIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const LockShieldIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="11" width="16" height="10" rx="2.2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="4" y="11" width="16" height="10" rx="2.2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

export const MinimizeArrowsIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const MinimizeArrowsIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

export const SpeakerIcon: React.FC<{ muted?: boolean; size?: number }> = ({ muted = false, size = 22 }) =>
  muted ? (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const SpeakerIcon: React.FC<{ muted?: boolean; size?: number }> = ({ muted = false, size = 22 }) =>
  muted ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="22" y1="9" x2="16" y2="15" />
      <line x1="16" y1="9" x2="22" y2="15" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="22" y1="9" x2="16" y2="15" />
      <line x1="16" y1="9" x2="22" y2="15" />
    </svg>
  ) : (
    <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const SpeakerIcon: React.FC<{ muted?: boolean; size?: number }> = ({ muted = false, size = 22 }) =>
  muted ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="22" y1="9" x2="16" y2="15" />
      <line x1="16" y1="9" x2="22" y2="15" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );

export const SignalBarsIcon: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" data-feed-icon="export const SignalBarsIcon: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <rect x="3" y="14" width="4" height="7" rx="1" />
    <rect x="10" y="9" width="4" height="12" rx="1" />
    <rect x="17" y="4" width="4" height="17" rx="1" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="3" y="14" width="4" height="7" rx="1" />
    <rect x="10" y="9" width="4" height="12" rx="1" />
    <rect x="17" y="4" width="4" height="17" rx="1" />
  </svg>
);

export const PinIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const PinIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 17v5" />
    <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1Z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M12 17v5" />
    <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1Z" />
  </svg>
);

export const TimerIcon: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const TimerIcon: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="10" y1="2" x2="14" y2="2" />
    <line x1="12" y1="14" x2="15" y2="11" />
    <circle cx="12" cy="14" r="8" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <line x1="10" y1="2" x2="14" y2="2" />
    <line x1="12" y1="14" x2="15" y2="11" />
    <circle cx="12" cy="14" r="8" />
  </svg>
);

export const StarIcon: React.FC<{ size?: number; filled?: boolean }> = ({ size = 15, filled = false }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const StarIcon: React.FC<{ size?: number; filled?: boolean }> = ({ size = 15, filled = false }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

export const ChartIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const ChartIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="6" y1="20" x2="6" y2="14" />
    <line x1="12" y1="20" x2="12" y2="6" />
    <line x1="18" y1="20" x2="18" y2="10" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <line x1="6" y1="20" x2="6" y2="14" />
    <line x1="12" y1="20" x2="12" y2="6" />
    <line x1="18" y1="20" x2="18" y2="10" />
  </svg>
);

export const GhostIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const GhostIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 10h.01" />
    <path d="M15 10h.01" />
    <path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M9 10h.01" />
    <path d="M15 10h.01" />
    <path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z" />
  </svg>
);

export const BanIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const BanIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="12" cy="12" r="10" />
    <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
  </svg>
);

export const MapPinIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const MapPinIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

export const LocationPinIcon = MapPinIcon;
export const SlidersIcon = FilterSlidersIcon;

export const PaletteIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const PaletteIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
    <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
    <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
    <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
    <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
    <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
    <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
  </svg>
);

export const SpacesIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const SpacesIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 10v4a7 7 0 0 0 14 0v-4" />
    <line x1="12" y1="21" x2="12" y2="23" />
    <line x1="8.5" y1="9" x2="8.5" y2="14" />
    <line x1="12" y1="6" x2="12" y2="15" />
    <line x1="15.5" y1="9" x2="15.5" y2="14" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M5 10v4a7 7 0 0 0 14 0v-4" />
    <line x1="12" y1="21" x2="12" y2="23" />
    <line x1="8.5" y1="9" x2="8.5" y2="14" />
    <line x1="12" y1="6" x2="12" y2="15" />
    <line x1="15.5" y1="9" x2="15.5" y2="14" />
  </svg>
);

export const SpacesPlusIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const SpacesPlusIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 11v2a7.5 7.5 0 0 0 14.3 3.2" />
    <line x1="8" y1="9.5" x2="8" y2="13.5" />
    <line x1="11.5" y1="7" x2="11.5" y2="15" />
    <line x1="15" y1="9.5" x2="15" y2="13.5" />
    <line x1="19" y1="3" x2="19" y2="9" />
    <line x1="16" y1="6" x2="22" y2="6" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M4.5 11v2a7.5 7.5 0 0 0 14.3 3.2" />
    <line x1="8" y1="9.5" x2="8" y2="13.5" />
    <line x1="11.5" y1="7" x2="11.5" y2="15" />
    <line x1="15" y1="9.5" x2="15" y2="13.5" />
    <line x1="19" y1="3" x2="19" y2="9" />
    <line x1="16" y1="6" x2="22" y2="6" />
  </svg>
);

export const LiveBoxIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const LiveBoxIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="5.5" width="20" height="13" rx="3" />
    <text x="12" y="14.6" textAnchor="middle" fill="currentColor" stroke="none" fontSize="6.6" fontWeight="800" letterSpacing="0.4" fontFamily="system-ui, -apple-system, sans-serif">LIVE</text>
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="2" y="5.5" width="20" height="13" rx="3" />
    <text x="12" y="14.6" textAnchor="middle" fill="currentColor" stroke="none" fontSize="6.6" fontWeight="800" letterSpacing="0.4" fontFamily="system-ui, -apple-system, sans-serif">LIVE</text>
  </svg>
);

export const CalendarIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const CalendarIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4.5" width="18" height="17" rx="3" />
    <line x1="16" y1="2.5" x2="16" y2="6.5" />
    <line x1="8" y1="2.5" x2="8" y2="6.5" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <rect x="3" y="4.5" width="18" height="17" rx="3" />
    <line x1="16" y1="2.5" x2="16" y2="6.5" />
    <line x1="8" y1="2.5" x2="8" y2="6.5" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

export const GlobeIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const GlobeIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9.5" />
    <path d="M2.5 12h19" />
    <path d="M12 2.5a14.5 14.5 0 0 1 0 19 14.5 14.5 0 0 1 0-19Z" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="12" cy="12" r="9.5" />
    <path d="M2.5 12h19" />
    <path d="M12 2.5a14.5 14.5 0 0 1 0 19 14.5 14.5 0 0 1 0-19Z" />
  </svg>
);

export const UserCheckIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const UserCheckIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9.5" cy="7.5" r="3.5" />
    <path d="M3 20v-1.2A5.8 5.8 0 0 1 8.8 13h1.4a5.8 5.8 0 0 1 3.7 1.3" />
    <polyline points="15 17 17.5 19.5 22 14.5" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="9.5" cy="7.5" r="3.5" />
    <path d="M3 20v-1.2A5.8 5.8 0 0 1 8.8 13h1.4a5.8 5.8 0 0 1 3.7 1.3" />
    <polyline points="15 17 17.5 19.5 22 14.5" />
  </svg>
);

export const UsersIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const UsersIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19.5v-1a5 5 0 0 1 10 0v1" />
    <circle cx="17" cy="9.2" r="2.5" />
    <path d="M16.5 14a4.2 4.2 0 0 1 4.5 4.2v1.3" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 19.5v-1a5 5 0 0 1 10 0v1" />
    <circle cx="17" cy="9.2" r="2.5" />
    <path d="M16.5 14a4.2 4.2 0 0 1 4.5 4.2v1.3" />
  </svg>
);

export const HandRaiseIcon: React.FC<{ size?: number }> = ({ size = 19 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const HandRaiseIcon: React.FC<{ size?: number }> = ({ size = 19 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 11V6a2 2 0 0 0-4 0v4" />
    <path d="M14 10V4a2 2 0 0 0-4 0v6" />
    <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-7-4l-2.6-4.2a2 2 0 0 1 3.3-2.2L8 14" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M18 11V6a2 2 0 0 0-4 0v4" />
    <path d="M14 10V4a2 2 0 0 0-4 0v6" />
    <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-7-4l-2.6-4.2a2 2 0 0 1 3.3-2.2L8 14" />
  </svg>
);

export const FlagIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" data-feed-icon="export const FlagIcon: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 22V4" />
    <path d="M4 4h13l-2.5 5L17 14H4" />
  </svg>
);
" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <path d="M4 22V4" />
    <path d="M4 4h13l-2.5 5L17 14H4" />
  </svg>
);

export const RecordDotIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg className="feed-icon-glyph" width={size} height={size} viewBox="0 0 24 24" fill="none" data-feed-icon="export const RecordDotIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
    <circle cx="12" cy="12" r="4.5" fill="currentColor" />
  </svg>
);

" data-feed-family="utility"><defs><linearGradient id="feed-icon-stroke" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient><linearGradient id="feed-icon-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="currentColor" /><stop offset="100%" stopColor="var(--feed-icon-accent, #8b9bff)" /></linearGradient></defs>
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
    <circle cx="12" cy="12" r="4.5" fill="currentColor" />
  </svg>
);


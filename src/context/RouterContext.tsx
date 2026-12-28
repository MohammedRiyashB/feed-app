import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { NavRoute, ProfileTab } from '../types/instagram';
import type { SettingsSectionId } from './SettingsContext';

export type ActivityFilter = 'all' | 'follows' | 'replies' | 'reposts' | 'mentions' | 'likes';

export type InfoTopic =
  | 'about'
  | 'founder'
  | 'help'
  | 'privacy'
  | 'terms'
  | 'storage'
  | 'verified';

export type ParsedRoute =
  | { page: 'home'; tab: string }
  | { page: 'explore'; query: string }
  | { page: 'activity'; filter: ActivityFilter }
  | { page: 'chat'; threadId?: string; section: 'inbox' | 'requests' | 'hidden' }
  | { page: 'create'; mode: 'post' | 'story'; quotedPostId?: string; songSlug?: string; locationName?: string }
  | { page: 'reels'; create?: boolean }
  | { page: 'post'; postId: string }
  | { page: 'audio'; slug: string }
  | { page: 'location'; slug: string }
  | { page: 'insights'; postId?: string }
  | { page: 'drafts' }
  | { page: 'saved' }
  | { page: 'likes' }
  | { page: 'closeFriends' }
  | { page: 'spaces'; spaceId?: string; create?: boolean }
  | { page: 'communities'; communityId?: string }
  | { page: 'info'; topic: InfoTopic }
  | { page: 'getVerified' }
  | { page: 'authHandoff' }
  | { page: 'authCallback' }
  | { page: 'settings'; section?: SettingsSectionId }
  | {
      page: 'profile';
      username?: string;
      userId?: string;
      tab: ProfileTab;
      sub?: 'edit' | 'qr' | 'followers' | 'following';
    }
  | { page: 'auth'; mode: 'login' | 'signup' | 'forgot' };

const SETTINGS_SECTIONS: SettingsSectionId[] = [
  'account',
  'time',
  'invite',
  'notifications',
  'archive',
  'privacy',
  'feeds',
  'status',
  'sharing',
  'more',
  'links',
  'help',
  'about',
  'appearance',
  'drafts',
  'data',
];

const ACTIVITY_FILTERS: ActivityFilter[] = [
  'all',
  'follows',
  'replies',
  'reposts',
  'mentions',
  'likes',
];

const PROFILE_TABS: ProfileTab[] = ['posts', 'replies', 'media', 'reposts', 'likes', 'saved'];

export function parseAppUrl(pathname: string, search: string): ParsedRoute {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search || '');
  const parts = cleanPath.split('/').filter(Boolean).map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });

  if (parts.length === 0) return { page: 'home', tab: 'for_you' };

  const [first, second, third] = parts;
  const firstLow = first.toLowerCase();

  if (firstLow === 'login' || firstLow === 'signin') return { page: 'auth', mode: 'login' };
  if (firstLow === 'signup' || firstLow === 'register') return { page: 'auth', mode: 'signup' };
  if (firstLow === 'forgot-password' || firstLow === 'forgot') return { page: 'auth', mode: 'forgot' };

  if (firstLow === 'following') return { page: 'home', tab: 'following' };
  if (firstLow === 'ghost') return { page: 'home', tab: 'ghost' };
  if (firstLow === 'feed' && second) return { page: 'home', tab: second };

  if (firstLow === 'search' || firstLow === 'explore') {
    return { page: 'explore', query: params.get('q') ?? (second ? decodeURIComponent(second) : '') };
  }

  if (firstLow === 'activity' || firstLow === 'notifications') {
    const fl = (second ?? 'all').toLowerCase() as ActivityFilter;
    return { page: 'activity', filter: ACTIVITY_FILTERS.includes(fl) ? fl : 'all' };
  }

  if (firstLow === 'chat' || firstLow === 'messages' || firstLow === 'inbox') {
    if (!second) return { page: 'chat', section: 'inbox' };
    if (second.toLowerCase() === 'requests') return { page: 'chat', section: 'requests' };
    if (second.toLowerCase() === 'hidden') return { page: 'chat', section: 'hidden' };
    return { page: 'chat', threadId: second, section: 'inbox' };
  }

  if (firstLow === 'reels') return { page: 'reels', create: second?.toLowerCase() === 'create' };

  if (firstLow === 'create' || firstLow === 'compose') {
    const mode = second?.toLowerCase() === 'story' ? 'story' : 'post';
    return {
      page: 'create',
      mode,
      quotedPostId: params.get('quote') || undefined,
      songSlug: params.get('song') || undefined,
      locationName: params.get('location') || undefined,
    };
  }

  if (firstLow === 'audio' && second) return { page: 'audio', slug: second };
  if (firstLow === 'location' && second) return { page: 'location', slug: second };
  if (firstLow === 'post' && second) return { page: 'post', postId: second };
  if (firstLow === 'insights') return { page: 'insights', postId: second || undefined };
  if (firstLow === 'drafts') return { page: 'drafts' };
  if (firstLow === 'saved' || firstLow === 'bookmarks') return { page: 'saved' };
  if (firstLow === 'likes') return { page: 'likes' };
  if (firstLow === 'close-friends') return { page: 'closeFriends' };
  if (firstLow === 'spaces' || firstLow === 'live-spaces' || firstLow === 'live') {
    return {
      page: 'spaces',
      spaceId: second || undefined,
      create: params.get('create') === '1' || second?.toLowerCase() === 'new',
    };
  }
  if (firstLow === 'communities' || firstLow === 'community') {
    return {
      page: 'communities',
      communityId: second || undefined,
    };
  }

  if (firstLow === 'about') return { page: 'info', topic: 'about' };
  if (firstLow === 'founder') return { page: 'info', topic: 'founder' };
  if (firstLow === 'help' || firstLow === 'support' || firstLow === 'faq') {
    return { page: 'info', topic: 'help' };
  }
  if (firstLow === 'privacy' || firstLow === 'privacy-policy') {
    return { page: 'info', topic: 'privacy' };
  }
  if (firstLow === 'terms' || firstLow === 'terms-of-use' || firstLow === 'tos') {
    return { page: 'info', topic: 'terms' };
  }
  if (firstLow === 'storage' || firstLow === 'media-storage') {
    return { page: 'info', topic: 'storage' };
  }
  if (firstLow === 'auth-handoff') return { page: 'authHandoff' };
  if (firstLow === 'auth-callback') return { page: 'authCallback' };
  if (firstLow === 'get-verified' || firstLow === 'claim-badge' || firstLow === 'verify-account') {
    return { page: 'getVerified' };
  }
  if (firstLow === 'verified') return { page: 'info', topic: 'verified' };

  if (firstLow === 'settings') {
    if (!second) return { page: 'settings', section: undefined };
    const sl = second.toLowerCase();
    if (sl === 'data') return { page: 'settings', section: 'account' };
    if (sl === 'appearance') return { page: 'settings', section: 'more' };
    if (sl === 'drafts') return { page: 'settings', section: 'archive' };
    if (sl === 'reply-approvals' || sl === 'muted' || sl === 'blocked' || sl === 'hidden-words') {
      return { page: 'settings', section: 'privacy' };
    }
    if (sl === 'content' || sl === 'content-preferences') {
      return { page: 'settings', section: 'feeds' };
    }
    if (sl === 'supervision') return { page: 'settings', section: 'time' };
    if (SETTINGS_SECTIONS.includes(sl as SettingsSectionId)) {
      return { page: 'settings', section: sl as SettingsSectionId };
    }
    return { page: 'settings', section: undefined };
  }

  if (first.startsWith('@') && first.length > 1) {
    const username = first.slice(1);
    const subLow = (second ?? 'posts').toLowerCase();
    if (subLow === 'edit' || subLow === 'qr' || subLow === 'followers' || subLow === 'following') {
      return { page: 'profile', username, tab: 'posts', sub: subLow };
    }
    const tab = PROFILE_TABS.includes(subLow as ProfileTab) ? (subLow as ProfileTab) : 'posts';
    return { page: 'profile', username, tab };
  }

  if (firstLow === 'profile' && second) {
    const subLow = (third ?? 'posts').toLowerCase();
    if (subLow === 'edit' || subLow === 'qr' || subLow === 'followers' || subLow === 'following') {
      return { page: 'profile', userId: second, tab: 'posts', sub: subLow };
    }
    const tab = PROFILE_TABS.includes(subLow as ProfileTab) ? (subLow as ProfileTab) : 'posts';
    return { page: 'profile', userId: second, tab };
  }

  return { page: 'home', tab: 'for_you' };
}

export function navRouteToPath(route: NavRoute, currentUsername?: string): string {
  switch (route) {
    case 'explore':
      return '/search';
    case 'activity':
      return '/activity';
    case 'messages':
      return '/chat';
    case 'settings':
      return '/settings';
    case 'profile':
      return currentUsername ? `/@${currentUsername}` : '/';
    default:
      return '/';
  }
}

interface RouterContextValue {
  pathname: string;
  search: string;
  parsed: ParsedRoute;
  canGoBack: boolean;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  goBack: (fallback?: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loc, setLoc] = useState<{ pathname: string; search: string }>(() => ({
    pathname: typeof window !== 'undefined' ? window.location.pathname : '/',
    search: typeof window !== 'undefined' ? window.location.search : '',
  }));
  const [depth, setDepth] = useState(0);

  useEffect(() => {
    const onPop = () => {
      setLoc({ pathname: window.location.pathname, search: window.location.search });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    const url = new URL(to, window.location.origin);
    const nextPath = url.pathname;
    const nextSearch = url.search;
    if (nextPath === window.location.pathname && nextSearch === window.location.search) {
      return;
    }
    if (opts?.replace) {
      window.history.replaceState({}, '', nextPath + nextSearch + url.hash);
    } else {
      window.history.pushState({}, '', nextPath + nextSearch + url.hash);
      setDepth((d) => d + 1);
    }
    setLoc({ pathname: nextPath, search: nextSearch });
    if (!nextPath.startsWith('/chat/')) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const goBack = useCallback(
    (fallback = '/') => {
      if (depth > 0 && window.history.length > 1) {
        setDepth((d) => Math.max(0, d - 1));
        window.history.back();
      } else {
        navigate(fallback, { replace: true });
      }
    },
    [depth, navigate]
  );

  const parsed = useMemo(() => parseAppUrl(loc.pathname, loc.search), [loc.pathname, loc.search]);

  const value = useMemo<RouterContextValue>(
    () => ({
      pathname: loc.pathname,
      search: loc.search,
      parsed,
      canGoBack: depth > 0,
      navigate,
      goBack,
    }),
    [loc.pathname, loc.search, parsed, depth, navigate, goBack]
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
};

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
}

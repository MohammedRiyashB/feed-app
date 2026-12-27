import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Post, User } from '../types/instagram';
import { useInstagram } from './InstagramContext';
import { useRouter } from './RouterContext';

export type FeedDensity = 'comfortable' | 'compact';
export type TextScale = 'sm' | 'md' | 'lg';
export type AccentTheme = 'mono' | 'blue' | 'emerald' | 'violet' | 'rose';
export type FollowingSort = 'recent' | 'top';
export type ReplyApprovalMode = 'off' | 'non_followers' | 'everyone';
export type MentionsPolicy = 'everyone' | 'following' | 'none';
export type SensitiveContentLevel = 'less' | 'standard' | 'more';
export type MediaUploadQuality = 'high' | 'standard';
export type ShareLinkStyle = 'short' | 'full';
export type SettingsSectionId =
  | 'account'
  | 'time'
  | 'invite'
  | 'notifications'
  | 'archive'
  | 'privacy'
  | 'feeds'
  | 'status'
  | 'sharing'
  | 'more'
  | 'links'
  | 'help'
  | 'about'
  | 'appearance'
  | 'drafts'
  | 'data';

export interface CustomFeed {
  id: string;
  name: string;
  keywords: string[];
  usernames: string[];
  pinned: boolean;
  createdAtMs: number;
}

export interface ProfileLink {
  id: string;
  title: string;
  url: string;
}

export interface PostDraft {
  id: string;
  caption: string;
  topic: string;
  isGhost: boolean;
  pollOptions: string[];
  updatedAtMs: number;
}

export interface NotificationPrefs {
  pauseAll: boolean;
  likes: boolean;
  replies: boolean;
  reposts: boolean;
  follows: boolean;
  mentions: boolean;
  messages: boolean;
  quietInSleepMode: boolean;
}

export interface FeedSettings {
  density: FeedDensity;
  textScale: TextScale;
  accent: AccentTheme;
  reduceMotion: boolean;
  showStoriesOnHome: boolean;
  defaultFeed: string; // 'for_you' | 'following' | 'ghost' | customFeed.id
  followingSort: FollowingSort;
  hideLikeCounts: boolean;
  privateLikes: boolean;
  privateProfile: boolean;
  showActivityStatus: boolean;
  readReceipts: boolean;
  mentionsPolicy: MentionsPolicy;
  sensitiveContent: SensitiveContentLevel;
  autoBlurSpoilers: boolean;
  showGhostCountdown: boolean;
  replyApprovalMode: ReplyApprovalMode;
  approvedReplyIds: string[];
  ignoredReplyIds: string[];
  hiddenWords: string[];
  mutedUserIds: string[];
  blockedUserIds: string[];
  hiddenPostIds: string[];
  profileLinks: ProfileLink[];
  profileInterests: string[];
  featuredLinkLabel: string;
  featuredLinkUrl: string;
  showFeedBadge: boolean;
  showRecentViews: boolean;
  customFeeds: CustomFeed[];
  drafts: PostDraft[];
  notificationPrefs: NotificationPrefs;
  dailyGoalMin: number; // 0 = off
  breakReminderMin: number; // 0 = off
  sleepModeEnabled: boolean;
  sleepStartHour: number; // 0..23
  sleepEndHour: number; // 0..23
  shareLinkStyle: ShareLinkStyle;
  allowRepostsQuotes: boolean;
  fediverseEnabled: boolean;
  includeSongCreditsOnShare: boolean;
  dataSaver: boolean;
  mediaUploadQuality: MediaUploadQuality;
}

export const DEFAULT_SETTINGS: FeedSettings = {
  density: 'comfortable',
  textScale: 'md',
  accent: 'mono',
  reduceMotion: false,
  showStoriesOnHome: true,
  defaultFeed: 'for_you',
  followingSort: 'recent',
  hideLikeCounts: false,
  privateLikes: false,
  privateProfile: false,
  showActivityStatus: true,
  readReceipts: true,
  mentionsPolicy: 'everyone',
  sensitiveContent: 'standard',
  autoBlurSpoilers: true,
  showGhostCountdown: true,
  replyApprovalMode: 'off',
  approvedReplyIds: [],
  ignoredReplyIds: [],
  hiddenWords: [],
  mutedUserIds: [],
  blockedUserIds: [],
  hiddenPostIds: [],
  profileLinks: [],
  profileInterests: [],
  featuredLinkLabel: '',
  featuredLinkUrl: '',
  showFeedBadge: true,
  showRecentViews: true,
  customFeeds: [],
  drafts: [],
  notificationPrefs: {
    pauseAll: false,
    likes: true,
    replies: true,
    reposts: true,
    follows: true,
    mentions: true,
    messages: true,
    quietInSleepMode: true,
  },
  dailyGoalMin: 0,
  breakReminderMin: 0,
  sleepModeEnabled: false,
  sleepStartHour: 22,
  sleepEndHour: 7,
  shareLinkStyle: 'short',
  allowRepostsQuotes: true,
  fediverseEnabled: false,
  includeSongCreditsOnShare: true,
  dataSaver: false,
  mediaUploadQuality: 'high',
};

export function isInSleepHours(
  settings: Pick<FeedSettings, 'sleepModeEnabled' | 'sleepStartHour' | 'sleepEndHour'>,
  now = new Date()
): boolean {
  if (!settings.sleepModeEnabled) return false;
  const h = now.getHours();
  const start = settings.sleepStartHour;
  const end = settings.sleepEndHour;
  if (start === end) return true;
  if (start < end) return h >= start && h < end;
  return h >= start || h < end;
}

export const GHOST_TTL_MS = 24 * 60 * 60 * 1000;

export function isGhostPost(post: Pick<Post, 'topic' | 'caption'>): boolean {
  const topic = (post.topic ?? '').trim().toLowerCase();
  if (topic === 'ghost' || topic === 'ghost post') return true;
  return /(^|\s)#ghost\b/i.test(post.caption);
}

export function isGhostExpired(post: Pick<Post, 'topic' | 'caption' | 'timestampMs'>, nowMs = Date.now()): boolean {
  if (!isGhostPost(post)) return false;
  return nowMs - post.timestampMs >= GHOST_TTL_MS;
}

export function formatGhostRemaining(timestampMs: number, nowMs = Date.now()): string {
  const left = GHOST_TTL_MS - (nowMs - timestampMs);
  if (left <= 0) return 'Expired';
  const hrs = Math.floor(left / (60 * 60 * 1000));
  if (hrs >= 1) return `${hrs}h left`;
  const mins = Math.max(1, Math.floor(left / (60 * 1000)));
  return `${mins}m left`;
}

export function matchesCustomFeed(
  feed: CustomFeed,
  post: Post,
  author: User | undefined
): boolean {
  const kws = feed.keywords.map((k) => k.trim().toLowerCase().replace(/^#/, '')).filter(Boolean);
  const handles = feed.usernames.map((u) => u.trim().toLowerCase().replace(/^@/, '')).filter(Boolean);
  if (kws.length === 0 && handles.length === 0) return false;
  if (handles.length > 0 && author && handles.includes(author.username.toLowerCase())) {
    return true;
  }
  if (kws.length > 0) {
    const haystack = `${post.caption} ${post.topic ?? ''} ${post.category}`.toLowerCase();
    return kws.some((kw) => haystack.includes(kw));
  }
  return false;
}

export function containsHiddenWord(text: string, hiddenWords: string[]): boolean {
  if (!text || hiddenWords.length === 0) return false;
  const low = text.toLowerCase();
  return hiddenWords.some((w) => {
    const clean = w.trim().toLowerCase();
    return clean.length > 0 && low.includes(clean);
  });
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function storageKey(uid: string): string {
  return `feed_settings_v1_${uid}`;
}

function usageKey(uid: string): string {
  return `feed_usage_v1_${uid}_${todayKey()}`;
}

function readSettings(uid: string): FeedSettings {
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<FeedSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      notificationPrefs: {
        ...DEFAULT_SETTINGS.notificationPrefs,
        ...(parsed.notificationPrefs ?? {}),
      },
      approvedReplyIds: Array.isArray(parsed.approvedReplyIds) ? parsed.approvedReplyIds : [],
      ignoredReplyIds: Array.isArray(parsed.ignoredReplyIds) ? parsed.ignoredReplyIds : [],
      hiddenWords: Array.isArray(parsed.hiddenWords) ? parsed.hiddenWords : [],
      mutedUserIds: Array.isArray(parsed.mutedUserIds) ? parsed.mutedUserIds : [],
      blockedUserIds: Array.isArray(parsed.blockedUserIds) ? parsed.blockedUserIds : [],
      hiddenPostIds: Array.isArray(parsed.hiddenPostIds) ? parsed.hiddenPostIds : [],
      profileLinks: Array.isArray(parsed.profileLinks) ? parsed.profileLinks : [],
      profileInterests: Array.isArray(parsed.profileInterests) ? parsed.profileInterests : [],
      customFeeds: Array.isArray(parsed.customFeeds) ? parsed.customFeeds : [],
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export type ThreadsModalState =
  | { type: 'none' }
  | { type: 'insights'; postId?: string }
  | { type: 'drafts' }
  | { type: 'customFeed'; feedId?: string };

interface SettingsContextValue {
  settings: FeedSettings;
  settingsSection: SettingsSectionId;
  setSettingsSection: (s: SettingsSectionId) => void;
  threadsModal: ThreadsModalState;
  setThreadsModal: (m: ThreadsModalState) => void;
  pendingDraftToLoad: PostDraft | null;
  consumePendingDraft: () => void;
  requestLoadDraft: (draft: PostDraft) => void;
  updateSettings: (patch: Partial<FeedSettings>) => void;
  updateNotificationPrefs: (patch: Partial<NotificationPrefs>) => void;
  addHiddenWord: (word: string) => void;
  removeHiddenWord: (word: string) => void;
  toggleMuteUser: (userId: string) => void;
  toggleBlockUser: (userId: string) => void;
  hidePost: (postId: string) => void;
  unhidePost: (postId: string) => void;
  approveReply: (replyId: string) => void;
  ignoreReply: (replyId: string) => void;
  addProfileLink: (title: string, url: string) => void;
  removeProfileLink: (id: string) => void;
  moveProfileLink: (id: string, dir: 'up' | 'down') => void;
  saveCustomFeed: (feed: Omit<CustomFeed, 'id' | 'createdAtMs'>, existingId?: string) => CustomFeed;
  deleteCustomFeed: (id: string) => void;
  togglePinCustomFeed: (id: string) => void;
  saveDraft: (draft: Omit<PostDraft, 'id' | 'updatedAtMs'>, existingId?: string) => PostDraft;
  deleteDraft: (id: string) => void;
  resetLocalSettings: () => void;
  exportUserDataJson: () => void;
  isPostHiddenForMe: (post: Post, author: User | undefined) => boolean;
  isReplyPendingApproval: (replyId: string, replyAuthorId: string, postAuthorId: string) => boolean;
  todaySeconds: number;
  breakDue: boolean;
  snoozeBreak: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authUser, currentUser, db, showToast } = useInstagram();
  const { navigate } = useRouter();
  const uid = authUser?.uid ?? currentUser.id ?? 'anon';

  const [settingsState, setSettingsState] = useState<{ uid: string; data: FeedSettings }>(() => ({
    uid,
    data: typeof window !== 'undefined' ? readSettings(uid) : DEFAULT_SETTINGS,
  }));
  const settings = settingsState.uid === uid ? settingsState.data : readSettings(uid);

  const [settingsSection, setSettingsSection] = useState<SettingsSectionId>('account');
  const [threadsModal, setThreadsModal] = useState<ThreadsModalState>({ type: 'none' });
  const [pendingDraftToLoad, setPendingDraftToLoad] = useState<PostDraft | null>(null);

  // Sync loaded settings whenever authenticated user changes
  useEffect(() => {
    setSettingsState({ uid, data: readSettings(uid) });
  }, [uid]);

  // Apply dynamic visual design tokens to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-density', settings.density);
    root.setAttribute('data-text-scale', settings.textScale);
    root.setAttribute('data-accent', settings.accent);
    root.setAttribute('data-reduce-motion', String(settings.reduceMotion));
  }, [settings.density, settings.textScale, settings.accent, settings.reduceMotion]);

  // Persist changes per user
  const commit = useCallback(
    (updater: (prev: FeedSettings) => FeedSettings) => {
      setSettingsState((prev) => {
        const base = prev.uid === uid ? prev.data : readSettings(uid);
        const next = updater(base);
        try {
          window.localStorage.setItem(storageKey(uid), JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return { uid, data: next };
      });
    },
    [uid]
  );

  // Live daily active time tracker (ticks every 10s while visible)
  const [usageState, setUsageState] = useState<{ uid: string; day: string; seconds: number }>(() => {
    let initial = 0;
    try {
      const saved = window.localStorage.getItem(usageKey(uid));
      if (saved) initial = Math.max(0, Number(saved) || 0);
    } catch {
      initial = 0;
    }
    return { uid, day: todayKey(), seconds: initial };
  });
  const [snoozedUntilSec, setSnoozedUntilSec] = useState<number>(0);
  const lastTickRef = useRef<number>(Date.now());

  useEffect(() => {
    lastTickRef.current = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const elapsed = Math.min(20, Math.max(0, Math.round((now - lastTickRef.current) / 1000)));
      lastTickRef.current = now;
      if (document.visibilityState !== 'visible' || !authUser) return;
      const day = todayKey();
      setUsageState((prev) => {
        const base = prev.uid === uid && prev.day === day ? prev.seconds : 0;
        const next = base + elapsed;
        try {
          window.localStorage.setItem(usageKey(uid), String(next));
        } catch {
          // ignore
        }
        return { uid, day, seconds: next };
      });
    }, 10_000);
    return () => window.clearInterval(id);
  }, [uid, authUser]);

  const todaySeconds = usageState.uid === uid && usageState.day === todayKey() ? usageState.seconds : 0;
  const breakThresholdSec = settings.breakReminderMin > 0 ? settings.breakReminderMin * 60 : 0;
  const breakDue =
    Boolean(authUser) &&
    breakThresholdSec > 0 &&
    todaySeconds >= breakThresholdSec &&
    todaySeconds >= snoozedUntilSec;

  const snoozeBreak = useCallback(() => {
    setSnoozedUntilSec(todaySeconds + Math.max(300, (settings.breakReminderMin || 15) * 60));
  }, [todaySeconds, settings.breakReminderMin]);

  const updateSettings = useCallback(
    (patch: Partial<FeedSettings>) => {
      commit((prev) => ({ ...prev, ...patch }));
    },
    [commit]
  );

  const updateNotificationPrefs = useCallback(
    (patch: Partial<NotificationPrefs>) => {
      commit((prev) => ({
        ...prev,
        notificationPrefs: { ...prev.notificationPrefs, ...patch },
      }));
    },
    [commit]
  );

  const addHiddenWord = useCallback(
    (word: string) => {
      const clean = word.trim().toLowerCase();
      if (!clean) return;
      commit((prev) =>
        prev.hiddenWords.includes(clean)
          ? prev
          : { ...prev, hiddenWords: [...prev.hiddenWords, clean].slice(0, 100) }
      );
      showToast(`Hiding "${clean}"`);
    },
    [commit, showToast]
  );

  const removeHiddenWord = useCallback(
    (word: string) => {
      commit((prev) => ({ ...prev, hiddenWords: prev.hiddenWords.filter((w) => w !== word) }));
    },
    [commit]
  );

  const toggleMuteUser = useCallback(
    (userId: string) => {
      commit((prev) => {
        const exists = prev.mutedUserIds.includes(userId);
        showToast(exists ? 'Account unmuted' : 'Account muted');
        return {
          ...prev,
          mutedUserIds: exists
            ? prev.mutedUserIds.filter((id) => id !== userId)
            : [...prev.mutedUserIds, userId],
        };
      });
    },
    [commit, showToast]
  );

  const toggleBlockUser = useCallback(
    (userId: string) => {
      commit((prev) => {
        const exists = prev.blockedUserIds.includes(userId);
        showToast(exists ? 'Account unblocked' : 'Account blocked locally');
        return {
          ...prev,
          blockedUserIds: exists
            ? prev.blockedUserIds.filter((id) => id !== userId)
            : [...prev.blockedUserIds, userId],
        };
      });
    },
    [commit, showToast]
  );

  const hidePost = useCallback(
    (postId: string) => {
      commit((prev) =>
        prev.hiddenPostIds.includes(postId)
          ? prev
          : { ...prev, hiddenPostIds: [...prev.hiddenPostIds, postId].slice(-300) }
      );
      showToast('Post hidden — unhide anytime in Settings');
    },
    [commit, showToast]
  );

  const unhidePost = useCallback(
    (postId: string) => {
      commit((prev) => ({ ...prev, hiddenPostIds: prev.hiddenPostIds.filter((id) => id !== postId) }));
      showToast('Post restored');
    },
    [commit, showToast]
  );

  const approveReply = useCallback(
    (replyId: string) => {
      commit((prev) => ({
        ...prev,
        approvedReplyIds: Array.from(new Set([...prev.approvedReplyIds, replyId])),
        ignoredReplyIds: prev.ignoredReplyIds.filter((id) => id !== replyId),
      }));
      showToast('Reply approved');
    },
    [commit, showToast]
  );

  const ignoreReply = useCallback(
    (replyId: string) => {
      commit((prev) => ({
        ...prev,
        ignoredReplyIds: Array.from(new Set([...prev.ignoredReplyIds, replyId])),
        approvedReplyIds: prev.approvedReplyIds.filter((id) => id !== replyId),
      }));
      showToast('Reply hidden');
    },
    [commit, showToast]
  );

  const addProfileLink = useCallback(
    (title: string, url: string) => {
      const cleanUrl = url.trim();
      if (!cleanUrl) return;
      const normalizedUrl = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`;
      const cleanTitle = (title.trim() || normalizedUrl.replace(/^https?:\/\/(www\.)?/i, '')).slice(0, 40);
      commit((prev) => {
        if (prev.profileLinks.length >= 4) {
          showToast('Up to 4 profile links allowed');
          return prev;
        }
        return {
          ...prev,
          profileLinks: [
            ...prev.profileLinks,
            { id: `lnk_${Date.now().toString(36)}`, title: cleanTitle, url: normalizedUrl },
          ],
        };
      });
      showToast('Link added');
    },
    [commit, showToast]
  );

  const removeProfileLink = useCallback(
    (id: string) => {
      commit((prev) => ({ ...prev, profileLinks: prev.profileLinks.filter((l) => l.id !== id) }));
    },
    [commit]
  );

  const moveProfileLink = useCallback(
    (id: string, dir: 'up' | 'down') => {
      commit((prev) => {
        const idx = prev.profileLinks.findIndex((l) => l.id === id);
        if (idx === -1) return prev;
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= prev.profileLinks.length) return prev;
        const next = [...prev.profileLinks];
        const tmp = next[idx];
        next[idx] = next[swapIdx];
        next[swapIdx] = tmp;
        return { ...prev, profileLinks: next };
      });
    },
    [commit]
  );

  const saveCustomFeed = useCallback(
    (feed: Omit<CustomFeed, 'id' | 'createdAtMs'>, existingId?: string): CustomFeed => {
      const cleanName = feed.name.trim().slice(0, 28) || 'Custom feed';
      const item: CustomFeed = {
        id: existingId ?? `cf_${Date.now().toString(36)}`,
        name: cleanName,
        keywords: feed.keywords.map((k) => k.trim()).filter(Boolean).slice(0, 12),
        usernames: feed.usernames.map((u) => u.trim().replace(/^@/, '')).filter(Boolean).slice(0, 12),
        pinned: feed.pinned,
        createdAtMs: Date.now(),
      };
      commit((prev) => {
        const exists = prev.customFeeds.some((f) => f.id === item.id);
        return {
          ...prev,
          customFeeds: exists
            ? prev.customFeeds.map((f) => (f.id === item.id ? item : f))
            : [...prev.customFeeds, item].slice(0, 10),
        };
      });
      showToast(existingId ? 'Custom feed updated' : `Created "${cleanName}" feed`);
      return item;
    },
    [commit, showToast]
  );

  const deleteCustomFeed = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        customFeeds: prev.customFeeds.filter((f) => f.id !== id),
        defaultFeed: prev.defaultFeed === id ? 'for_you' : prev.defaultFeed,
      }));
      showToast('Custom feed deleted');
    },
    [commit, showToast]
  );

  const togglePinCustomFeed = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        customFeeds: prev.customFeeds.map((f) => (f.id === id ? { ...f, pinned: !f.pinned } : f)),
      }));
    },
    [commit]
  );

  const saveDraft = useCallback(
    (draft: Omit<PostDraft, 'id' | 'updatedAtMs'>, existingId?: string): PostDraft => {
      const item: PostDraft = {
        id: existingId ?? `dr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        caption: draft.caption.slice(0, 2200),
        topic: draft.topic.slice(0, 32),
        isGhost: draft.isGhost,
        pollOptions: draft.pollOptions.slice(0, 4),
        updatedAtMs: Date.now(),
      };
      commit((prev) => {
        const filtered = prev.drafts.filter((d) => d.id !== item.id);
        return { ...prev, drafts: [item, ...filtered].slice(0, 30) };
      });
      showToast('Draft saved');
      return item;
    },
    [commit, showToast]
  );

  const deleteDraft = useCallback(
    (id: string) => {
      commit((prev) => ({ ...prev, drafts: prev.drafts.filter((d) => d.id !== id) }));
      showToast('Draft deleted');
    },
    [commit, showToast]
  );

  const requestLoadDraft = useCallback(
    (draft: PostDraft) => {
      setPendingDraftToLoad(draft);
      setThreadsModal({ type: 'none' });
      navigate('/create');
    },
    [navigate]
  );

  const consumePendingDraft = useCallback(() => {
    setPendingDraftToLoad(null);
  }, []);

  const resetLocalSettings = useCallback(() => {
    commit(() => DEFAULT_SETTINGS);
    showToast('Preferences reset to defaults');
  }, [commit, showToast]);

  const exportUserDataJson = useCallback(() => {
    const myPosts = db.posts.filter((p) => p.userId === currentUser.id);
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'Feed',
      profile: {
        id: currentUser.id,
        username: currentUser.username,
        fullName: currentUser.fullName,
        bio: currentUser.bio,
        category: currentUser.category,
        website: currentUser.website,
        followersCount: currentUser.followersCount,
        followingCount: currentUser.followingIds.length,
        links: settings.profileLinks,
        interests: settings.profileInterests,
      },
      posts: myPosts.map((p) => ({
        id: p.id,
        caption: p.caption,
        topic: p.topic,
        createdAt: p.createdAt,
        timestampMs: p.timestampMs,
        likes: p.likedByIds.length,
        replies: p.comments.length,
        reposts: p.repostedByIds.length,
      })),
      drafts: settings.drafts,
      customFeeds: settings.customFeeds,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `feed-backup-${currentUser.username}-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded');
  }, [db.posts, currentUser, settings, showToast]);

  const isPostHiddenForMe = useCallback(
    (post: Post, author: User | undefined): boolean => {
      if (settings.hiddenPostIds.includes(post.id)) return true;
      if (post.userId !== currentUser.id) {
        if (settings.mutedUserIds.includes(post.userId)) return true;
        if (settings.blockedUserIds.includes(post.userId)) return true;
        if (containsHiddenWord(post.caption, settings.hiddenWords)) return true;
        if (post.topic && containsHiddenWord(post.topic, settings.hiddenWords)) return true;
      }
      if (author && author.id !== currentUser.id && settings.blockedUserIds.includes(author.id)) {
        return true;
      }
      return false;
    },
    [settings.hiddenPostIds, settings.mutedUserIds, settings.blockedUserIds, settings.hiddenWords, currentUser.id]
  );

  const isReplyPendingApproval = useCallback(
    (replyId: string, replyAuthorId: string, postAuthorId: string): boolean => {
      if (postAuthorId !== currentUser.id) return false;
      if (replyAuthorId === currentUser.id) return false;
      if (settings.approvedReplyIds.includes(replyId)) return false;
      if (settings.ignoredReplyIds.includes(replyId)) return true;
      if (settings.replyApprovalMode === 'off') return false;
      if (settings.replyApprovalMode === 'everyone') return true;
      return !currentUser.followingIds.includes(replyAuthorId);
    },
    [settings.approvedReplyIds, settings.ignoredReplyIds, settings.replyApprovalMode, currentUser.id, currentUser.followingIds]
  );

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      settingsSection,
      setSettingsSection,
      threadsModal,
      setThreadsModal,
      pendingDraftToLoad,
      consumePendingDraft,
      requestLoadDraft,
      updateSettings,
      updateNotificationPrefs,
      addHiddenWord,
      removeHiddenWord,
      toggleMuteUser,
      toggleBlockUser,
      hidePost,
      unhidePost,
      approveReply,
      ignoreReply,
      addProfileLink,
      removeProfileLink,
      moveProfileLink,
      saveCustomFeed,
      deleteCustomFeed,
      togglePinCustomFeed,
      saveDraft,
      deleteDraft,
      resetLocalSettings,
      exportUserDataJson,
      isPostHiddenForMe,
      isReplyPendingApproval,
      todaySeconds,
      breakDue,
      snoozeBreak,
    }),
    [
      settings,
      settingsSection,
      threadsModal,
      pendingDraftToLoad,
      consumePendingDraft,
      requestLoadDraft,
      updateSettings,
      updateNotificationPrefs,
      addHiddenWord,
      removeHiddenWord,
      toggleMuteUser,
      toggleBlockUser,
      hidePost,
      unhidePost,
      approveReply,
      ignoreReply,
      addProfileLink,
      removeProfileLink,
      moveProfileLink,
      saveCustomFeed,
      deleteCustomFeed,
      togglePinCustomFeed,
      saveDraft,
      deleteDraft,
      resetLocalSettings,
      exportUserDataJson,
      isPostHiddenForMe,
      isReplyPendingApproval,
      todaySeconds,
      breakDue,
      snoozeBreak,
    ]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signOut,
  updateProfile as updateFirebaseProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  addDoc,
  arrayUnion,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, firestoreDb, googleProvider } from '../firebase';
import { verifyAndConsumeAuthCallback } from '../services/authHandoff';
import { formatRelativeTime } from '../services/instagramApi';
import {
  encodeCallLog,
  getCallLogPreview,
  isSignalText,
  type CallLogEntry,
} from '../services/callSignaling';
import {
  decodeDmText,
  encodeTypingSignal,
  isMessageExpired,
  isTypingSignalText,
  parseTypingSignal,
} from '../services/chatFeatures';
import { isDmEncryptedText, isDmKeyControlText } from '../services/dmCrypto';
import { ensureAvatarDataUrlFits, getInitialsAvatarDataUrl } from '../services/mediaStorage';
import { loadFeedSnapshot, saveFeedSnapshot, warmMediaUrls } from '../services/feedCache';
import { formatCleanAltText } from '../services/musicService';
import type {
  AppDatabase,
  AspectChoice,
  ChatRequestPref,
  Comment,
  DirectMessage,
  DrawerPanel,
  MessageThread,
  NavRoute,
  NotificationItem,
  PhotoFilter,
  Post,
  PostMedia,
  ProfileTab,
  SavedCollection,
  StoryHighlight,
  StoryItem,
  ThemeMode,
  User,
} from '../types/instagram';

export interface CreatePostPayload {
  kind?: 'post' | 'carousel' | 'thread';
  images: string[];
  mediaType?: 'image' | 'video';
  aspect: AspectChoice;
  filter: PhotoFilter;
  brightness: number;
  contrast: number;
  saturate: number;
  caption: string;
  topic?: string;
  location: string;
  category: string;
  quotedPostId?: string;
  pollOptions?: string[];
  commentsDisabled: boolean;
}

export interface CreateStoryPayload {
  mediaSrc: string;
  caption: string;
  stickerText: string;
  filter: PhotoFilter;
  isCloseFriends: boolean;
  durationMs: number;
}

export type ActiveModal =
  | { type: 'none' }
  | { type: 'post'; postId: string }
  | { type: 'story'; userId: string; highlight?: StoryHighlight }
  | { type: 'create'; initialMode?: 'post' | 'story'; quotedPostId?: string }
  | { type: 'share'; postId: string }
  | { type: 'likes'; postId: string }
  | { type: 'followers'; userId: string; tab: 'followers' | 'following' }
  | { type: 'editProfile' }
  | { type: 'switchAccount' }
  | { type: 'newMessage' }
  | { type: 'suggestions' }
  | { type: 'noteEditor' }
  | { type: 'notifications' }
  | { type: 'profileQr'; userId: string }
  | { type: 'closeFriends' }
  | { type: 'createHighlight'; initialStoryId?: string };

export type AuthScreenMode = 'login' | 'signup' | 'forgot';

interface AuthActionResult {
  ok: boolean;
  error?: string;
  field?: 'email' | 'password' | 'username';
}

interface SignUpPayload {
  email: string;
  password: string;
  fullName: string;
  username: string;
}

interface InstagramContextValue {
  db: AppDatabase;
  currentUser: User;
  authUser: FirebaseUser | null;
  authReady: boolean;
  authScreenMode: AuthScreenMode;
  setAuthScreenMode: (m: AuthScreenMode) => void;
  openAuthGate: (mode?: AuthScreenMode) => void;
  authBannerUrl: string | null;
  dismissAuthBanner: () => void;
  route: NavRoute;
  setRoute: (r: NavRoute) => void;
  drawer: DrawerPanel;
  setDrawer: (d: DrawerPanel) => void;
  profileUserId: string;
  profileTab: ProfileTab;
  setProfileTab: (tab: ProfileTab) => void;
  openProfile: (userId: string, initialTab?: ProfileTab) => void;
  exploreTag: string | null;
  openExploreTag: (tag: string | null) => void;
  activeThreadId: string;
  activeThreadNonce: number;
  setActiveThreadId: (id: string) => void;
  modal: ActiveModal;
  setModal: (m: ActiveModal) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  typingThreadIds: Record<string, boolean>;

  getUser: (userId: string) => User | undefined;
  getUserByUsername: (username: string) => User | undefined;
  isFollowing: (targetId: string) => boolean;

  signInWithGoogle: (loginHint?: string) => Promise<FirebaseUser | null>;
  completeGoogleHandoff: (rawHash?: string, rawSearch?: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithEmail: (identifier: string, password: string) => Promise<AuthActionResult>;
  signUpWithEmail: (payload: SignUpPayload) => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  signOutAccount: () => Promise<void>;
  toggleTheme: () => void;
  toggleLikePost: (postId: string, forceLike?: boolean) => void;
  toggleRepost: (postId: string) => Promise<void>;
  votePoll: (postId: string, optionIndex: number) => Promise<void>;
  toggleSavePost: (postId: string, collectionId?: string) => void;
  createCollection: (name: string, initialPostId?: string) => void;
  addComment: (postId: string, text: string) => void;
  toggleLikeComment: (postId: string, commentId: string) => void;
  deleteComment: (commentId: string) => Promise<void>;
  deletePost: (postId: string) => void;
  updatePostCaption: (postId: string, nextCaption: string) => Promise<boolean>;
  pinnedPostId: string | null;
  togglePinPost: (postId: string) => void;
  closeFriendIds: string[];
  toggleCloseFriend: (userId: string) => void;
  createHighlight: (title: string, storyIds: string[]) => Promise<void>;
  deleteHighlight: (highlightId: string) => Promise<void>;
  sendTypingPulse: (recipientId: string, threadId: string, typing: boolean) => void;
  dmKeyControlDocs: { id: string; senderId: string; recipientId: string; threadId: string; text: string; createdAtMs: number }[];
  allHashtags: string[];
  claimFreeVerification: () => Promise<number>;
  verificationExpiresAtMs: number | null;
  deleteStory: (storyId: string) => void;
  toggleFollow: (targetUserId: string) => void;
  markStoryViewed: (storyId: string) => void;
  toggleLikeStory: (storyId: string) => void;
  replyToStory: (userId: string, text: string) => Promise<boolean>;
  createPost: (payload: CreatePostPayload) => Promise<string | undefined>;
  createStory: (payload: CreateStoryPayload) => Promise<void>;
  sendMessage: (
    threadId: string,
    content: { text?: string; imageSrc?: string; sharedPostId?: string; recipientId?: string }
  ) => Promise<boolean>;
  deleteMessage: (messageId: string) => Promise<boolean>;
  startOrOpenThread: (targetUserId: string) => string;
  toggleMessageReaction: (threadId: string, messageId: string, emoji: string) => Promise<void>;
  markThreadRead: (threadId: string) => void;
  createGroupChat: (payload: { name: string; memberIds: string[]; createdByLink: boolean }) => Promise<string | null>;
  joinGroupByLink: (groupId: string, inviteCode?: string) => Promise<boolean>;
  renameGroup: (groupThreadId: string, newName: string) => Promise<boolean>;
  addGroupMembers: (groupThreadId: string, memberIds: string[]) => Promise<boolean>;
  setThreadRequestState: (threadId: string, state: ChatRequestPref | 'clear') => Promise<void>;
  dmMuted: boolean;
  setDmMuted: (muted: boolean) => void;
  toggleDmMuted: () => void;
  markNotificationsRead: () => void;
  updateProfile: (
    updates: Partial<Pick<User, 'fullName' | 'username' | 'bio' | 'website' | 'category' | 'avatar'>>
  ) => Promise<void>;
  checkUsernameAvailability: (
    rawUsername: string
  ) => Promise<{ available: boolean; normalized: string; error?: string }>;
  updateNote: (noteText: string) => Promise<void>;
  addRecentSearch: (term: string) => void;
  removeRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;
  registerSignalHandler: (
    handler: (msg: { id: string; senderId: string; recipientId: string; text: string; createdAtMs: number }) => void
  ) => () => void;
  sendSignalDoc: (recipientId: string, text: string) => Promise<string | null>;
  deleteSignalDocs: (docIds: string[]) => Promise<void>;
  sendCallLog: (recipientId: string, entry: CallLogEntry) => Promise<void>;
}

const InstagramContext = createContext<InstagramContextValue | null>(null);

const RECENT_SEARCHES_KEY = 'feed_recent_searches_v1';
const THEME_KEY = 'feed_theme_v1';
const DM_MUTED_KEY = 'feed_dm_muted_v1';

function generateInviteCode(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < 12; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
const STORY_TTL_MS = 24 * 60 * 60 * 1000;

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]);

function mapAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: string }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Sorry, your password or email was incorrect. Please double-check and try again.';
    case 'auth/email-already-in-use':
      return 'Another account is already using that email address.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication → Sign-in method.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Please check your connection.';
    default:
      return err instanceof Error ? err.message : 'Unable to complete authentication right now.';
  }
}

function normalizeUsername(
  name: string | null | undefined,
  email: string | null | undefined,
  uid: string
): string {
  const base = (name || email?.split('@')[0] || `user_${uid.slice(0, 6)}`)
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '');
  return base.slice(0, 30) || `feed_${uid.slice(0, 6)}`;
}

function validateUsernameInput(raw: string): { normalized: string; error?: string } {
  const trimmed = raw.trim().toLowerCase().replace(/^@/, '');
  if (!trimmed) {
    return { normalized: '', error: 'Please choose a username.' };
  }
  if (/[^a-z0-9._]/.test(trimmed)) {
    return {
      normalized: trimmed.replace(/[^a-z0-9._]/g, '').slice(0, 30),
      error: 'Usernames can only use letters, numbers, periods, and underscores.',
    };
  }
  if (trimmed.length < 3) {
    return { normalized: trimmed, error: 'Username must be at least 3 characters.' };
  }
  if (trimmed.length > 30) {
    return { normalized: trimmed.slice(0, 30), error: 'Username must be 30 characters or fewer.' };
  }
  if (trimmed.startsWith('.') || trimmed.endsWith('.')) {
    return { normalized: trimmed, error: "Usernames can't start or end with a period." };
  }
  if (trimmed.includes('..')) {
    return { normalized: trimmed, error: "Usernames can't contain consecutive periods." };
  }
  return { normalized: trimmed };
}

async function isUsernameTakenOnServer(handle: string, excludeUid?: string): Promise<boolean> {
  const clean = handle.trim().toLowerCase();
  if (!clean) return false;

  // 1) Public atomic lock doc lookup (works even while signed out on /signup)
  try {
    const lockSnap = await getDocFromServer(doc(firestoreDb, 'usernames', clean));
    if (lockSnap.exists()) {
      const ownerUid = String(lockSnap.data()?.uid || '');
      if (ownerUid && ownerUid !== excludeUid) {
        return true;
      }
    }
  } catch {
    // Rules/offline fallback: continue to /users query when authenticated
  }

  // 2) Authenticated /users query catches legacy accounts created before /usernames docs
  if (auth.currentUser) {
    const snap = await getDocsFromServer(
      query(collection(firestoreDb, 'users'), where('username', '==', clean))
    );
    if (snap.docs.some((d) => d.id !== excludeUid)) {
      return true;
    }
  }
  return false;
}

async function claimUsernameLock(handle: string, uid: string): Promise<boolean> {
  const clean = handle.trim().toLowerCase();
  try {
    await setDoc(doc(firestoreDb, 'usernames', clean), {
      uid,
      createdAtMs: Math.floor(Date.now()),
    });
    return true;
  } catch (err) {
    // If lock already exists for someone else, report conflict clearly
    try {
      const existing = await getDocFromServer(doc(firestoreDb, 'usernames', clean));
      if (existing.exists() && String(existing.data()?.uid || '') !== uid) {
        return false;
      }
    } catch {
      // Rules not yet allowing /usernames writes or temporary offline error
    }
    console.warn('claimUsernameLock warning:', err);
    return true;
  }
}

async function pickUniqueUsernameOnServer(baseHandle: string, uid: string): Promise<string> {
  const cleanBase = baseHandle
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 26) || `feed_${uid.slice(0, 6)}`;

  const seed = cleanBase.length >= 3 ? cleanBase : `${cleanBase}_${uid.slice(0, 3).toLowerCase()}`;
  if (!(await isUsernameTakenOnServer(seed, uid))) {
    return seed;
  }
  for (let i = 2; i <= 9; i++) {
    const candidate = `${seed.slice(0, 27)}_${i}`;
    if (!(await isUsernameTakenOnServer(candidate, uid))) {
      return candidate;
    }
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const candidate = `${seed.slice(0, 25)}_${rand}`;
    if (!(await isUsernameTakenOnServer(candidate, uid))) {
      return candidate;
    }
  }
  return `u_${uid.slice(0, 10).toLowerCase()}`;
}

function canonicalThreadId(uidA: string, uidB: string): string {
  return uidA < uidB ? `thread_${uidA}_${uidB}` : `thread_${uidB}_${uidA}`;
}

function bucketForTimestamp(tsMs: number): NotificationItem['bucket'] {
  const ageHrs = (Date.now() - tsMs) / (60 * 60 * 1000);
  if (ageHrs < 24) return 'Today';
  if (ageHrs < 24 * 7) return 'This Week';
  return 'Earlier';
}

export const InstagramProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authScreenMode, setAuthScreenMode] = useState<AuthScreenMode>('login');
  const [authBannerUrl, setAuthBannerUrl] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  // Live Firestore collections (strictly real backend records — zero demo data)
  const [fsUsers, setFsUsers] = useState<User[]>([]);
  const [fsFollows, setFsFollows] = useState<{ followerId: string; targetId: string }[]>([]);
  const [fsPosts, setFsPosts] = useState<Post[]>([]);
  const [fsComments, setFsComments] = useState<(Comment & { likedByIds: string[] })[]>([]);
  const [fsLikes, setFsLikes] = useState<{ postId: string; ownerId: string }[]>([]);
  const [fsReposts, setFsReposts] = useState<{ postId: string; ownerId: string }[]>([]);
  const [fsPollVotes, setFsPollVotes] = useState<
    { postId: string; ownerId: string; optionIndex: number }[]
  >([]);
  const [fsSaves, setFsSaves] = useState<{ postId: string; ownerId: string }[]>([]);
  const [fsCollectionsMeta, setFsCollectionsMeta] = useState<
    { id: string; ownerId: string; name: string }[]
  >([]);
  const [fsCollectionItems, setFsCollectionItems] = useState<
    { collectionId: string; postId: string }[]
  >([]);
  const [fsStories, setFsStories] = useState<StoryItem[]>([]);
  const [fsStoryLikes, setFsStoryLikes] = useState<{ storyId: string; ownerId: string }[]>([]);
  const [fsStoryViews, setFsStoryViews] = useState<{ storyId: string; ownerId: string }[]>([]);
  const [fsMessages, setFsMessages] = useState<
    {
      id: string;
      threadId: string;
      senderId: string;
      recipientId: string;
      text?: string;
      imageSrc?: string;
      sharedPostId?: string;
      reaction?: string;
      seen?: boolean;
      createdAtMs: number;
    }[]
  >([]);
  const [fsGroups, setFsGroups] = useState<
    {
      id: string;
      name: string;
      adminId: string;
      memberIds: string[];
      inviteCode?: string;
      createdByLink: boolean;
      createdAtMs: number;
      updatedAtMs: number;
    }[]
  >([]);
  const [fsGroupMessages, setFsGroupMessages] = useState<
    Record<
      string,
      {
        id: string;
        senderId: string;
        text?: string;
        imageSrc?: string;
        sharedPostId?: string;
        reaction?: string;
        seenByIds?: string[];
        createdAtMs: number;
      }[]
    >
  >({});
  const [fsChatPrefs, setFsChatPrefs] = useState<Record<string, ChatRequestPref>>({});
  const [dmMuted, setDmMutedState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DM_MUTED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [fsNotifications, setFsNotifications] = useState<NotificationItem[]>([]);

  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_SEARCHES_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [route, setRouteState] = useState<NavRoute>('home');
  const [drawer, setDrawer] = useState<DrawerPanel>('none');
  const [profileUserId, setProfileUserId] = useState<string>('');
  const [profileTab, setProfileTab] = useState<ProfileTab>('posts');
  const [exploreTag, setExploreTag] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [activeThreadNonce, setActiveThreadNonce] = useState<number>(0);
  const [modal, setModal] = useState<ActiveModal>({ type: 'none' });
  const [toast, setToast] = useState<string | null>(null);
  const activeThreadIdRef = useRef(activeThreadId);
  const routeRef = useRef(route);
  const dmMutedRef = useRef(dmMuted);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const msgListenerPrimedRef = useRef(false);
  const processedSigIdsRef = useRef<Set<string>>(new Set());
  const signupGuardRef = useRef(false);
  const attachSessionRef = useRef<((user: FirebaseUser | null) => Promise<void>) | null>(null);
  const signalHandlerRef = useRef<
    ((msg: { id: string; senderId: string; recipientId: string; text: string; createdAtMs: number }) => void) | null
  >(null);
  const usersRef = useRef<User[]>([]);
  const groupSubMapRef = useRef<Map<string, Unsubscribe>>(new Map());
  useEffect(() => { activeThreadIdRef.current = activeThreadId; }, [activeThreadId]);
  useEffect(() => { routeRef.current = route; }, [route]);
  useEffect(() => { dmMutedRef.current = dmMuted; }, [dmMuted]);
  useEffect(() => { usersRef.current = fsUsers; }, [fsUsers]);
  const [typingThreadIds, setTypingThreadIds] = useState<Record<string, boolean>>({});
  const typingTimersRef = useRef<Map<string, number>>(new Map());
  const typingSentAtRef = useRef<Map<string, number>>(new Map());
  const [dmKeyControlDocs, setDmKeyControlDocs] = useState<
    { id: string; senderId: string; recipientId: string; threadId: string; text: string; createdAtMs: number }[]
  >([]);
  const [pinnedPostId, setPinnedPostId] = useState<string | null>(null);
  const [closeFriendIds, setCloseFriendIds] = useState<string[]>([]);
  const [userHighlights, setUserHighlights] = useState<StoryHighlight[]>([]);
  const [fsHighlightMeta, setFsHighlightMeta] = useState<
    { id: string; userId: string; title: string; createdAtMs: number }[]
  >([]);
  const [fsHighlightItems, setFsHighlightItems] = useState<
    {
      id: string;
      highlightId: string;
      userId: string;
      storyId: string;
      order: number;
      mediaSrc: string;
      caption?: string;
      stickerText?: string;
      filter?: PhotoFilter;
      isCloseFriends: boolean;
      durationMs: number;
      createdAtMs: number;
    }[]
  >([]);
  const [verificationExpiresAtMs, setVerificationExpiresAtMs] = useState<number | null>(null);
  const [clockMs, setClockMs] = useState<number>(() => Date.now());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#101010' : '#ffffff');
    }
    try {
      (window as { FeedAndroid?: { setTheme?: (t: string) => void } }).FeedAndroid?.setTheme?.(theme);
    } catch {
      // ignore if not in Android WebView
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const uid = authUser?.uid;
    if (!uid) {
      setPinnedPostId(null);
      setCloseFriendIds([]);
      setUserHighlights([]);
      setVerificationExpiresAtMs(null);
      return;
    }
    setVerificationExpiresAtMs(null); // Realtime Firestore user snapshot is the source of truth.
    try {
      setPinnedPostId(localStorage.getItem(`feed_pinned_post_v1:${uid}`) || null);
    } catch {
      setPinnedPostId(null);
    }
    try {
      const cfRaw = localStorage.getItem(`feed_close_friends_v1:${uid}`);
      setCloseFriendIds(cfRaw ? (JSON.parse(cfRaw) as string[]) : []);
    } catch {
      setCloseFriendIds([]);
    }
    try {
      const hlRaw = localStorage.getItem(`feed_highlights_v1:${uid}`);
      const localHighlights = hlRaw ? (JSON.parse(hlRaw) as StoryHighlight[]) : [];
      setUserHighlights(localHighlights);
      // Migrate legacy device-only Highlights to shared Firestore records. Each
      // media item has its own bounded document to stay under Firestore's limit.
      void Promise.all(localHighlights.map(async (highlight) => {
        const safeItems = (highlight.items || []).filter((story) =>
          typeof story.mediaSrc === 'string' && story.mediaSrc.length > 0 && story.mediaSrc.length <= 450000
        );
        if (!highlight.id || !highlight.title || safeItems.length === 0) return;
        const metaRef = doc(firestoreDb, 'highlights', highlight.id);
        const existingMeta = await getDocFromServer(metaRef).catch(() => null);
        if (!existingMeta?.exists()) {
          const createdAtMs = Date.now();
          await setDoc(metaRef, {
            userId: uid,
            title: highlight.title.slice(0, 28),
            createdAtMs,
            updatedAtMs: createdAtMs,
          });
        }
        await Promise.all(safeItems.map(async (story, order) => {
          const itemRef = doc(firestoreDb, 'highlightItems', `${highlight.id}_${story.id}`);
          const existingItem = await getDocFromServer(itemRef).catch(() => null);
          if (existingItem?.exists()) return;
          const createdAtMs = Number(story.createdAtMs) || Date.now();
          await setDoc(itemRef, {
            highlightId: highlight.id,
            userId: uid,
            storyId: story.id,
            order,
            mediaSrc: story.mediaSrc,
            ...(story.caption ? { caption: story.caption.slice(0, 300) } : {}),
            ...(story.stickerText ? { stickerText: story.stickerText.slice(0, 80) } : {}),
            filter: story.filter || 'normal',
            isCloseFriends: Boolean(story.isCloseFriends),
            durationMs: [5000, 10000, 15000, 30000].includes(Number(story.durationMs)) ? Number(story.durationMs) : 5000,
            createdAtMs,
          });
        }));
      })).catch((err) => console.warn('Legacy Highlight sync failed:', err));
    } catch {
      setUserHighlights([]);
    }

    const userRef = doc(firestoreDb, 'users', uid);
    const sendHeartbeat = (online: boolean) => {
      void updateDoc(userRef, {
        isOnline: online,
        updatedAtMs: Math.floor(Date.now()),
      }).catch(() => {});
    };

    const onVis = () => {
      sendHeartbeat(!document.hidden);
    };
    const onHide = () => {
      sendHeartbeat(false);
    };
    const hb = window.setInterval(() => {
      if (!document.hidden) sendHeartbeat(true);
      setClockMs(Date.now());
    }, 60_000);
    const expTick = window.setInterval(() => {
      setClockMs(Date.now());
    }, 15_000);

    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    return () => {
      window.clearInterval(hb);
      window.clearInterval(expTick);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
    };
  }, [authUser?.uid]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentSearches));
    } catch {
      // ignore storage errors
    }
  }, [recentSearches]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (modal.type !== 'none') setModal({ type: 'none' });
        else if (drawer !== 'none') setDrawer('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal.type, drawer]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.hostname === '127.0.0.1') {
      url.hostname = 'localhost';
      window.location.replace(url.toString());
    }
  }, []);

  // Firebase Auth & Real-Time Firestore Listeners
  useEffect(() => {
    let unsubs: Unsubscribe[] = [];

    const clearListeners = () => {
      unsubs.forEach((fn) => fn());
      unsubs = [];
      setFsUsers([]);
      setFsFollows([]);
      setFsPosts([]);
      setFsComments([]);
      setFsLikes([]);
      setFsReposts([]);
      setFsPollVotes([]);
      setFsSaves([]);
      setFsCollectionsMeta([]);
      setFsCollectionItems([]);
      setFsStories([]);
      setFsHighlightMeta([]);
      setFsHighlightItems([]);
      setFsStoryLikes([]);
      setFsStoryViews([]);
      setFsMessages([]);
      setDmKeyControlDocs([]);
      setTypingThreadIds({});
      typingTimersRef.current.forEach((t) => window.clearTimeout(t));
      typingTimersRef.current.clear();
      groupSubMapRef.current.forEach((fn) => fn());
      groupSubMapRef.current.clear();
      setFsGroups([]);
      setFsGroupMessages({});
      setFsChatPrefs({});
      seenMsgIdsRef.current.clear();
      processedSigIdsRef.current.clear();
      msgListenerPrimedRef.current = false;
      setFsNotifications([]);
    };

    const handleAuthSession = async (user: FirebaseUser | null) => {
      clearListeners();
      setAuthUser(user);
      setAuthReady(true);

      if (!user) {
        setProfileUserId('');
        setActiveThreadId('');
        return;
      }

      setAuthBannerUrl(null);
      setProfileUserId(user.uid);

      // 1) Instant warm hydration from IndexedDB (<5ms) so home feed, photos, messages appear immediately
      void loadFeedSnapshot(user.uid).then((snap) => {
        if (!snap || auth.currentUser?.uid !== user.uid) return;
        if (Array.isArray(snap.users) && snap.users.length) {
          setFsUsers((prev) => (prev.length ? prev : (snap.users as typeof prev)));
        }
        if (Array.isArray(snap.follows) && snap.follows.length) {
          setFsFollows((prev) => (prev.length ? prev : (snap.follows as typeof prev)));
        }
        if (Array.isArray(snap.posts) && snap.posts.length) {
          setFsPosts((prev) => (prev.length ? prev : (snap.posts as typeof prev)));
          const urls: (string | undefined)[] = [];
          (snap.posts as Post[]).slice(0, 10).forEach((p) => urls.push(p.media?.[0]?.src));
          (snap.users as User[] | undefined)?.slice(0, 16).forEach((u) => urls.push(u.avatar));
          warmMediaUrls(urls);
        }
        if (Array.isArray(snap.comments) && snap.comments.length) {
          setFsComments((prev) => (prev.length ? prev : (snap.comments as typeof prev)));
        }
        if (Array.isArray(snap.likes) && snap.likes.length) {
          setFsLikes((prev) => (prev.length ? prev : (snap.likes as typeof prev)));
        }
        if (Array.isArray(snap.reposts) && snap.reposts.length) {
          setFsReposts((prev) => (prev.length ? prev : (snap.reposts as typeof prev)));
        }
        if (Array.isArray(snap.pollVotes) && snap.pollVotes.length) {
          setFsPollVotes((prev) => (prev.length ? prev : (snap.pollVotes as typeof prev)));
        }
        if (Array.isArray(snap.saves) && snap.saves.length) {
          setFsSaves((prev) => (prev.length ? prev : (snap.saves as typeof prev)));
        }
        if (Array.isArray(snap.stories) && snap.stories.length) {
          setFsStories((prev) => (prev.length ? prev : (snap.stories as typeof prev)));
        }
        if (Array.isArray(snap.messages) && snap.messages.length) {
          setFsMessages((prev) => (prev.length ? prev : (snap.messages as typeof prev)));
        }
        if (Array.isArray(snap.notifications) && snap.notifications.length) {
          setFsNotifications((prev) => (prev.length ? prev : (snap.notifications as typeof prev)));
        }
      });

      // 2) Non-blocking user profile doc verification (no waterfall delaying listeners!)
      if (!signupGuardRef.current) {
        void (async () => {
          const userRef = doc(firestoreDb, 'users', user.uid);
          try {
            const snap = await getDocFromServer(userRef);
            if (!snap.exists()) {
              const rawDefault = normalizeUsername(user.displayName, user.email, user.uid);
              let defaultHandle = rawDefault;
              try {
                defaultHandle = await pickUniqueUsernameOnServer(rawDefault, user.uid);
              } catch {
                // Keep normalized handle if server check temporarily fails
              }
              const displayName = (user.displayName || defaultHandle).slice(0, 80);
              const avatar = user.photoURL
                ? user.photoURL.slice(0, 200000)
                : getInitialsAvatarDataUrl(displayName);
              await setDoc(userRef, {
                uid: user.uid,
                username: defaultHandle,
                fullName: displayName,
                avatar,
                bio: '',
                category: '',
                website: '',
                verified: false,
                followersCount: 0,
                note: '',
                isOnline: true,
                updatedAtMs: Date.now(),
              });
            } else {
              void updateDoc(userRef, { isOnline: true, updatedAtMs: Date.now() }).catch(() => {});
            }
          } catch (err) {
            console.warn('Initial user profile check warning:', err);
          }
        })();
      }

      const logErr = (label: string) => (err: unknown) => {
        console.error(`Firestore listener error on ${label}:`, err);
      };

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'users'),
          (snap) => {
            setFsUsers(
              snap.docs.map((d) => {
                const data = d.data();
                const fullName = String(data.fullName || data.username || 'Feed Member');
                const username = String(data.username || 'user');
                const verifiedUntilMs = Number(data.verifiedUntilMs || 0) || undefined;
                if (d.id === auth.currentUser?.uid) {
                  setVerificationExpiresAtMs(verifiedUntilMs && verifiedUntilMs > Date.now() ? verifiedUntilMs : null);
                }
                return {
                  id: d.id,
                  username,
                  fullName,
                  avatar: data.avatar ? String(data.avatar) : getInitialsAvatarDataUrl(fullName),
                  bio: String(data.bio || ''),
                  category: data.category ? String(data.category) : undefined,
                  website: data.website ? String(data.website) : undefined,
                  verified: Boolean(data.verified),
                  verifiedUntilMs,
                  followersCount: 0,
                  followingIds: [],
                  followerIds: [],
                  note: data.note ? String(data.note) : undefined,
                  isOnline: Boolean(data.isOnline),
                  lastSeenMs: data.updatedAtMs ? Number(data.updatedAtMs) : undefined,
                };
              })
            );
          },
          logErr('users')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'follows'),
          (snap) => {
            setFsFollows(
              snap.docs.map((d) => ({
                followerId: String(d.data().followerId),
                targetId: String(d.data().targetId),
              }))
            );
          },
          logErr('follows')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'posts'), where('isPublic', '==', true)),
          (snap) => {
            setFsPosts(
              snap.docs.map((d) => {
                const data = d.data();
                const ts = Number(data.timestampMs || Date.now());
                const rawPoll = Array.isArray(data.pollOptions)
                  ? (data.pollOptions as string[]).filter((s) => typeof s === 'string' && s.trim().length > 0)
                  : [];
                return {
                  id: d.id,
                  userId: String(data.authorId),
                  kind: (data.kind === 'carousel' || data.kind === 'thread' ? data.kind : 'post') as Post['kind'],
                  media: Array.isArray(data.media) ? (data.media as PostMedia[]) : [],
                  aspect: (data.aspect as AspectChoice) || '4/5',
                  caption: String(data.caption || ''),
                  topic: data.topic ? String(data.topic) : undefined,
                  location: data.location ? String(data.location) : undefined,
                  category: String(data.category || 'General'),
                  quotedPostId: data.quotedPostId ? String(data.quotedPostId) : undefined,
                  poll: rawPoll.length >= 2 ? { options: rawPoll, votes: {} } : undefined,
                  tags: [],
                  likedByIds: [],
                  repostedByIds: [],
                  savedByUserIds: [],
                  comments: [],
                  commentsDisabled: Boolean(data.commentsDisabled),
                  createdAt: formatRelativeTime(ts),
                  timestampMs: ts,
                };
              })
            );
          },
          logErr('posts')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'comments'),
          (snap) => {
            setFsComments(
              snap.docs.map((d) => {
                const data = d.data();
                const ts = Number(data.createdAtMs || Date.now());
                return {
                  id: d.id,
                  postId: String(data.postId),
                  userId: String(data.authorId),
                  text: String(data.text || ''),
                  createdAt: formatRelativeTime(ts),
                  likedByIds: Array.isArray(data.likedByIds) ? (data.likedByIds as string[]) : [],
                };
              })
            );
          },
          logErr('comments')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'likes'),
          (snap) => {
            setFsLikes(
              snap.docs.map((d) => ({
                postId: String(d.data().postId),
                ownerId: String(d.data().ownerId),
              }))
            );
          },
          logErr('likes')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'reposts'),
          (snap) => {
            setFsReposts(
              snap.docs.map((d) => ({
                postId: String(d.data().postId),
                ownerId: String(d.data().ownerId),
              }))
            );
          },
          logErr('reposts')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'pollVotes'),
          (snap) => {
            setFsPollVotes(
              snap.docs.map((d) => ({
                postId: String(d.data().postId),
                ownerId: String(d.data().ownerId),
                optionIndex: Number(d.data().optionIndex ?? 0),
              }))
            );
          },
          logErr('pollVotes')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'saves'), where('ownerId', '==', user.uid)),
          (snap) => {
            setFsSaves(
              snap.docs.map((d) => ({
                postId: String(d.data().postId),
                ownerId: String(d.data().ownerId),
              }))
            );
          },
          logErr('saves')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'collections'), where('ownerId', '==', user.uid)),
          (snap) => {
            setFsCollectionsMeta(
              snap.docs.map((d) => ({
                id: d.id,
                ownerId: String(d.data().ownerId),
                name: String(d.data().name || 'Saved'),
              }))
            );
          },
          logErr('collections')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collectionGroup(firestoreDb, 'items'), where('ownerId', '==', user.uid)),
          (snap) => {
            setFsCollectionItems(
              snap.docs.map((d) => ({
                collectionId: d.ref.parent.parent?.id ?? '',
                postId: String(d.data().postId || d.id),
              }))
            );
          },
          logErr('collections/items')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'stories'), where('isPublic', '==', true)),
          (snap) => {
            const cutoff = Date.now() - STORY_TTL_MS;
            const list: StoryItem[] = [];
            for (const d of snap.docs) {
              const data = d.data();
              const ts = Number(data.createdAtMs || Date.now());
              // Show stories from the last 24h (real Instagram ephemeral story behavior)
              if (ts < cutoff) continue;
              list.push({
                id: d.id,
                userId: String(data.authorId),
                mediaSrc: String(data.mediaSrc || ''),
                caption: data.caption ? String(data.caption) : undefined,
                stickerText: data.stickerText ? String(data.stickerText) : undefined,
                filter: (data.filter as PhotoFilter) || 'normal',
                isCloseFriends: Boolean(data.isCloseFriends),
                durationMs: [5000, 10000, 15000, 30000].includes(Number(data.durationMs)) ? Number(data.durationMs) : 5000,
                createdAt: formatRelativeTime(ts),
                createdAtMs: ts,
                viewedByIds: [],
                likedByIds: [],
              });
            }
            setFsStories(list);
          },
          logErr('stories')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'highlights'),
          (snap) => {
            setFsHighlightMeta(snap.docs.map((d) => ({
              id: d.id,
              userId: String(d.data().userId || ''),
              title: String(d.data().title || 'Highlight').slice(0, 28),
              createdAtMs: Number(d.data().createdAtMs || Date.now()),
            })));
          },
          logErr('highlights')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'highlightItems'),
          (snap) => {
            setFsHighlightItems(snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                highlightId: String(data.highlightId || ''),
                userId: String(data.userId || ''),
                storyId: String(data.storyId || ''),
                order: Number(data.order || 0),
                mediaSrc: String(data.mediaSrc || ''),
                ...(typeof data.caption === 'string' ? { caption: data.caption } : {}),
                ...(typeof data.stickerText === 'string' ? { stickerText: data.stickerText } : {}),
                filter: (data.filter as PhotoFilter) || 'normal',
                isCloseFriends: Boolean(data.isCloseFriends),
                durationMs: [5000, 10000, 15000, 30000].includes(Number(data.durationMs)) ? Number(data.durationMs) : 5000,
                createdAtMs: Number(data.createdAtMs || Date.now()),
              };
            }).filter((item) => item.highlightId && item.storyId && item.mediaSrc));
          },
          logErr('highlightItems')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'storyLikes'),
          (snap) => {
            setFsStoryLikes(
              snap.docs.map((d) => ({
                storyId: String(d.data().storyId),
                ownerId: String(d.data().ownerId),
              }))
            );
          },
          logErr('storyLikes')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'storyViews'),
          (snap) => {
            setFsStoryViews(
              snap.docs.map((d) => ({
                storyId: String(d.data().storyId),
                ownerId: String(d.data().ownerId),
              }))
            );
          },
          logErr('storyViews')
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(firestoreDb, 'messages'),
            where('participants', 'array-contains', user.uid)
          ),
          (snap) => {
            const allDocs = snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                threadId: String(data.threadId),
                senderId: String(data.senderId),
                recipientId: String(data.recipientId),
                text: data.text ? String(data.text) : undefined,
                imageSrc: data.imageSrc ? String(data.imageSrc) : undefined,
                sharedPostId: data.sharedPostId ? String(data.sharedPostId) : undefined,
                reaction: data.reaction ? String(data.reaction) : undefined,
                seen: Boolean(data.seen),
                createdAtMs: Number(data.createdAtMs || Date.now()),
              };
            });

            const keyDocs = allDocs.filter((m) => isDmKeyControlText(m.text) && m.text).map((m) => ({
              id: m.id,
              senderId: m.senderId,
              recipientId: m.recipientId,
              threadId: canonicalThreadId(m.senderId, m.recipientId),
              text: m.text!,
              createdAtMs: m.createdAtMs,
            }));
            setDmKeyControlDocs(keyDocs);

            const parsed = allDocs.filter(
              (m) =>
                !isSignalText(m.text) &&
                !isTypingSignalText(m.text) &&
                !isDmKeyControlText(m.text)
            );

            // Auto-clean expired disappearing messages sent by me
            const nowMs = Date.now();
            for (const m of parsed) {
              if (m.senderId === user.uid && isMessageExpired(m.text, nowMs)) {
                void deleteDoc(doc(firestoreDb, 'messages', m.id)).catch(() => {});
              }
            }

            // Dispatch ephemeral WebRTC signaling & typing docs cleanly without polluting chat UI
            for (const change of snap.docChanges()) {
              if (change.type !== 'added') continue;
              const data = change.doc.data();
              const text = data.text ? String(data.text) : '';
              const senderId = String(data.senderId || '');
              const recipientId = String(data.recipientId || '');
              const createdAtMs = Number(data.createdAtMs || Date.now());

              if (isTypingSignalText(text)) {
                if (senderId === user.uid && Date.now() - createdAtMs > 10_000) {
                  void deleteDoc(doc(firestoreDb, 'messages', change.doc.id)).catch(() => {});
                  continue;
                }
                if (senderId !== user.uid && Date.now() - createdAtMs < 10_000) {
                  const tSig = parseTypingSignal(text);
                  if (tSig) {
                    const tid = canonicalThreadId(senderId, recipientId);
                    const existingTimer = typingTimersRef.current.get(tid);
                    if (existingTimer) window.clearTimeout(existingTimer);
                    if (tSig.on) {
                      setTypingThreadIds((prev) => ({ ...prev, [tid]: true }));
                      const tm = window.setTimeout(() => {
                        setTypingThreadIds((prev) => {
                          if (!prev[tid]) return prev;
                          const next = { ...prev };
                          delete next[tid];
                          return next;
                        });
                      }, 5500);
                      typingTimersRef.current.set(tid, tm);
                    } else {
                      setTypingThreadIds((prev) => {
                        if (!prev[tid]) return prev;
                        const next = { ...prev };
                        delete next[tid];
                        return next;
                      });
                    }
                  }
                }
                continue;
              }

              if (!isSignalText(text)) continue;

              if (senderId === user.uid && Date.now() - createdAtMs > 120_000) {
                void deleteDoc(doc(firestoreDb, 'messages', change.doc.id)).catch(() => {});
                continue;
              }
              if (processedSigIdsRef.current.has(change.doc.id)) continue;
              processedSigIdsRef.current.add(change.doc.id);
              if (senderId !== user.uid && signalHandlerRef.current) {
                signalHandlerRef.current({
                  id: change.doc.id,
                  senderId,
                  recipientId,
                  text,
                  createdAtMs,
                });
              }
            }

            if (msgListenerPrimedRef.current) {
              for (const m of parsed) {
                if (seenMsgIdsRef.current.has(m.id)) continue;
                if (
                  m.senderId !== user.uid &&
                  !dmMutedRef.current &&
                  typeof Notification !== 'undefined' &&
                  Notification.permission === 'granted' &&
                  (document.hidden ||
                    routeRef.current !== 'messages' ||
                    activeThreadIdRef.current !== canonicalThreadId(m.senderId, m.recipientId))
                ) {
                  const sender = usersRef.current.find((u) => u.id === m.senderId);
                  const callPreview = getCallLogPreview(m.text);
                  const decoded = decodeDmText(m.text);
                  const notifBody = callPreview
                    ? callPreview
                    : decoded.isViewOnce
                    ? 'Sent a view-once photo'
                    : isDmEncryptedText(decoded.bodyText)
                    ? 'Sent an encrypted message'
                    : decoded.bodyText || (m.imageSrc ? 'Sent a photo' : 'Sent a post');
                  try {
                    new Notification(sender?.fullName || sender?.username || 'New message on Feed', {
                      body: notifBody,
                      icon: '/favicon-192.png',
                    });
                  } catch {
                    // ignore Notification errors on restricted contexts
                  }
                }
              }
            }
            parsed.forEach((m) => seenMsgIdsRef.current.add(m.id));
            msgListenerPrimedRef.current = true;
            setFsMessages(parsed);
          },
          logErr('messages')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'users', user.uid, 'chatPrefs')),
          (snap) => {
            const prefs: Record<string, ChatRequestPref> = {};
            snap.docs.forEach((d) => {
              const st = d.data().state;
              if (st === 'accepted' || st === 'hidden') prefs[d.id] = st;
            });
            setFsChatPrefs(prefs);
          },
          logErr('chatPrefs')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'groups'), where('memberIds', 'array-contains', user.uid)),
          (snap) => {
            const list = snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                name: String(data.name || 'Group Chat'),
                adminId: String(data.adminId || ''),
                memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
                inviteCode: data.inviteCode ? String(data.inviteCode) : undefined,
                createdByLink: Boolean(data.createdByLink),
                createdAtMs: Number(data.createdAtMs || Date.now()),
                updatedAtMs: Number(data.updatedAtMs || Date.now()),
              };
            });
            setFsGroups(list);

            const activeIds = new Set(list.map((g) => g.id));
            // Cleanup removed group listeners
            groupSubMapRef.current.forEach((unsub, gid) => {
              if (!activeIds.has(gid)) {
                unsub();
                groupSubMapRef.current.delete(gid);
              }
            });
            // Subscribe to each active group's messages subcollection
            list.forEach((g) => {
              if (groupSubMapRef.current.has(g.id)) return;
              let primed = false;
              const seen = new Set<string>();
              const uSub = onSnapshot(
                collection(firestoreDb, 'groups', g.id, 'messages'),
                (msnap) => {
                  const gmsgs = msnap.docs.map((md) => {
                    const mdData = md.data();
                    return {
                      id: md.id,
                      senderId: String(mdData.senderId || ''),
                      text: mdData.text ? String(mdData.text) : undefined,
                      imageSrc: mdData.imageSrc ? String(mdData.imageSrc) : undefined,
                      sharedPostId: mdData.sharedPostId ? String(mdData.sharedPostId) : undefined,
                      reaction: mdData.reaction ? String(mdData.reaction) : undefined,
                      seenByIds: Array.isArray(mdData.seenByIds) ? mdData.seenByIds.map(String) : [],
                      createdAtMs: Number(mdData.createdAtMs || Date.now()),
                    };
                  });
                  if (primed) {
                    for (const gm of gmsgs) {
                      if (seen.has(gm.id)) continue;
                      if (
                        gm.senderId !== user.uid &&
                        !dmMutedRef.current &&
                        typeof Notification !== 'undefined' &&
                        Notification.permission === 'granted' &&
                        (document.hidden ||
                          routeRef.current !== 'messages' ||
                          activeThreadIdRef.current !== `group_${g.id}`)
                      ) {
                        const sender = usersRef.current.find((u) => u.id === gm.senderId);
                        try {
                          new Notification(`${g.name}`, {
                            body: `${sender?.username || 'Member'}: ${gm.text || (gm.imageSrc ? 'Sent a photo' : 'Sent a post')}`,
                            icon: '/favicon-192.png',
                          });
                        } catch {
                          // ignore
                        }
                      }
                    }
                  }
                  gmsgs.forEach((gm) => seen.add(gm.id));
                  primed = true;
                  setFsGroupMessages((prev) => ({ ...prev, [g.id]: gmsgs }));
                },
                logErr(`groupMessages:${g.id}`)
              );
              groupSubMapRef.current.set(g.id, uSub);
            });
          },
          logErr('groups')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'notifications'), where('recipientId', '==', user.uid)),
          (snap) => {
            const list = snap.docs
              .map((d) => {
                const data = d.data();
                const ts = Number(data.createdAtMs || Date.now());
                return {
                  id: d.id,
                  type: (data.type as NotificationItem['type']) || 'like',
                  actorId: String(data.actorId),
                  postId: data.postId ? String(data.postId) : undefined,
                  text: String(data.text || ''),
                  createdAt: formatRelativeTime(ts),
                  bucket: bucketForTimestamp(ts),
                  read: Boolean(data.read),
                  _ts: ts,
                };
              })
              .sort((a, b) => b._ts - a._ts)
              .map((item) => ({
                id: item.id,
                type: item.type,
                actorId: item.actorId,
                postId: item.postId,
                text: item.text,
                createdAt: item.createdAt,
                bucket: item.bucket,
                read: item.read,
              }));
            setFsNotifications((previous) => {
              if (list.length === 0) return previous;
              const merged = new Map(previous.map((item) => [item.id, item]));
              list.forEach((item) => merged.set(item.id, item));
              return Array.from(merged.values());
            });
          },
          logErr('notifications')
        )
      );
    };

    attachSessionRef.current = handleAuthSession;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (signupGuardRef.current && user) {
        return;
      }
      void handleAuthSession(user);
    });

    return () => {
      attachSessionRef.current = null;
      clearListeners();
      unsubAuth();
    };
  }, []);

  // Persist live collections into IndexedDB warm cache & preload top post media/avatars
  useEffect(() => {
    const uid = authUser?.uid;
    if (!uid) return;
    if (
      fsUsers.length === 0 &&
      fsPosts.length === 0 &&
      fsMessages.length === 0 &&
      fsStories.length === 0
    ) {
      return;
    }

    const mediaQueue: (string | undefined)[] = [];
    for (const p of fsPosts.slice(0, 12)) {
      mediaQueue.push(p.media?.[0]?.src);
    }
    for (const u of fsUsers.slice(0, 20)) {
      mediaQueue.push(u.avatar);
    }
    for (const s of fsStories.slice(0, 8)) {
      mediaQueue.push(s.mediaSrc);
    }
    warmMediaUrls(mediaQueue);

    const timer = window.setTimeout(() => {
      void saveFeedSnapshot(uid, {
        savedAtMs: Date.now(),
        users: fsUsers,
        follows: fsFollows,
        posts: fsPosts,
        comments: fsComments,
        likes: fsLikes,
        reposts: fsReposts,
        pollVotes: fsPollVotes,
        saves: fsSaves,
        stories: fsStories,
        messages: fsMessages,
        notifications: fsNotifications,
      });
    }, 700);

    return () => window.clearTimeout(timer);
  }, [
    authUser,
    fsUsers,
    fsFollows,
    fsPosts,
    fsComments,
    fsLikes,
    fsReposts,
    fsPollVotes,
    fsSaves,
    fsStories,
    fsMessages,
    fsNotifications,
  ]);

  const pushNotification = useCallback(
    async (
      recipientId: string,
      type: NotificationItem['type'],
      text: string,
      postId?: string
    ) => {
      const me = auth.currentUser;
      if (!me || !recipientId || recipientId === me.uid) return;
      try {
        await addDoc(collection(firestoreDb, 'notifications'), {
          recipientId,
          actorId: me.uid,
          type,
          ...(postId ? { postId } : {}),
          text: text.slice(0, 200),
          read: false,
          createdAtMs: Date.now(),
        });
      } catch {
        // Non-fatal notification write
      }
    },
    []
  );

  const openAuthGate = useCallback((mode: AuthScreenMode = 'login') => {
    setAuthScreenMode(mode);
    setDrawer('none');
    setModal({ type: 'none' });
  }, []);

  const signInWithGoogle = useCallback(async (loginHint?: string): Promise<FirebaseUser | null> => {
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return null;
    }

    const isAndroidWebView = Boolean((window as Window & { FeedAndroid?: unknown }).FeedAndroid);
    if (!isAndroidWebView && window.self !== window.top) {
      setAuthBannerUrl(standaloneUrl.toString());
    }

    const cleanHint = loginHint?.trim();
    googleProvider.setCustomParameters(
      cleanHint ? { login_hint: cleanHint } : { prompt: 'select_account' }
    );

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setAuthBannerUrl(null);
      showToast(`Signed in as ${cred.user.displayName || cred.user.email || 'member'}`);
      return cred.user;
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      console.warn('[FeedAuth] Google Sign-In error:', code || err);
      if (!isAndroidWebView && (POPUP_FALLBACK_CODES.has(code) || window.self !== window.top)) {
        setAuthBannerUrl(standaloneUrl.toString());
        showToast('Open in a browser tab to complete Google Sign-In');
      } else {
        showToast(mapAuthErrorMessage(err));
      }
      return null;
    }
  }, [showToast]);

  const completeGoogleHandoff = useCallback(
    async (rawHash?: string, rawSearch?: string): Promise<{ ok: boolean; error?: string }> => {
      const check = await verifyAndConsumeAuthCallback(rawHash, rawSearch);
      if (!check.ok) {
        showToast(check.error);
        return { ok: false, error: check.error };
      }
      try {
        const credential = GoogleAuthProvider.credential(check.idToken);
        const res = await signInWithCredential(auth, credential);
        setAuthBannerUrl(null);
        showToast(`Signed in as ${res.user.displayName || res.user.email || 'member'}`);
        return { ok: true };
      } catch (err: unknown) {
        const msg = mapAuthErrorMessage(err);
        showToast(msg);
        return { ok: false, error: msg };
      }
    },
    [showToast]
  );

  const signInWithEmail = useCallback(
    async (identifier: string, password: string): Promise<AuthActionResult> => {
      const raw = identifier.trim();
      if (!raw || !password) {
        return { ok: false, error: 'Please enter both your email and password.' };
      }
      if (!raw.includes('@')) {
        return {
          ok: false,
          error: 'Please enter your account email address, or continue with Google.',
        };
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, raw, password);
        setModal({ type: 'none' });
        setRouteState('home');
        showToast(`Welcome back, ${cred.user.displayName || cred.user.email || 'member'}`);
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: mapAuthErrorMessage(err) };
      }
    },
    [showToast]
  );

  const signUpWithEmail = useCallback(
    async (payload: SignUpPayload): Promise<AuthActionResult> => {
      const email = payload.email.trim();
      const fullName = payload.fullName.trim();
      const rawUsername = payload.username.trim();
      if (!email || !email.includes('@')) {
        return { ok: false, field: 'email', error: 'Please enter a valid email address.' };
      }
      if (payload.password.length < 6) {
        return { ok: false, field: 'password', error: 'Password must be at least 6 characters.' };
      }

      const usernameCheck = validateUsernameInput(rawUsername || fullName);
      if (usernameCheck.error || !usernameCheck.normalized) {
        return {
          ok: false,
          field: 'username',
          error: usernameCheck.error || 'Please choose a valid username.',
        };
      }
      const cleanHandle = usernameCheck.normalized;

      // 1) Check public /usernames/{handle} BEFORE creating a Firebase Auth account
      try {
        const preTaken = await isUsernameTakenOnServer(cleanHandle);
        if (preTaken) {
          const msg = `Username "@${cleanHandle}" is already taken. Please try another.`;
          return { ok: false, field: 'username', error: msg };
        }
      } catch {
        // Proceed and re-verify once authenticated
      }

      signupGuardRef.current = true;
      let createdUser: FirebaseUser | null = null;
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, payload.password);
        createdUser = cred.user;

        // 2) Verify uniqueness live on BOTH /usernames lock and /users collection
        let taken = false;
        try {
          taken = await isUsernameTakenOnServer(cleanHandle, cred.user.uid);
        } catch (checkErr) {
          console.warn('Username availability check error:', checkErr);
        }

        if (!taken) {
          const locked = await claimUsernameLock(cleanHandle, cred.user.uid);
          if (!locked) taken = true;
        }

        if (taken) {
          try {
            await deleteUser(cred.user);
          } catch {
            await signOut(auth).catch(() => {});
          }
          createdUser = null;
          const msg = `Username "@${cleanHandle}" is already taken. Please try another.`;
          showToast(msg);
          return {
            ok: false,
            field: 'username',
            error: msg,
          };
        }

        const resolvedName = (fullName || cleanHandle).slice(0, 80);
        try {
          await updateFirebaseProfile(cred.user, { displayName: resolvedName });
        } catch {
          // Non-fatal auth displayName sync
        }
        try {
          await cred.user.getIdToken(true);
        } catch {
          // Non-fatal token refresh
        }
        const profileDoc = {
          uid: cred.user.uid,
          username: cleanHandle,
          fullName: resolvedName,
          avatar: getInitialsAvatarDataUrl(resolvedName),
          bio: '',
          category: '',
          website: '',
          verified: false,
          followersCount: 0,
          note: '',
          isOnline: true,
          updatedAtMs: Math.floor(Date.now()),
        };
        try {
          await setDoc(doc(firestoreDb, 'users', cred.user.uid), profileDoc);
        } catch {
          await new Promise((r) => window.setTimeout(r, 450));
          await setDoc(doc(firestoreDb, 'users', cred.user.uid), profileDoc);
        }
        await attachSessionRef.current?.(cred.user);
        setModal({ type: 'none' });
        setRouteState('home');
        showToast(`Welcome to Feed, @${cleanHandle}`);
        return { ok: true };
      } catch (err: unknown) {
        if (createdUser) {
          try {
            await deleteUser(createdUser);
          } catch {
            await signOut(auth).catch(() => {});
          }
        }
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: string }).code)
            : '';
        if (code === 'auth/email-already-in-use' || code === 'auth/invalid-email') {
          return { ok: false, field: 'email', error: mapAuthErrorMessage(err) };
        }
        if (code === 'auth/weak-password') {
          return { ok: false, field: 'password', error: mapAuthErrorMessage(err) };
        }
        return { ok: false, error: mapAuthErrorMessage(err) };
      } finally {
        signupGuardRef.current = false;
      }
    },
    [showToast]
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<AuthActionResult> => {
    const clean = email.trim();
    if (!clean || !clean.includes('@')) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    try {
      await sendPasswordResetEmail(auth, clean);
      return { ok: true };
    } catch (err: unknown) {
      return { ok: false, error: mapAuthErrorMessage(err) };
    }
  }, []);

  const signOutAccount = useCallback(async () => {
    if (auth.currentUser) {
      void updateDoc(doc(firestoreDb, 'users', auth.currentUser.uid), {
        isOnline: false,
        updatedAtMs: Date.now(),
      }).catch(() => {});
      await signOut(auth);
    }
    setAuthScreenMode('login');
    setModal({ type: 'none' });
    setDrawer('none');
    setRouteState('home');
    showToast('Signed out');
  }, [showToast]);

  const db: AppDatabase = useMemo(() => {
    const activeUid = authUser?.uid ?? '';

    const followingByUser = new Map<string, string[]>();
    const followersByUser = new Map<string, string[]>();
    for (const f of fsFollows) {
      if (!followingByUser.has(f.followerId)) followingByUser.set(f.followerId, []);
      followingByUser.get(f.followerId)!.push(f.targetId);
      if (!followersByUser.has(f.targetId)) followersByUser.set(f.targetId, []);
      followersByUser.get(f.targetId)!.push(f.followerId);
    }

    const userMap = new Map<string, User>();
    for (const u of fsUsers) {
      const followingIds = followingByUser.get(u.id) ?? [];
      const followerIds = followersByUser.get(u.id) ?? [];
      userMap.set(u.id, {
        ...u,
        verified: Boolean(u.verified) && (!u.verifiedUntilMs || u.verifiedUntilMs > clockMs),
        followingIds,
        followerIds,
        followersCount: followerIds.length,
      });
    }

    if (authUser && !userMap.has(authUser.uid)) {
      const fallbackHandle = normalizeUsername(authUser.displayName, authUser.email, authUser.uid);
      const displayName = (authUser.displayName || fallbackHandle).slice(0, 80);
      const followingIds = followingByUser.get(authUser.uid) ?? [];
      const followerIds = followersByUser.get(authUser.uid) ?? [];
      userMap.set(authUser.uid, {
        id: authUser.uid,
        username: fallbackHandle,
        fullName: displayName,
        avatar: authUser.photoURL || getInitialsAvatarDataUrl(displayName),
        bio: '',
        category: '',
        website: '',
        verified: false,
        followersCount: followerIds.length,
        followingIds,
        followerIds,
        isOnline: true,
      });
    }

    const likesByPost = new Map<string, string[]>();
    for (const l of fsLikes) {
      if (!likesByPost.has(l.postId)) likesByPost.set(l.postId, []);
      likesByPost.get(l.postId)!.push(l.ownerId);
    }

    const repostsByPost = new Map<string, string[]>();
    for (const r of fsReposts) {
      if (!repostsByPost.has(r.postId)) repostsByPost.set(r.postId, []);
      repostsByPost.get(r.postId)!.push(r.ownerId);
    }

    const pollVotesByPost = new Map<string, Record<string, number>>();
    for (const v of fsPollVotes) {
      if (!pollVotesByPost.has(v.postId)) pollVotesByPost.set(v.postId, {});
      pollVotesByPost.get(v.postId)![v.ownerId] = v.optionIndex;
    }

    const savedSet = new Set(fsSaves.map((s) => s.postId));

    const commentsByPost = new Map<string, Comment[]>();
    for (const c of fsComments) {
      if (!commentsByPost.has(c.postId)) commentsByPost.set(c.postId, []);
      const mergedLikes = Array.from(
        new Set([...(c.likedByIds ?? []), ...(likesByPost.get(`cmt_${c.id}`) ?? [])])
      );
      commentsByPost.get(c.postId)!.push({
        ...c,
        likedByIds: mergedLikes,
      });
    }

    const posts: Post[] = fsPosts
      .map((p) => ({
        ...p,
        likedByIds: Array.from(new Set(likesByPost.get(p.id) ?? [])),
        repostedByIds: Array.from(new Set(repostsByPost.get(p.id) ?? [])),
        poll: p.poll
          ? { options: p.poll.options, votes: pollVotesByPost.get(p.id) ?? {} }
          : undefined,
        savedByUserIds: savedSet.has(p.id) ? [activeUid] : [],
        comments: commentsByPost.get(p.id) ?? [],
      }))
      .sort((a, b) => b.timestampMs - a.timestampMs);

    const storyLikesMap = new Map<string, string[]>();
    for (const sl of fsStoryLikes) {
      if (!storyLikesMap.has(sl.storyId)) storyLikesMap.set(sl.storyId, []);
      storyLikesMap.get(sl.storyId)!.push(sl.ownerId);
    }

    const storyViewsMap = new Map<string, string[]>();
    for (const sv of fsStoryViews) {
      if (!storyViewsMap.has(sv.storyId)) storyViewsMap.set(sv.storyId, []);
      storyViewsMap.get(sv.storyId)!.push(sv.ownerId);
    }

    const stories: StoryItem[] = fsStories.map((s) => ({
      ...s,
      likedByIds: Array.from(new Set(storyLikesMap.get(s.id) ?? [])),
      viewedByIds: Array.from(new Set(storyViewsMap.get(s.id) ?? [])),
    }));

    const threadMap = new Map<string, MessageThread>();
    const groupedFsMsgs = new Map<string, typeof fsMessages>();
    for (const m of fsMessages) {
      if (isMessageExpired(m.text, clockMs)) continue;
      const canonTid = canonicalThreadId(m.senderId, m.recipientId);
      if (!groupedFsMsgs.has(canonTid)) groupedFsMsgs.set(canonTid, []);
      groupedFsMsgs.get(canonTid)!.push(m);
    }
    for (const [tid, msgs] of groupedFsMsgs.entries()) {
      msgs.sort((a, b) => a.createdAtMs - b.createdAtMs);
      const sample = msgs[0];
      const converted: DirectMessage[] = msgs.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        text: m.text,
        imageSrc: m.imageSrc,
        sharedPostId: m.sharedPostId,
        reaction: m.reaction,
        createdAt: formatRelativeTime(m.createdAtMs),
        seen: Boolean(m.seen),
      }));
      const unreadCount = msgs.filter(
        (m) => m.recipientId === activeUid && !m.seen
      ).length;
      const otherId = sample.senderId === activeUid ? sample.recipientId : sample.senderId;
      const pref = fsChatPrefs[tid];
      const iSentAny = msgs.some((m) => m.senderId === activeUid);
      const isFollowingOther = (userMap.get(activeUid)?.followingIds ?? []).includes(otherId);
      const requestState: MessageThread['requestState'] =
        pref === 'hidden'
          ? 'hidden'
          : pref === 'accepted' || iSentAny || isFollowingOther
          ? 'inbox'
          : 'request';
      threadMap.set(tid, {
        id: tid,
        participantIds: [sample.senderId, sample.recipientId],
        messages: converted,
        unreadCount,
        updatedAtMs: msgs[msgs.length - 1].createdAtMs,
        isGroup: false,
        requestState,
      });
    }

    // Merge real Firestore Group Chats directly into Inbox
    for (const g of fsGroups) {
      const gTid = `group_${g.id}`;
      const rawMsgs = [...(fsGroupMessages[g.id] ?? [])].sort((a, b) => a.createdAtMs - b.createdAtMs);
      const converted: DirectMessage[] = rawMsgs.map((m) => ({
        id: m.id,
        senderId: m.senderId,
        text: m.text,
        imageSrc: m.imageSrc,
        sharedPostId: m.sharedPostId,
        reaction: m.reaction,
        createdAt: formatRelativeTime(m.createdAtMs),
        seen: (m.seenByIds ?? []).length > 1,
      }));
      const unreadCount = rawMsgs.filter(
        (m) => m.senderId !== activeUid && !(m.seenByIds ?? []).includes(activeUid)
      ).length;
      const latestMs = rawMsgs.length > 0 ? rawMsgs[rawMsgs.length - 1].createdAtMs : g.updatedAtMs;
      threadMap.set(gTid, {
        id: gTid,
        participantIds: g.memberIds,
        messages: converted,
        unreadCount,
        updatedAtMs: latestMs,
        isGroup: true,
        groupName: g.name,
        groupAdminId: g.adminId,
        inviteCode: g.inviteCode,
        createdByLink: g.createdByLink,
        requestState: 'inbox',
      });
    }

    const itemsByCol = new Map<string, string[]>();
    for (const item of fsCollectionItems) {
      if (!itemsByCol.has(item.collectionId)) itemsByCol.set(item.collectionId, []);
      itemsByCol.get(item.collectionId)!.push(item.postId);
    }

    const collections: SavedCollection[] = fsCollectionsMeta.map((col) => ({
      id: col.id,
      userId: col.ownerId,
      name: col.name,
      postIds: itemsByCol.get(col.id) ?? [],
    }));

    const sharedHighlights: StoryHighlight[] = fsHighlightMeta
      .slice()
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .map((meta) => {
        const items: StoryItem[] = fsHighlightItems
          .filter((item) => item.highlightId === meta.id && item.userId === meta.userId)
          .sort((a, b) => a.order - b.order)
          .map((item) => ({
            id: item.storyId,
            userId: item.userId,
            mediaSrc: item.mediaSrc,
            ...(item.caption ? { caption: item.caption } : {}),
            ...(item.stickerText ? { stickerText: item.stickerText } : {}),
            filter: item.filter || 'normal',
            isCloseFriends: item.isCloseFriends,
            durationMs: item.durationMs,
            createdAt: formatRelativeTime(item.createdAtMs),
            createdAtMs: item.createdAtMs,
            viewedByIds: [],
            likedByIds: [],
          }));
        return {
          id: meta.id,
          userId: meta.userId,
          title: meta.title,
          coverSrc: items[0]?.mediaSrc || '',
          items,
        };
      })
      .filter((highlight) => highlight.items.length > 0);
    const sharedHighlightIds = new Set(sharedHighlights.map((highlight) => highlight.id));
    const highlights = [
      ...sharedHighlights,
      ...userHighlights.filter((highlight) => !sharedHighlightIds.has(highlight.id)),
    ];

    return {
      currentUserId: activeUid,
      theme,
      users: Array.from(userMap.values()),
      posts,
      stories,
      highlights,
      threads: Array.from(threadMap.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs),
      notifications: fsNotifications,
      collections,
      recentSearches,
    };
  }, [
    authUser,
    fsUsers,
    fsFollows,
    fsPosts,
    fsComments,
    fsLikes,
    fsReposts,
    fsPollVotes,
    fsSaves,
    fsCollectionsMeta,
    fsCollectionItems,
    fsStories,
    fsStoryLikes,
    fsStoryViews,
    fsMessages,
    fsGroups,
    fsGroupMessages,
    fsChatPrefs,
    fsNotifications,
    fsHighlightMeta,
    fsHighlightItems,
    recentSearches,
    theme,
    userHighlights,
    clockMs,
  ]);

  const currentUser: User = useMemo(() => {
    const found = db.users.find((u) => u.id === db.currentUserId);
    if (found) return found;
    return {
      id: db.currentUserId || 'signed-out',
      username: 'user',
      fullName: 'Feed User',
      avatar: getInitialsAvatarDataUrl('F'),
      bio: '',
      verified: false,
      verifiedUntilMs: 0,
      followersCount: 0,
      followingIds: [],
      followerIds: [],
    };
  }, [db.users, db.currentUserId]);

  const claimFreeVerification = useCallback(async (): Promise<number> => {
    const user = auth.currentUser;
    const uid = user?.uid || db.currentUserId;
    if (!user || !uid || user.uid !== uid) {
      throw new Error('Sign in again before activating verification.');
    }
    const expiresAtMs = Date.now() + 365 * 24 * 60 * 60 * 1000;
    try {
      await updateDoc(doc(firestoreDb, 'users', uid), {
        verified: true,
        verifiedUntilMs: expiresAtMs,
      });
      setVerificationExpiresAtMs(expiresAtMs);
      setFsUsers((prev) => prev.map((u) => (
        u.id === uid ? { ...u, verified: true, verifiedUntilMs: expiresAtMs } : u
      )));
      showToast('Your one-year Feed verification is now synced.');
      return expiresAtMs;
    } catch (err) {
      showToast('Could not sync your badge. Please try again.');
      throw err;
    }
  }, [db.currentUserId, showToast]);

  const getUser = useCallback(
    (userId: string) => db.users.find((u) => u.id === userId),
    [db.users]
  );

  const getUserByUsername = useCallback(
    (username: string) =>
      db.users.find((u) => u.username.toLowerCase() === username.replace(/^@/, '').toLowerCase()),
    [db.users]
  );

  const isFollowing = useCallback(
    (targetId: string) => currentUser.followingIds.includes(targetId),
    [currentUser.followingIds]
  );

  const setRoute = useCallback(
    (r: NavRoute) => {
      setRouteState(r);
      setDrawer('none');
      if (r === 'profile') {
        setProfileUserId((prev) => prev || db.currentUserId);
      }
    },
    [db.currentUserId]
  );

  const openProfile = useCallback((userId: string, initialTab: ProfileTab = 'posts') => {
    setProfileUserId(userId);
    setProfileTab(initialTab);
    setRouteState('profile');
    setDrawer('none');
    setModal({ type: 'none' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openExploreTag = useCallback((tag: string | null) => {
    setExploreTag(tag);
    setRouteState('explore');
    setDrawer('none');
    setModal({ type: 'none' });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleLikePost = useCallback(
    async (postId: string, forceLike?: boolean) => {
      const user = auth.currentUser;
      if (!user) return;
      const likeId = `${postId}_${user.uid}`;
      const alreadyLiked = fsLikes.some((l) => l.postId === postId && l.ownerId === user.uid);
      if (forceLike && alreadyLiked) return;
      // Instant optimistic UI update
      setFsLikes((prev) =>
        alreadyLiked
          ? prev.filter((l) => !(l.postId === postId && l.ownerId === user.uid))
          : [...prev, { postId, ownerId: user.uid }]
      );
      try {
        const ref = doc(firestoreDb, 'likes', likeId);
        if (alreadyLiked) {
          await deleteDoc(ref);
        } else {
          await setDoc(ref, { postId, ownerId: user.uid, createdAtMs: Date.now() });
          const target = fsPosts.find((p) => p.id === postId);
          if (target) {
            void pushNotification(target.userId, 'like', 'liked your post.', postId);
          }
        }
      } catch (err) {
        console.error('Like error:', err);
        setFsLikes((prev) =>
          alreadyLiked
            ? [...prev, { postId, ownerId: user.uid }]
            : prev.filter((l) => !(l.postId === postId && l.ownerId === user.uid))
        );
        showToast('Could not update like. Please try again.');
      }
    },
    [fsLikes, fsPosts, pushNotification, showToast]
  );

  const toggleRepost = useCallback(
    async (postId: string): Promise<void> => {
      const user = auth.currentUser;
      if (!user) return;
      const repostId = `${postId}_${user.uid}`;
      const already = fsReposts.some((r) => r.postId === postId && r.ownerId === user.uid);
      try {
        const ref = doc(firestoreDb, 'reposts', repostId);
        if (already) {
          await deleteDoc(ref);
          showToast('Removed repost');
        } else {
          await setDoc(ref, {
            postId,
            ownerId: user.uid,
            createdAtMs: Date.now(),
          });
          const target = fsPosts.find((p) => p.id === postId);
          if (target) {
            void pushNotification(target.userId, 'repost', 'reposted your post.', postId);
          }
          showToast('Reposted');
        }
      } catch (err) {
        console.error('Repost error:', err);
        showToast('Could not update repost.');
      }
    },
    [fsReposts, fsPosts, pushNotification, showToast]
  );

  const votePoll = useCallback(
    async (postId: string, optionIndex: number): Promise<void> => {
      const user = auth.currentUser;
      if (!user) return;
      try {
        await setDoc(doc(firestoreDb, 'pollVotes', `${postId}_${user.uid}`), {
          postId,
          ownerId: user.uid,
          optionIndex,
          createdAtMs: Date.now(),
        });
      } catch (err) {
        console.error('Poll vote error:', err);
        showToast('Could not submit vote.');
      }
    },
    [showToast]
  );

  const toggleSavePost = useCallback(
    async (postId: string, collectionId?: string) => {
      const user = auth.currentUser;
      if (!user) return;
      const saveId = `${postId}_${user.uid}`;
      const alreadySaved = fsSaves.some((s) => s.postId === postId && s.ownerId === user.uid);
      try {
        if (!alreadySaved || !collectionId) {
          const saveRef = doc(firestoreDb, 'saves', saveId);
          if (alreadySaved && !collectionId) {
            await deleteDoc(saveRef);
            showToast('Removed from saved');
          } else if (!alreadySaved) {
            await setDoc(saveRef, { postId, ownerId: user.uid, createdAtMs: Date.now() });
            if (!collectionId) showToast('Saved to your collection');
          }
        }
        if (collectionId) {
          await setDoc(doc(firestoreDb, 'collections', collectionId, 'items', postId), {
            ownerId: user.uid,
            postId,
            createdAtMs: Date.now(),
          });
          showToast('Saved to collection');
        }
      } catch (err) {
        console.error('Save error:', err);
        showToast('Could not save post.');
      }
    },
    [fsSaves, showToast]
  );

  const createCollection = useCallback(
    async (name: string, initialPostId?: string) => {
      const clean = name.trim().slice(0, 60);
      const user = auth.currentUser;
      if (!clean || !user) return;
      try {
        const colDoc = await addDoc(collection(firestoreDb, 'collections'), {
          ownerId: user.uid,
          name: clean,
          createdAtMs: Date.now(),
        });
        if (initialPostId) {
          await setDoc(doc(firestoreDb, 'collections', colDoc.id, 'items', initialPostId), {
            ownerId: user.uid,
            postId: initialPostId,
            createdAtMs: Date.now(),
          });
          if (!fsSaves.some((s) => s.postId === initialPostId && s.ownerId === user.uid)) {
            await setDoc(doc(firestoreDb, 'saves', `${initialPostId}_${user.uid}`), {
              postId: initialPostId,
              ownerId: user.uid,
              createdAtMs: Date.now(),
            });
          }
        }
        showToast(`Collection "${clean}" created`);
      } catch (err) {
        console.error('Collection error:', err);
        showToast('Could not create collection.');
      }
    },
    [fsSaves, showToast]
  );

  const addComment = useCallback(
    async (postId: string, text: string) => {
      const clean = text.trim().slice(0, 500);
      const user = auth.currentUser;
      if (!clean || !user) return;
      const safeUsername = normalizeUsername(currentUser.username, user.email, user.uid);
      try {
        await addDoc(collection(firestoreDb, 'comments'), {
          postId,
          authorId: user.uid,
          authorUsername: safeUsername,
          authorAvatar: currentUser.avatar.slice(0, 200000),
          text: clean,
          createdAtMs: Date.now(),
        });
        const target = fsPosts.find((p) => p.id === postId);
        if (target) {
          void pushNotification(target.userId, 'reply', `replied: ${clean.slice(0, 80)}`, postId);
        }
      } catch (err) {
        console.error('Comment error:', err);
        showToast('Could not post comment.');
      }
    },
    [currentUser, fsPosts, pushNotification, showToast]
  );

  const toggleLikeComment = useCallback(
    async (_postId: string, commentId: string) => {
      const user = auth.currentUser;
      if (!user || !commentId) return;
      const syntheticPostId = `cmt_${commentId}`;
      const likeId = `${syntheticPostId}_${user.uid}`;
      const already = fsLikes.some(
        (l) => l.postId === syntheticPostId && l.ownerId === user.uid
      );
      // Instant optimistic UI update
      setFsLikes((prev) =>
        already
          ? prev.filter((l) => !(l.postId === syntheticPostId && l.ownerId === user.uid))
          : [...prev, { postId: syntheticPostId, ownerId: user.uid }]
      );
      try {
        const ref = doc(firestoreDb, 'likes', likeId);
        if (already) {
          await deleteDoc(ref);
        } else {
          await setDoc(ref, {
            postId: syntheticPostId,
            ownerId: user.uid,
            createdAtMs: Math.floor(Date.now()),
          });
        }
      } catch (err) {
        console.error('Comment like error:', err);
        setFsLikes((prev) =>
          already
            ? [...prev, { postId: syntheticPostId, ownerId: user.uid }]
            : prev.filter((l) => !(l.postId === syntheticPostId && l.ownerId === user.uid))
        );
        showToast('Could not update comment like.');
      }
    },
    [fsLikes, showToast]
  );

  const deleteComment = useCallback(
    async (commentId: string) => {
      const user = auth.currentUser;
      if (!user || !commentId) return;
      try {
        await deleteDoc(doc(firestoreDb, 'comments', commentId));
        showToast('Reply deleted');
      } catch (err) {
        console.error('Delete comment error:', err);
        showToast('Could not delete reply.');
      }
    },
    [showToast]
  );

  const updatePostCaption = useCallback(
    async (postId: string, nextCaption: string): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user || !postId) return false;
      const clean = nextCaption.trim().slice(0, 2200);
      try {
        await updateDoc(doc(firestoreDb, 'posts', postId), { caption: clean });
        setFsPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, caption: clean } : p))
        );
        showToast('Post updated');
        return true;
      } catch (err) {
        console.error('Update post caption error:', err);
        showToast('Could not update post caption.');
        return false;
      }
    },
    [showToast]
  );

  const togglePinPost = useCallback(
    (postId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      setPinnedPostId((prev) => {
        const next = prev === postId ? null : postId;
        try {
          if (next) localStorage.setItem(`feed_pinned_post_v1:${uid}`, next);
          else localStorage.removeItem(`feed_pinned_post_v1:${uid}`);
        } catch {
          // ignore
        }
        showToast(next ? 'Pinned to your profile' : 'Unpinned from profile');
        return next;
      });
    },
    [showToast]
  );

  const toggleCloseFriend = useCallback(
    (targetUid: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !targetUid || targetUid === uid) return;
      setCloseFriendIds((prev) => {
        const exists = prev.includes(targetUid);
        const next = exists ? prev.filter((id) => id !== targetUid) : [...prev, targetUid];
        try {
          localStorage.setItem(`feed_close_friends_v1:${uid}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        showToast(exists ? 'Removed from Close Friends' : 'Added to Close Friends');
        return next;
      });
    },
    [showToast]
  );

  const createHighlight = useCallback(
    async (title: string, storyIds: string[]) => {
      const uid = auth.currentUser?.uid;
      const cleanTitle = title.trim().slice(0, 28);
      if (!uid || !cleanTitle || storyIds.length === 0) return;
      const picked = db.stories.filter((story) => storyIds.includes(story.id));
      if (picked.length === 0) return;
      if (picked.some((story) => !story.mediaSrc || story.mediaSrc.length > 450000)) {
        showToast('One selected story is too large to save as a Highlight.');
        return;
      }
      const highlightRef = doc(collection(firestoreDb, 'highlights'));
      const createdAtMs = Date.now();
      const hl: StoryHighlight = {
        id: highlightRef.id,
        userId: uid,
        title: cleanTitle,
        coverSrc: picked[0].mediaSrc,
        items: picked,
      };
      try {
        await setDoc(highlightRef, {
          userId: uid,
          title: cleanTitle,
          createdAtMs,
          updatedAtMs: createdAtMs,
        });
        await Promise.all(picked.map((story, order) => setDoc(
          doc(firestoreDb, 'highlightItems', `${highlightRef.id}_${story.id}`),
          {
            highlightId: highlightRef.id,
            userId: uid,
            storyId: story.id,
            order,
            mediaSrc: story.mediaSrc,
            ...(story.caption ? { caption: story.caption.slice(0, 300) } : {}),
            ...(story.stickerText ? { stickerText: story.stickerText.slice(0, 80) } : {}),
            filter: story.filter || 'normal',
            isCloseFriends: Boolean(story.isCloseFriends),
            durationMs: [5000, 10000, 15000, 30000].includes(Number(story.durationMs)) ? Number(story.durationMs) : 5000,
            createdAtMs: Number(story.createdAtMs) || createdAtMs,
          }
        )));
        showToast(`Created shared Highlight "${cleanTitle}"`);
      } catch (err) {
        console.error('Create Highlight error:', err);
        setUserHighlights((previous) => {
          const next = [hl, ...previous.filter((item) => item.id !== hl.id)];
          try {
            localStorage.setItem(`feed_highlights_v1:${uid}`, JSON.stringify(next));
          } catch {
            // Keep the in-memory copy if local storage is unavailable.
          }
          return next;
        });
        showToast('Highlight saved on this device, but cloud sync failed. Check Firestore Rules.');
      }
      setModal({ type: 'none' });
    },
    [db.stories, showToast]
  );

  const deleteHighlight = useCallback(
    async (highlightId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const items = fsHighlightItems.filter((item) => item.highlightId === highlightId && item.userId === uid);
      try {
        await Promise.all(items.map((item) => deleteDoc(doc(firestoreDb, 'highlightItems', item.id))));
        await deleteDoc(doc(firestoreDb, 'highlights', highlightId));
        showToast('Highlight removed');
      } catch (err) {
        console.error('Delete Highlight error:', err);
        showToast('Could not delete this Highlight. Check Firestore Rules.');
        return;
      }
      setUserHighlights((previous) => {
        const next = previous.filter((item) => item.id !== highlightId);
        try {
          localStorage.setItem(`feed_highlights_v1:${uid}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [fsHighlightItems, showToast]
  );

  const sendTypingPulse = useCallback((recipientId: string, threadId: string, typing: boolean) => {
    const user = auth.currentUser;
    if (!user || !recipientId || recipientId === user.uid || threadId.startsWith('group_')) return;
    const now = Date.now();
    const lastSent = typingSentAtRef.current.get(threadId) ?? 0;
    if (typing && now - lastSent < 3500) return;
    typingSentAtRef.current.set(threadId, typing ? now : 0);
    const sigText = encodeTypingSignal(threadId, typing);
    void addDoc(collection(firestoreDb, 'messages'), {
      threadId: canonicalThreadId(user.uid, recipientId),
      senderId: user.uid,
      recipientId,
      participants: [user.uid, recipientId],
      text: sigText,
      seen: false,
      createdAtMs: Math.floor(now),
    })
      .then((ref) => {
        window.setTimeout(() => {
          void deleteDoc(doc(firestoreDb, 'messages', ref.id)).catch(() => {});
        }, 6500);
      })
      .catch(() => {});
  }, []);

  const allHashtags = useMemo(() => {
    const set = new Set<string>();
    for (const p of fsPosts) {
      if (p.topic) set.add(p.topic.replace(/^#/, '').toLowerCase());
      const matches = p.caption.match(/#[a-zA-Z0-9_]+/g);
      if (matches) matches.forEach((m) => set.add(m.slice(1).toLowerCase()));
    }
    return Array.from(set).slice(0, 40);
  }, [fsPosts]);

  const deletePost = useCallback(
    async (postId: string) => {
      const user = auth.currentUser;
      if (!user) return;
      try {
        await deleteDoc(doc(firestoreDb, 'posts', postId));
        setModal({ type: 'none' });
        showToast('Post deleted');
      } catch (err) {
        console.error('Delete post error:', err);
        showToast('Could not delete post.');
      }
    },
    [showToast]
  );

  const deleteStory = useCallback(
    async (storyId: string) => {
      const user = auth.currentUser;
      if (!user) return;
      try {
        await deleteDoc(doc(firestoreDb, 'stories', storyId));
        setModal({ type: 'none' });
        showToast('Story deleted');
      } catch (err) {
        console.error('Delete story error:', err);
        showToast('Could not delete story.');
      }
    },
    [showToast]
  );

  const toggleFollow = useCallback(
    async (targetUserId: string) => {
      const user = auth.currentUser;
      if (!user || targetUserId === user.uid) return;
      const edgeId = `${user.uid}_${targetUserId}`;
      const currentlyFollowing = fsFollows.some(
        (f) => f.followerId === user.uid && f.targetId === targetUserId
      );
      try {
        const edgeRef = doc(firestoreDb, 'follows', edgeId);
        if (currentlyFollowing) {
          await deleteDoc(edgeRef);
        } else {
          await setDoc(edgeRef, {
            followerId: user.uid,
            targetId: targetUserId,
            createdAtMs: Date.now(),
          });
          void pushNotification(targetUserId, 'follow', 'started following you.');
        }
      } catch (err) {
        console.error('Follow error:', err);
        showToast('Could not update follow status.');
      }
    },
    [fsFollows, pushNotification, showToast]
  );

  const markStoryViewed = useCallback(async (storyId: string) => {
    const user = auth.currentUser;
    if (!user) return;
    if (fsStoryViews.some((v) => v.storyId === storyId && v.ownerId === user.uid)) return;
    try {
      await setDoc(doc(firestoreDb, 'storyViews', `${storyId}_${user.uid}`), {
        storyId,
        ownerId: user.uid,
        createdAtMs: Date.now(),
      });
    } catch {
      // Non-fatal
    }
  }, [fsStoryViews]);

  const toggleLikeStory = useCallback(
    async (storyId: string) => {
      const user = auth.currentUser;
      if (!user) return;
      const likeId = `${storyId}_${user.uid}`;
      const already = fsStoryLikes.some((l) => l.storyId === storyId && l.ownerId === user.uid);
      try {
        const ref = doc(firestoreDb, 'storyLikes', likeId);
        if (already) {
          await deleteDoc(ref);
        } else {
          await setDoc(ref, { storyId, ownerId: user.uid, createdAtMs: Date.now() });
          const st = fsStories.find((s) => s.id === storyId);
          if (st) void pushNotification(st.userId, 'like', 'liked your story.');
        }
      } catch (err) {
        console.error('Story like error:', err);
      }
    },
    [fsStoryLikes, fsStories, pushNotification]
  );

  const startOrOpenThread = useCallback(
    (targetUserId: string) => {
      const tid = canonicalThreadId(db.currentUserId, targetUserId);
      setActiveThreadId(tid);
      setActiveThreadNonce((n) => n + 1);
      return tid;
    },
    [db.currentUserId]
  );

  const sendMessage = useCallback(
    async (
      threadId: string,
      content: { text?: string; imageSrc?: string; sharedPostId?: string; recipientId?: string }
    ): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user) {
        showToast('Please sign in to send messages.');
        return false;
      }
      const trimmedText = content.text?.trim().slice(0, 1000) || '';
      const img = content.imageSrc || '';
      const shared = content.sharedPostId || '';
      if (!trimmedText && !img && !shared) return false;

      // Group Chat message path
      if (threadId.startsWith('group_')) {
        const groupId = threadId.replace(/^group_/, '');
        try {
          await addDoc(collection(firestoreDb, 'groups', groupId, 'messages'), {
            senderId: user.uid,
            ...(trimmedText ? { text: trimmedText } : {}),
            ...(img ? { imageSrc: img } : {}),
            ...(shared ? { sharedPostId: shared } : {}),
            seenByIds: [user.uid],
            createdAtMs: Math.floor(Date.now()),
          });
          void updateDoc(doc(firestoreDb, 'groups', groupId), { updatedAtMs: Math.floor(Date.now()) }).catch(() => {});
          setActiveThreadId(threadId);
          return true;
        } catch (err) {
          console.error('Send group message error:', err);
          showToast('Could not send group message.');
          return false;
        }
      }

      // Resolve recipient UID directly when provided, else from existing thread or canonical thread ID
      let recipientId = content.recipientId && content.recipientId !== user.uid ? content.recipientId : '';
      if (!recipientId) {
        const existing = db.threads.find((t) => t.id === threadId);
        if (existing) {
          recipientId = existing.participantIds.find((id) => id !== user.uid) ?? '';
        }
      }
      if (!recipientId && threadId.startsWith('thread_')) {
        const stripped = threadId.replace(/^thread_/, '');
        const candidate = fsUsers.find(
          (u) =>
            u.id !== user.uid &&
            (stripped === `${u.id}_${user.uid}` || stripped === `${user.uid}_${u.id}`)
        );
        if (candidate) recipientId = candidate.id;
      }
      if (!recipientId || recipientId === user.uid) {
        showToast('Please select a user to message.');
        return false;
      }

      const canonTid = canonicalThreadId(user.uid, recipientId);
      try {
        await addDoc(collection(firestoreDb, 'messages'), {
          threadId: canonTid,
          senderId: user.uid,
          recipientId,
          participants: [user.uid, recipientId],
          ...(trimmedText ? { text: trimmedText } : {}),
          ...(img ? { imageSrc: img } : {}),
          ...(shared ? { sharedPostId: shared } : {}),
          seen: false,
          createdAtMs: Date.now(),
        });
        setActiveThreadId(canonTid);
        return true;
      } catch (err) {
        console.error('Send DM error:', err);
        showToast('Could not send message. Please check your connection and try again.');
        return false;
      }
    },
    [db.threads, fsUsers, showToast]
  );

  const deleteMessage = useCallback(
    async (messageId: string): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user) return false;
      try {
        const tid = activeThreadIdRef.current;
        if (tid.startsWith('group_')) {
          await deleteDoc(doc(firestoreDb, 'groups', tid.replace(/^group_/, ''), 'messages', messageId));
        } else {
          await deleteDoc(doc(firestoreDb, 'messages', messageId));
        }
        showToast('Message unsent');
        return true;
      } catch (err) {
        console.error('Delete DM error:', err);
        showToast('Could not unsend message.');
        return false;
      }
    },
    [showToast]
  );

  const replyToStory = useCallback(
    async (userId: string, text: string): Promise<boolean> => {
      const clean = text.trim();
      if (!clean || userId === auth.currentUser?.uid) return false;
      const tid = startOrOpenThread(userId);
      const ok = await sendMessage(tid, {
        recipientId: userId,
        text: `Replied to story: ${clean}`,
      });
      if (ok) showToast('Reply sent');
      return ok;
    },
    [startOrOpenThread, sendMessage, showToast]
  );

  const toggleMessageReaction = useCallback(
    async (threadId: string, messageId: string, emoji: string): Promise<void> => {
      try {
        if (threadId.startsWith('group_')) {
          const gid = threadId.replace(/^group_/, '');
          const gmsg = (fsGroupMessages[gid] ?? []).find((m) => m.id === messageId);
          if (!gmsg) return;
          await updateDoc(doc(firestoreDb, 'groups', gid, 'messages', messageId), {
            reaction: gmsg.reaction === emoji ? '' : emoji,
          });
          return;
        }
        const msg = fsMessages.find((m) => m.id === messageId);
        if (!msg) return;
        await updateDoc(doc(firestoreDb, 'messages', messageId), {
          reaction: msg.reaction === emoji ? '' : emoji,
        });
      } catch (err) {
        console.error('Reaction error:', err);
        showToast('Could not update reaction.');
      }
    },
    [fsMessages, fsGroupMessages, showToast]
  );

  const markThreadRead = useCallback(
    (threadId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !threadId) return;
      if (threadId.startsWith('group_')) {
        const gid = threadId.replace(/^group_/, '');
        const unread = (fsGroupMessages[gid] ?? []).filter(
          (m) => m.senderId !== uid && !(m.seenByIds ?? []).includes(uid)
        );
        unread.forEach((m) => {
          void updateDoc(doc(firestoreDb, 'groups', gid, 'messages', m.id), {
            seenByIds: arrayUnion(uid),
          }).catch(() => {});
        });
        return;
      }
      const unread = fsMessages.filter(
        (m) =>
          m.recipientId === uid &&
          !m.seen &&
          canonicalThreadId(m.senderId, m.recipientId) === threadId
      );
      unread.forEach((m) => {
        void updateDoc(doc(firestoreDb, 'messages', m.id), { seen: true }).catch(() => {});
      });
    },
    [fsMessages, fsGroupMessages]
  );

  const createGroupChat = useCallback(
    async (payload: { name: string; memberIds: string[]; createdByLink: boolean }): Promise<string | null> => {
      const user = auth.currentUser;
      if (!user) {
        showToast('Please sign in to create a group.');
        return null;
      }
      const cleanName = payload.name.trim().slice(0, 80);
      if (!cleanName) {
        showToast('Enter a group name.');
        return null;
      }
      const members = Array.from(new Set([user.uid, ...payload.memberIds.filter(Boolean)]));
      const now = Date.now();
      const inviteCode = generateInviteCode();
      try {
        const ref = await addDoc(collection(firestoreDb, 'groups'), {
          name: cleanName,
          adminId: user.uid,
          memberIds: members,
          inviteCode,
          createdByLink: payload.createdByLink,
          createdAtMs: now,
          updatedAtMs: now,
        });
        const gTid = `group_${ref.id}`;
        setActiveThreadId(gTid);
        setActiveThreadNonce((n) => n + 1);
        setRouteState('messages');
        showToast(payload.createdByLink ? `Created "${cleanName}" with invite link` : `Created group "${cleanName}"`);
        return gTid;
      } catch (err) {
        console.error('Create group error:', err);
        showToast('Could not create group chat.');
        return null;
      }
    },
    [showToast]
  );

  const joinGroupByLink = useCallback(
    async (groupId: string, inviteCode?: string): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user || !groupId) return false;
      try {
        const ref = doc(firestoreDb, 'groups', groupId);
        const snap = await getDocFromServer(ref);
        if (!snap.exists()) {
          showToast('Group invite link is no longer active.');
          return false;
        }
        const data = snap.data();
        if (!data.createdByLink) {
          showToast('This group does not accept invite links.');
          return false;
        }
        if (data.inviteCode && data.inviteCode !== inviteCode) {
          showToast('Invalid group invite link.');
          return false;
        }
        const members = Array.isArray(data.memberIds) ? data.memberIds.map(String) : [];
        if (!members.includes(user.uid)) {
          await updateDoc(ref, {
            memberIds: arrayUnion(user.uid),
            updatedAtMs: Date.now(),
          });
        }
        setActiveThreadId(`group_${groupId}`);
        setActiveThreadNonce((n) => n + 1);
        setRouteState('messages');
        showToast(`Joined "${String(data.name || 'Group')}"`);
        return true;
      } catch (err) {
        console.error('Join group error:', err);
        showToast('Could not join group.');
        return false;
      }
    },
    [showToast]
  );

  const renameGroup = useCallback(
    async (groupThreadId: string, newName: string): Promise<boolean> => {
      const user = auth.currentUser;
      const cleanName = newName.trim().slice(0, 80);
      if (!user || !groupThreadId.startsWith('group_') || !cleanName) return false;
      const groupId = groupThreadId.replace(/^group_/, '');
      try {
        await updateDoc(doc(firestoreDb, 'groups', groupId), {
          name: cleanName,
          updatedAtMs: Date.now(),
        });
        showToast(`Renamed group to "${cleanName}"`);
        return true;
      } catch (err) {
        console.error('Rename group error:', err);
        showToast('Only the group admin can rename this group.');
        return false;
      }
    },
    [showToast]
  );

  const addGroupMembers = useCallback(
    async (groupThreadId: string, memberIds: string[]): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user || !groupThreadId.startsWith('group_') || memberIds.length === 0) return false;
      const groupId = groupThreadId.replace(/^group_/, '');
      try {
        await updateDoc(doc(firestoreDb, 'groups', groupId), {
          memberIds: arrayUnion(...memberIds),
          updatedAtMs: Date.now(),
        });
        showToast(memberIds.length === 1 ? 'Added 1 member to group' : `Added ${memberIds.length} members to group`);
        return true;
      } catch (err) {
        console.error('Add group members error:', err);
        showToast('Only the group admin can add members.');
        return false;
      }
    },
    [showToast]
  );

  const setThreadRequestState = useCallback(
    async (threadId: string, state: ChatRequestPref | 'clear') => {
      const user = auth.currentUser;
      if (!user || !threadId || threadId.startsWith('group_')) return;
      try {
        const ref = doc(firestoreDb, 'users', user.uid, 'chatPrefs', threadId);
        if (state === 'clear') {
          await deleteDoc(ref);
        } else {
          await setDoc(ref, { state, updatedAtMs: Date.now() });
        }
        showToast(state === 'hidden' ? 'Moved to Hidden Requests' : state === 'accepted' ? 'Request accepted' : 'Moved to Requests');
      } catch (err) {
        console.error('Request pref error:', err);
        showToast('Could not update request.');
      }
    },
    [showToast]
  );

  const setDmMuted = useCallback((muted: boolean) => {
    setDmMutedState(muted);
    try {
      localStorage.setItem(DM_MUTED_KEY, String(muted));
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleDmMuted = useCallback(() => {
    setDmMuted(!dmMutedRef.current);
  }, [setDmMuted]);

  // Auto-join group when arriving via ?join=<groupId>&code=<inviteCode>
  useEffect(() => {
    if (!authUser) return;
    const url = new URL(window.location.href);
    const joinGid = url.searchParams.get('join');
    if (!joinGid) return;
    const code = url.searchParams.get('code') || undefined;
    url.searchParams.delete('join');
    url.searchParams.delete('code');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    void joinGroupByLink(joinGid, code);
  }, [authUser, joinGroupByLink]);

  // Capture scanned QR / profile link (?user=<username> or ?uid=<uid>) even before sign-in
  useEffect(() => {
    const url = new URL(window.location.href);
    const targetUsername = url.searchParams.get('user')?.trim().replace(/^@/, '');
    const targetUid = url.searchParams.get('uid')?.trim();
    if (!targetUsername && !targetUid) return;
    try {
      sessionStorage.setItem(
        'feed_pending_profile_v1',
        JSON.stringify({ username: targetUsername || '', uid: targetUid || '' })
      );
    } catch {
      // ignore storage errors
    }
    url.searchParams.delete('user');
    url.searchParams.delete('uid');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  }, []);

  // Automatically navigate to the scanned user's Profile once signed in & users loaded
  useEffect(() => {
    if (!authUser || fsUsers.length === 0) return;
    let raw = '';
    try {
      raw = sessionStorage.getItem('feed_pending_profile_v1') || '';
    } catch {
      return;
    }
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { username?: string; uid?: string };
      const match =
        (parsed.uid ? fsUsers.find((u) => u.id === parsed.uid) : undefined) ||
        (parsed.username
          ? fsUsers.find((u) => u.username.toLowerCase() === parsed.username!.toLowerCase())
          : undefined);
      if (match) {
        sessionStorage.removeItem('feed_pending_profile_v1');
        setProfileUserId(match.id);
        setProfileTab('posts');
        setRouteState('profile');
        showToast(`Opened @${match.username}'s profile`);
      }
    } catch {
      sessionStorage.removeItem('feed_pending_profile_v1');
    }
  }, [authUser, fsUsers, showToast]);

  const markNotificationsRead = useCallback(() => {
    const unread = fsNotifications.filter((n) => !n.read);
    unread.forEach((n) => {
      void updateDoc(doc(firestoreDb, 'notifications', n.id), { read: true }).catch(() => {});
    });
  }, [fsNotifications]);

  const createPost = useCallback(
    async (payload: CreatePostPayload) => {
      const user = auth.currentUser;
      if (!user) return;
      const now = Date.now();
      const safeUsername = normalizeUsername(currentUser.username, user.email, user.uid);
      const safeAlt = formatCleanAltText(payload.caption, 'Shared photo', 160);
      const cleanImages = payload.images.slice(0, 7);
      const media: PostMedia[] = cleanImages.map((src, idx) => ({
        id: `m-${now}-${idx}`,
        type: payload.mediaType === 'video' ? 'video' : 'image',
        src,
        alt: safeAlt,
        filter: payload.filter,
        brightness: payload.brightness,
        contrast: payload.contrast,
        saturate: payload.saturate,
      }));
      const cleanPoll = (payload.pollOptions ?? [])
        .map((opt) => opt.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 4);
      const cleanCaption = payload.caption.trim().slice(0, 2200);
      const cleanTopic = payload.topic?.trim().slice(0, 40) || '';
      const cleanQuote = payload.quotedPostId?.trim().slice(0, 128) || '';

      if (media.length === 0 && !cleanCaption && cleanPoll.length < 2 && !cleanQuote) {
        showToast('Write something or add a photo to post.');
        return;
      }

      const kind: Post['kind'] =
        media.length > 1
          ? 'carousel'
          : media.length === 0
          ? 'thread'
          : payload.kind === 'thread'
          ? 'thread'
          : 'post';

      try {
        const ref = await addDoc(collection(firestoreDb, 'posts'), {
          authorId: user.uid,
          authorUsername: safeUsername,
          authorName: currentUser.fullName.slice(0, 80),
          authorAvatar: currentUser.avatar.slice(0, 200000),
          kind,
          media,
          aspect: payload.aspect,
          caption: cleanCaption,
          ...(cleanTopic ? { topic: cleanTopic } : {}),
          location: payload.location.trim().slice(0, 120),
          category: (payload.category || cleanTopic || 'General').slice(0, 40),
          ...(cleanQuote ? { quotedPostId: cleanQuote } : {}),
          ...(cleanPoll.length >= 2 ? { pollOptions: cleanPoll } : {}),
          commentsDisabled: payload.commentsDisabled,
          isPublic: true,
          timestampMs: now,
        });
        setModal({ type: 'none' });
        setRouteState('home');
        showToast(cleanQuote ? 'Quote posted' : kind === 'thread' ? 'Posted to Feed' : 'Your post has been shared');
        return ref.id;
      } catch (err) {
        console.error('Create post error:', err);
        showToast('Failed to publish. Try a smaller photo or try again.');
        throw err;
      }
    },
    [currentUser, showToast]
  );

  const createStory = useCallback(
    async (payload: CreateStoryPayload) => {
      const user = auth.currentUser;
      if (!user) return;
      const safeUsername = normalizeUsername(currentUser.username, user.email, user.uid);
      try {
        await addDoc(collection(firestoreDb, 'stories'), {
          authorId: user.uid,
          authorUsername: safeUsername,
          authorAvatar: currentUser.avatar.slice(0, 200000),
          mediaSrc: payload.mediaSrc,
          caption: payload.caption.trim().slice(0, 300),
          stickerText: payload.stickerText.trim().slice(0, 80),
          filter: payload.filter,
          isCloseFriends: payload.isCloseFriends,
          durationMs: [5000, 10000, 15000, 30000].includes(payload.durationMs) ? payload.durationMs : 5000,
          isPublic: true,
          createdAtMs: Date.now(),
        });
        setModal({ type: 'none' });
        setRouteState('home');
        showToast('Added to your story');
      } catch (err) {
        console.error('Create story error:', err);
        showToast('Failed to share story. Please try again.');
        throw err;
      }
    },
    [currentUser, showToast]
  );

  const checkUsernameAvailability = useCallback(
    async (rawUsername: string): Promise<{ available: boolean; normalized: string; error?: string }> => {
      const check = validateUsernameInput(rawUsername);
      if (check.error) {
        return { available: false, normalized: check.normalized, error: check.error };
      }
      const handle = check.normalized;
      const myUid = auth.currentUser?.uid;
      if (myUid && handle === currentUser.username.toLowerCase()) {
        return { available: true, normalized: handle };
      }
      if (fsUsers.some((u) => u.id !== myUid && u.username.toLowerCase() === handle)) {
        return { available: false, normalized: handle, error: `Username "@${handle}" is already taken.` };
      }
      try {
        const taken = await isUsernameTakenOnServer(handle, myUid);
        if (taken) {
          return { available: false, normalized: handle, error: `Username "@${handle}" is already taken.` };
        }
      } catch {
        // If offline, rely on local cache check above
      }
      return { available: true, normalized: handle };
    },
    [currentUser.username, fsUsers]
  );

  const updateProfile = useCallback(
    async (
      updates: Partial<Pick<User, 'fullName' | 'username' | 'bio' | 'website' | 'category' | 'avatar'>>
    ) => {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('Please sign in to update your profile.');
      }

      const fallbackHandle = normalizeUsername(currentUser.username, user.email, user.uid);
      const rawNextUsername = updates.username !== undefined ? updates.username : currentUser.username;
      let cleanUsername = fallbackHandle;

      if (updates.username !== undefined) {
        const check = validateUsernameInput(rawNextUsername);
        if (check.error || !check.normalized) {
          const msg = check.error || 'Please enter a valid username.';
          showToast(msg);
          throw new Error(msg);
        }
        cleanUsername = check.normalized;
      }

      // Prevent changing to a username already owned by another account
      if (cleanUsername !== currentUser.username.toLowerCase()) {
        const localTaken = fsUsers.some(
          (u) => u.id !== user.uid && u.username.toLowerCase() === cleanUsername
        );
        let serverTaken = localTaken;
        if (!serverTaken) {
          try {
            serverTaken = await isUsernameTakenOnServer(cleanUsername, user.uid);
          } catch {
            // Fall back to local state if temporarily offline
          }
        }
        if (serverTaken) {
          const msg = `This username "@${cleanUsername}" isn't available. Please try another.`;
          showToast(msg);
          throw new Error(msg);
        }
      }

      const rawFullName = (updates.fullName ?? currentUser.fullName).trim().slice(0, 80);
      const nextFullName = rawFullName || cleanUsername;
      const nextBio = (updates.bio ?? currentUser.bio).slice(0, 300);
      const nextCategory = (updates.category ?? currentUser.category ?? '').slice(0, 50);
      const nextWebsite = (updates.website ?? currentUser.website ?? '').slice(0, 120);

      let nextAvatar: string;
      try {
        nextAvatar = await ensureAvatarDataUrlFits(
          updates.avatar ?? currentUser.avatar,
          180000
        );
      } catch (avatarErr) {
        const msg = avatarErr instanceof Error ? avatarErr.message : 'Profile photo could not be processed.';
        showToast(msg);
        throw new Error(msg);
      }

      const mutableFields = {
        username: cleanUsername,
        fullName: nextFullName,
        avatar: nextAvatar,
        bio: nextBio,
        category: nextCategory,
        website: nextWebsite,
        isOnline: true,
        updatedAtMs: Math.floor(Date.now()),
      };

      const userRef = doc(firestoreDb, 'users', user.uid);
      try {
        // NEVER include immutable fields (uid, verified, followersCount) on update:
        // firestore.rules rejects updates if followersCount differs from the stored value.
        let exists: boolean | null = null;
        try {
          const snap = await getDocFromServer(userRef);
          exists = snap.exists();
        } catch {
          exists = null;
        }

        if (exists === false) {
          await setDoc(userRef, {
            uid: user.uid,
            ...mutableFields,
            verified: false,
            followersCount: 0,
            note: '',
          });
        } else {
          try {
            await updateDoc(userRef, mutableFields);
          } catch (updateErr) {
            const code =
              typeof updateErr === 'object' && updateErr !== null && 'code' in updateErr
                ? String((updateErr as { code: string }).code)
                : '';
            if (code === 'not-found') {
              await setDoc(userRef, {
                uid: user.uid,
                ...mutableFields,
                verified: false,
                followersCount: 0,
                note: '',
              });
            } else {
              throw updateErr;
            }
          }
        }

        if (cleanUsername !== currentUser.username.toLowerCase()) {
          void claimUsernameLock(cleanUsername, user.uid);
        }

        // Immediately reflect updated profile in local state so UI never lags
        setFsUsers((prev) => {
          const idx = prev.findIndex((u) => u.id === user.uid);
          if (idx === -1) {
            return [
              ...prev,
              {
                id: user.uid,
                username: cleanUsername,
                fullName: nextFullName,
                avatar: nextAvatar,
                bio: nextBio,
                category: nextCategory || undefined,
                website: nextWebsite || undefined,
                verified: false,
                followersCount: 0,
                followingIds: [],
                followerIds: [],
                isOnline: true,
              },
            ];
          }
          const copy = [...prev];
          copy[idx] = {
            ...copy[idx],
            username: cleanUsername,
            fullName: nextFullName,
            avatar: nextAvatar,
            bio: nextBio,
            category: nextCategory || undefined,
            website: nextWebsite || undefined,
            isOnline: true,
          };
          return copy;
        });

        try {
          const authUpdates: { displayName: string; photoURL?: string } = {
            displayName: nextFullName,
          };
          if (/^https?:\/\//i.test(nextAvatar) && nextAvatar.length <= 2000) {
            authUpdates.photoURL = nextAvatar;
          }
          await updateFirebaseProfile(user, authUpdates);
        } catch {
          // Non-fatal Firebase Auth profile sync
        }

        setModal({ type: 'none' });
        showToast('Profile saved');
      } catch (err) {
        console.error('Update profile error:', err);
        const msg =
          err instanceof Error && err.message.includes('permission')
            ? 'Permission denied while saving profile. Please sign in again.'
            : 'Could not save profile changes. Please try again.';
        showToast(msg);
        throw new Error(msg);
      }
    },
    [currentUser, fsUsers, showToast]
  );

  const updateNote = useCallback(
    async (noteText: string) => {
      const user = auth.currentUser;
      if (!user) return;
      const cleanNote = noteText.trim().slice(0, 60);
      try {
        await updateDoc(doc(firestoreDb, 'users', user.uid), {
          note: cleanNote,
          updatedAtMs: Math.floor(Date.now()),
        });
        setFsUsers((prev) =>
          prev.map((u) => (u.id === user.uid ? { ...u, note: cleanNote || undefined } : u))
        );
        setModal({ type: 'none' });
        showToast(cleanNote ? 'Note shared' : 'Note cleared');
      } catch (err) {
        console.error('Update note error:', err);
        showToast('Could not update note.');
      }
    },
    [showToast]
  );

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => [clean, ...prev.filter((x) => x !== clean)].slice(0, 8));
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((prev) => prev.filter((x) => x !== term));
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  const registerSignalHandler = useCallback(
    (
      handler: (msg: { id: string; senderId: string; recipientId: string; text: string; createdAtMs: number }) => void
    ) => {
      signalHandlerRef.current = handler;
      return () => {
        if (signalHandlerRef.current === handler) {
          signalHandlerRef.current = null;
        }
      };
    },
    []
  );

  const sendSignalDoc = useCallback(async (recipientId: string, text: string): Promise<string | null> => {
    const user = auth.currentUser;
    if (!user || !recipientId || recipientId === user.uid || !text || text.length > 1000) {
      return null;
    }
    try {
      const ref = await addDoc(collection(firestoreDb, 'messages'), {
        threadId: canonicalThreadId(user.uid, recipientId),
        senderId: user.uid,
        recipientId,
        participants: [user.uid, recipientId],
        text,
        seen: false,
        createdAtMs: Math.floor(Date.now()),
      });
      return ref.id;
    } catch (err) {
      console.error('Signal doc error:', err);
      return null;
    }
  }, []);

  const deleteSignalDocs = useCallback(async (docIds: string[]): Promise<void> => {
    const unique = Array.from(new Set(docIds.filter(Boolean)));
    await Promise.all(
      unique.map((id) => deleteDoc(doc(firestoreDb, 'messages', id)).catch(() => {}))
    );
  }, []);

  const sendCallLog = useCallback(async (recipientId: string, entry: CallLogEntry): Promise<void> => {
    const user = auth.currentUser;
    if (!user || !recipientId || recipientId === user.uid) return;
    try {
      await addDoc(collection(firestoreDb, 'messages'), {
        threadId: canonicalThreadId(user.uid, recipientId),
        senderId: user.uid,
        recipientId,
        participants: [user.uid, recipientId],
        text: encodeCallLog(entry),
        seen: false,
        createdAtMs: Math.floor(Date.now()),
      });
    } catch (err) {
      console.warn('Call log write skipped:', err);
    }
  }, []);

  const value: InstagramContextValue = {
    db,
    currentUser,
    authUser,
    authReady,
    authScreenMode,
    setAuthScreenMode,
    openAuthGate,
    authBannerUrl,
    dismissAuthBanner: () => setAuthBannerUrl(null),
    route,
    setRoute,
    drawer,
    setDrawer,
    profileUserId,
    profileTab,
    setProfileTab,
    openProfile,
    exploreTag,
    openExploreTag,
    activeThreadId,
    activeThreadNonce,
    setActiveThreadId,
    modal,
    setModal,
    toast,
    showToast,
    typingThreadIds,
    getUser,
    getUserByUsername,
    isFollowing,
    signInWithGoogle,
    completeGoogleHandoff,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    signOutAccount,
    toggleTheme,
    toggleLikePost,
    toggleRepost,
    votePoll,
    toggleSavePost,
    createCollection,
    addComment,
    toggleLikeComment,
    deleteComment,
    deletePost,
    updatePostCaption,
    pinnedPostId,
    togglePinPost,
    closeFriendIds,
    toggleCloseFriend,
    createHighlight,
    deleteHighlight,
    sendTypingPulse,
    dmKeyControlDocs,
    allHashtags,
    claimFreeVerification,
    verificationExpiresAtMs,
    deleteStory,
    toggleFollow,
    markStoryViewed,
    toggleLikeStory,
    replyToStory,
    createPost,
    createStory,
    sendMessage,
    deleteMessage,
    startOrOpenThread,
    toggleMessageReaction,
    markThreadRead,
    createGroupChat,
    joinGroupByLink,
    renameGroup,
    addGroupMembers,
    setThreadRequestState,
    dmMuted,
    setDmMuted,
    toggleDmMuted,
    markNotificationsRead,
    updateProfile,
    checkUsernameAvailability,
    updateNote,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    registerSignalHandler,
    sendSignalDoc,
    deleteSignalDocs,
    sendCallLog,
  };

  return <InstagramContext.Provider value={value}>{children}</InstagramContext.Provider>;
};

export function useInstagram(): InstagramContextValue {
  const ctx = useContext(InstagramContext);
  if (!ctx) throw new Error('useInstagram must be used within InstagramProvider');
  return ctx;
}

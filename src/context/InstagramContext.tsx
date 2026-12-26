import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateFirebaseProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDocFromServer,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { createInitialDemoDatabase } from '../data/seedData';
import { auth, firestoreDb, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { formatRelativeTime } from '../services/instagramApi';
import type {
  AspectChoice,
  Comment,
  DemoDatabase,
  DirectMessage,
  DrawerPanel,
  MessageThread,
  NavRoute,
  PhotoFilter,
  Post,
  PostMedia,
  ReelMotionTheme,
  SavedCollection,
  StoryHighlight,
  StoryItem,
  ThemeMode,
  User,
} from '../types/instagram';

export interface CreatePostPayload {
  kind: 'post' | 'carousel' | 'reel';
  images: string[];
  aspect: AspectChoice;
  filter: PhotoFilter;
  brightness: number;
  contrast: number;
  saturate: number;
  caption: string;
  location: string;
  category: string;
  commentsDisabled: boolean;
  reelTheme?: ReelMotionTheme;
}

export interface CreateStoryPayload {
  mediaSrc: string;
  caption: string;
  stickerText: string;
  filter: PhotoFilter;
  isCloseFriends: boolean;
}

export type ActiveModal =
  | { type: 'none' }
  | { type: 'post'; postId: string }
  | { type: 'story'; userId: string; highlight?: StoryHighlight }
  | { type: 'create'; initialMode?: 'post' | 'story' | 'reel' }
  | { type: 'share'; postId: string }
  | { type: 'likes'; postId: string }
  | { type: 'followers'; userId: string; tab: 'followers' | 'following' }
  | { type: 'editProfile' }
  | { type: 'switchAccount' }
  | { type: 'newMessage' }
  | { type: 'suggestions' }
  | { type: 'noteEditor' }
  | { type: 'notifications' };

export type AuthScreenMode = 'login' | 'signup' | 'forgot';

interface AuthActionResult {
  ok: boolean;
  error?: string;
}

interface SignUpPayload {
  email: string;
  password: string;
  fullName: string;
  username: string;
}

interface InstagramContextValue {
  db: DemoDatabase;
  currentUser: User;
  authUser: FirebaseUser | null;
  authReady: boolean;
  guestMode: boolean;
  authScreenMode: AuthScreenMode;
  setAuthScreenMode: (m: AuthScreenMode) => void;
  enterGuestPreview: () => void;
  openAuthGate: (mode?: AuthScreenMode) => void;
  authBannerUrl: string | null;
  dismissAuthBanner: () => void;
  route: NavRoute;
  setRoute: (r: NavRoute) => void;
  drawer: DrawerPanel;
  setDrawer: (d: DrawerPanel) => void;
  profileUserId: string;
  openProfile: (userId: string) => void;
  exploreTag: string | null;
  openExploreTag: (tag: string | null) => void;
  activeThreadId: string;
  setActiveThreadId: (id: string) => void;
  modal: ActiveModal;
  setModal: (m: ActiveModal) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  typingThreadIds: Record<string, boolean>;

  getUser: (userId: string) => User | undefined;
  getUserByUsername: (username: string) => User | undefined;
  isFollowing: (targetId: string) => boolean;

  signInWithGoogle: () => Promise<FirebaseUser | null>;
  signInWithEmail: (identifier: string, password: string) => Promise<AuthActionResult>;
  signUpWithEmail: (payload: SignUpPayload) => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  signOutAccount: () => Promise<void>;
  toggleTheme: () => void;
  toggleLikePost: (postId: string, forceLike?: boolean) => void;
  toggleSavePost: (postId: string, collectionId?: string) => void;
  createCollection: (name: string, initialPostId?: string) => void;
  addComment: (postId: string, text: string) => void;
  toggleLikeComment: (postId: string, commentId: string) => void;
  deletePost: (postId: string) => void;
  toggleFollow: (targetUserId: string) => void;
  markStoryViewed: (storyId: string) => void;
  toggleLikeStory: (storyId: string) => void;
  replyToStory: (userId: string, text: string) => void;
  createPost: (payload: CreatePostPayload) => void;
  createStory: (payload: CreateStoryPayload) => void;
  sendMessage: (threadId: string, content: { text?: string; imageSrc?: string; sharedPostId?: string }) => void;
  startOrOpenThread: (targetUserId: string) => string;
  toggleMessageReaction: (threadId: string, messageId: string, emoji: string) => void;
  markThreadRead: (threadId: string) => void;
  markNotificationsRead: () => void;
  updateProfile: (updates: Partial<Pick<User, 'fullName' | 'username' | 'bio' | 'website' | 'category' | 'avatar'>>) => void;
  updateNote: (noteText: string) => void;
  addRecentSearch: (term: string) => void;
  removeRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;
}

const InstagramContext = createContext<InstagramContextValue | null>(null);

const SHOWCASE_SEED = createInitialDemoDatabase();

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]);

function isPermissionDenied(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: string }).code)
      : '';
  return (
    code.includes('permission-denied') ||
    msg.toLowerCase().includes('missing or insufficient permissions') ||
    msg.toLowerCase().includes('permission-denied')
  );
}

function handleSnapshotError(err: unknown, path: string): void {
  if (isPermissionDenied(err)) {
    console.warn(`Firestore listener "${path}" fell back to local showcase data (permission-denied).`);
    return;
  }
  console.warn(`Firestore listener "${path}" warning:`, err);
}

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
      return 'Email/Password sign-in is not yet enabled on the airseeds Firebase project. Use Explore Feed demo or enable it in Firebase Authentication.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication (airseeds). Add it under Authorized domains or explore the Feed demo.';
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
  const base = (email?.split('@')[0] || name || `user_${uid.slice(0, 6)}`)
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '');
  return base.slice(0, 32) || `feed_${uid.slice(0, 6)}`;
}

function canonicalThreadId(uidA: string, uidB: string): string {
  return uidA < uidB ? `thread_${uidA}_${uidB}` : `thread_${uidB}_${uidA}`;
}

export const InstagramProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [demoDb, setDemoDb] = useState<DemoDatabase>(() => createInitialDemoDatabase());
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [authScreenMode, setAuthScreenMode] = useState<AuthScreenMode>('login');
  const [authBannerUrl, setAuthBannerUrl] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>('light');

  // Firestore live state (populated strictly while authenticated)
  const [fsUsers, setFsUsers] = useState<User[]>([]);
  const [fsFollowingIds, setFsFollowingIds] = useState<string[]>([]);
  const [fsPosts, setFsPosts] = useState<Post[]>([]);
  const [fsComments, setFsComments] = useState<Comment[]>([]);
  const [fsLikes, setFsLikes] = useState<{ postId: string; ownerId: string }[]>([]);
  const [fsSaves, setFsSaves] = useState<{ postId: string; ownerId: string }[]>([]);
  const [fsCollectionsMeta, setFsCollectionsMeta] = useState<
    { id: string; ownerId: string; name: string }[]
  >([]);
  const [fsCollectionItems, setFsCollectionItems] = useState<
    { collectionId: string; postId: string }[]
  >([]);
  const [fsStories, setFsStories] = useState<StoryItem[]>([]);
  const [fsMessages, setFsMessages] = useState<
    {
      id: string;
      threadId: string;
      senderId: string;
      recipientId: string;
      text?: string;
      imageSrc?: string;
      sharedPostId?: string;
      createdAtMs: number;
    }[]
  >([]);

  const [viewedStoryIds, setViewedStoryIds] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(SHOWCASE_SEED.recentSearches);
  const [readNotifications, setReadNotifications] = useState(false);

  const [route, setRouteState] = useState<NavRoute>('home');
  const [drawer, setDrawer] = useState<DrawerPanel>('none');
  const [profileUserId, setProfileUserId] = useState<string>(SHOWCASE_SEED.currentUserId);
  const [exploreTag, setExploreTag] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string>(SHOWCASE_SEED.threads[0]?.id ?? '');
  const [modal, setModal] = useState<ActiveModal>({ type: 'none' });
  const [toast, setToast] = useState<string | null>(null);
  const [typingThreadIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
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

  // 127.0.0.1 -> localhost redirect guard on load
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.hostname === '127.0.0.1') {
      url.hostname = 'localhost';
      window.location.replace(url.toString());
    }
  }, []);

  // Firebase Auth & scoped Firestore listeners
  useEffect(() => {
    let unsubs: Unsubscribe[] = [];

    const clearListeners = () => {
      unsubs.forEach((fn) => fn());
      unsubs = [];
      setFsUsers([]);
      setFsFollowingIds([]);
      setFsPosts([]);
      setFsComments([]);
      setFsLikes([]);
      setFsSaves([]);
      setFsCollectionsMeta([]);
      setFsCollectionItems([]);
      setFsStories([]);
      setFsMessages([]);
    };

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      clearListeners();
      setAuthUser(user);
      setAuthReady(true);

      if (!user) {
        setProfileUserId(SHOWCASE_SEED.currentUserId);
        return;
      }

      setAuthBannerUrl(null);
      setProfileUserId(user.uid);

      const userRef = doc(firestoreDb, 'users', user.uid);
      try {
        const snap = await getDocFromServer(userRef);
        if (!snap.exists()) {
          const defaultHandle = normalizeUsername(user.displayName, user.email, user.uid);
          await setDoc(userRef, {
            uid: user.uid,
            username: defaultHandle,
            fullName: (user.displayName || defaultHandle).slice(0, 80),
            avatar: (user.photoURL || '/images/avatar-alex.jpg').slice(0, 200000),
            bio: 'Sharing moments on Feed.',
            category: 'Creator',
            website: '',
            verified: false,
            followersCount: 1,
            note: '',
            isOnline: true,
            updatedAtMs: Date.now(),
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('the client is offline')) {
          console.error('Firestore connectivity check failed: client appears offline.', err);
        }
      }

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'users'),
          (snap) => {
            const list: User[] = snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                username: String(data.username || 'creator'),
                fullName: String(data.fullName || 'Feed Creator'),
                avatar: String(data.avatar || '/images/avatar-alex.jpg'),
                bio: String(data.bio || ''),
                category: data.category ? String(data.category) : undefined,
                website: data.website ? String(data.website) : undefined,
                verified: Boolean(data.verified),
                followersCount: Number(data.followersCount || 0),
                followingIds: [],
                followerIds: [],
                note: data.note ? String(data.note) : undefined,
                isOnline: Boolean(data.isOnline),
              };
            });
            setFsUsers(list);
          },
          (err) => handleSnapshotError(err, 'users')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'users', user.uid, 'following'),
          (snap) => {
            setFsFollowingIds(snap.docs.map((d) => String(d.data().targetId || d.id)));
          },
          (err) => handleSnapshotError(err, `users/${user.uid}/following`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'posts'), where('isPublic', '==', true)),
          (snap) => {
            const list: Post[] = snap.docs.map((d) => {
              const data = d.data();
              const ts = Number(data.timestampMs || Date.now());
              return {
                id: d.id,
                userId: String(data.authorId),
                kind: (data.kind as Post['kind']) || 'post',
                media: Array.isArray(data.media) ? (data.media as PostMedia[]) : [],
                aspect: (data.aspect as AspectChoice) || '4/5',
                caption: String(data.caption || ''),
                location: data.location ? String(data.location) : undefined,
                category: String(data.category || 'Photography'),
                audioTitle: data.audioTitle ? String(data.audioTitle) : undefined,
                tags: [],
                likedByIds: [],
                savedByUserIds: [],
                comments: [],
                commentsDisabled: Boolean(data.commentsDisabled),
                createdAt: formatRelativeTime(ts),
                timestampMs: ts,
              };
            });
            setFsPosts(list);
          },
          (err) => handleSnapshotError(err, 'posts')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'comments'),
          (snap) => {
            const list: Comment[] = snap.docs.map((d) => {
              const data = d.data();
              const ts = Number(data.createdAtMs || Date.now());
              return {
                id: d.id,
                postId: String(data.postId),
                userId: String(data.authorId),
                text: String(data.text || ''),
                createdAt: formatRelativeTime(ts),
                likedByIds: [],
              };
            });
            setFsComments(list);
          },
          (err) => handleSnapshotError(err, 'comments')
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
          (err) => handleSnapshotError(err, 'likes')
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
          (err) => handleSnapshotError(err, 'saves')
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
          (err) => handleSnapshotError(err, 'collections')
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
          (err) => handleSnapshotError(err, 'collections/items')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'stories'), where('isPublic', '==', true)),
          (snap) => {
            setFsStories(
              snap.docs.map((d) => {
                const data = d.data();
                const ts = Number(data.createdAtMs || Date.now());
                return {
                  id: d.id,
                  userId: String(data.authorId),
                  mediaSrc: String(data.mediaSrc || ''),
                  caption: data.caption ? String(data.caption) : undefined,
                  stickerText: data.stickerText ? String(data.stickerText) : undefined,
                  filter: (data.filter as PhotoFilter) || 'normal',
                  isCloseFriends: Boolean(data.isCloseFriends),
                  createdAt: formatRelativeTime(ts),
                  viewedByIds: [],
                  likedByIds: [],
                };
              })
            );
          },
          (err) => handleSnapshotError(err, 'stories')
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(firestoreDb, 'messages'),
            where('participants', 'array-contains', user.uid)
          ),
          (snap) => {
            setFsMessages(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  threadId: String(data.threadId),
                  senderId: String(data.senderId),
                  recipientId: String(data.recipientId),
                  text: data.text ? String(data.text) : undefined,
                  imageSrc: data.imageSrc ? String(data.imageSrc) : undefined,
                  sharedPostId: data.sharedPostId ? String(data.sharedPostId) : undefined,
                  createdAtMs: Number(data.createdAtMs || Date.now()),
                };
              })
            );
          },
          (err) => handleSnapshotError(err, 'messages')
        )
      );
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
  }, []);

  const enterGuestPreview = useCallback(() => {
    setGuestMode(true);
    setDrawer('none');
    setModal({ type: 'none' });
  }, []);

  const openAuthGate = useCallback((mode: AuthScreenMode = 'login') => {
    setGuestMode(false);
    setAuthScreenMode(mode);
    setDrawer('none');
    setModal({ type: 'none' });
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<FirebaseUser | null> => {
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return null;
    }

    if (window.self !== window.top) {
      setAuthBannerUrl(standaloneUrl.toString());
    }

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setAuthBannerUrl(null);
      setGuestMode(false);
      showToast(`Signed in as ${cred.user.displayName || cred.user.email || 'creator'}`);
      return cred.user;
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (POPUP_FALLBACK_CODES.has(code) || window.self !== window.top) {
        setAuthBannerUrl(standaloneUrl.toString());
        showToast('Open in a browser tab to complete Google Sign-In');
      } else {
        showToast(mapAuthErrorMessage(err));
      }
      return null;
    }
  }, [showToast]);

  const signInWithEmail = useCallback(
    async (identifier: string, password: string): Promise<AuthActionResult> => {
      const raw = identifier.trim();
      if (!raw || !password) {
        return { ok: false, error: 'Please enter both your email and password.' };
      }
      if (!raw.includes('@')) {
        return {
          ok: false,
          error:
            'Please enter the email address associated with your account, or continue with Google.',
        };
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, raw, password);
        setGuestMode(false);
        setModal({ type: 'none' });
        showToast(`Welcome back, ${cred.user.displayName || cred.user.email || 'creator'}`);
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
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      if (payload.password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      if (!fullName) {
        return { ok: false, error: 'Please enter your full name.' };
      }

      try {
        const cred = await createUserWithEmailAndPassword(auth, email, payload.password);
        const cleanHandle = normalizeUsername(rawUsername || fullName, email, cred.user.uid);
        try {
          await updateFirebaseProfile(cred.user, { displayName: fullName.slice(0, 80) });
        } catch {
          // Non-fatal profile display name update
        }
        try {
          await setDoc(doc(firestoreDb, 'users', cred.user.uid), {
            uid: cred.user.uid,
            username: cleanHandle,
            fullName: fullName.slice(0, 80),
            avatar: '/images/avatar-alex.jpg',
            bio: 'Sharing moments on Feed.',
            category: 'Creator',
            website: '',
            verified: false,
            followersCount: 1,
            note: '',
            isOnline: true,
            updatedAtMs: Date.now(),
          });
        } catch {
          // Non-fatal if Firestore rules are external to Feed
        }
        setGuestMode(false);
        setModal({ type: 'none' });
        showToast(`Welcome to Feed, @${cleanHandle}`);
        return { ok: true };
      } catch (err: unknown) {
        return { ok: false, error: mapAuthErrorMessage(err) };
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
      await signOut(auth);
    }
    setGuestMode(false);
    setAuthScreenMode('login');
    setModal({ type: 'none' });
    setRouteState('home');
    showToast('Signed out');
  }, [showToast]);

  const requireSignedIn = useCallback(async (): Promise<FirebaseUser | null> => {
    if (auth.currentUser) return auth.currentUser;
    if (guestMode) return null;
    setAuthScreenMode('login');
    return null;
  }, [guestMode]);

  const db: DemoDatabase = useMemo(() => {
    const activeUid = authUser?.uid ?? demoDb.currentUserId;

    const userMap = new Map<string, User>();
    for (const u of demoDb.users) {
      userMap.set(u.id, u);
    }
    for (const u of fsUsers) {
      userMap.set(u.id, {
        ...u,
        followingIds: u.id === activeUid ? fsFollowingIds : u.followingIds,
      });
    }

    if (authUser && !userMap.has(authUser.uid)) {
      const fallbackHandle = normalizeUsername(authUser.displayName, authUser.email, authUser.uid);
      userMap.set(authUser.uid, {
        id: authUser.uid,
        username: fallbackHandle,
        fullName: (authUser.displayName || fallbackHandle).slice(0, 80),
        avatar: (authUser.photoURL || '/images/avatar-alex.jpg').slice(0, 200000),
        bio: 'Sharing moments on Feed.',
        category: 'Creator',
        verified: false,
        followersCount: 1,
        followingIds: fsFollowingIds,
        followerIds: [],
        isOnline: true,
      });
    }

    const likesByPost = new Map<string, Set<string>>();
    for (const l of fsLikes) {
      if (!likesByPost.has(l.postId)) likesByPost.set(l.postId, new Set());
      likesByPost.get(l.postId)!.add(l.ownerId);
    }

    const savedSet = new Set(fsSaves.map((s) => s.postId));

    const commentsByPost = new Map<string, Comment[]>();
    for (const c of fsComments) {
      if (!commentsByPost.has(c.postId)) commentsByPost.set(c.postId, []);
      commentsByPost.get(c.postId)!.push(c);
    }

    const mergedPosts: Post[] = [...fsPosts, ...demoDb.posts].map((p) => {
      const extraLikes = Array.from(likesByPost.get(p.id) ?? []);
      const combinedLikes = Array.from(new Set([...p.likedByIds, ...extraLikes]));
      const combinedSaves = savedSet.has(p.id)
        ? Array.from(new Set([...p.savedByUserIds, activeUid]))
        : p.savedByUserIds;
      const extraComments = commentsByPost.get(p.id) ?? [];
      return {
        ...p,
        likedByIds: combinedLikes,
        savedByUserIds: combinedSaves,
        comments: [...p.comments, ...extraComments],
      };
    });

    const mergedStories: StoryItem[] = [...fsStories, ...demoDb.stories].map((s) => ({
      ...s,
      viewedByIds: viewedStoryIds.includes(s.id)
        ? Array.from(new Set([...s.viewedByIds, activeUid]))
        : s.viewedByIds,
    }));

    const threadMap = new Map<string, MessageThread>();
    for (const t of demoDb.threads) {
      const remappedParticipants = t.participantIds.map((id) =>
        id === demoDb.currentUserId ? activeUid : id
      );
      const tid =
        remappedParticipants.length === 2
          ? canonicalThreadId(remappedParticipants[0], remappedParticipants[1])
          : t.id;
      threadMap.set(tid, {
        ...t,
        id: tid,
        participantIds: remappedParticipants,
        messages: t.messages.map((m) => ({
          ...m,
          senderId: m.senderId === demoDb.currentUserId ? activeUid : m.senderId,
        })),
      });
    }

    if (authUser) {
      const groupedFsMsgs = new Map<string, typeof fsMessages>();
      for (const m of fsMessages) {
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
          createdAt: formatRelativeTime(m.createdAtMs),
          seen: true,
        }));
        const existing = threadMap.get(tid);
        if (existing) {
          threadMap.set(tid, {
            ...existing,
            messages: [...existing.messages, ...converted],
            updatedAtMs: Math.max(existing.updatedAtMs, msgs[msgs.length - 1].createdAtMs),
          });
        } else {
          threadMap.set(tid, {
            id: tid,
            participantIds: [sample.senderId, sample.recipientId],
            messages: converted,
            unreadCount: 0,
            updatedAtMs: msgs[msgs.length - 1].createdAtMs,
          });
        }
      }
    }

    const itemsByCol = new Map<string, string[]>();
    for (const item of fsCollectionItems) {
      if (!itemsByCol.has(item.collectionId)) itemsByCol.set(item.collectionId, []);
      itemsByCol.get(item.collectionId)!.push(item.postId);
    }

    const hydratedCollections: SavedCollection[] = fsCollectionsMeta.map((col) => ({
      id: col.id,
      userId: col.ownerId,
      name: col.name,
      postIds: itemsByCol.get(col.id) ?? [],
    }));

    return {
      currentUserId: activeUid,
      theme,
      users: Array.from(userMap.values()),
      posts: mergedPosts,
      stories: mergedStories,
      highlights: demoDb.highlights.map((h) => ({ ...h, userId: activeUid })),
      threads: Array.from(threadMap.values()),
      notifications: demoDb.notifications.map((n) =>
        readNotifications ? { ...n, read: true } : n
      ),
      collections: hydratedCollections.length > 0 ? hydratedCollections : demoDb.collections,
      recentSearches,
    };
  }, [
    demoDb,
    authUser,
    fsUsers,
    fsFollowingIds,
    fsPosts,
    fsComments,
    fsLikes,
    fsSaves,
    fsCollectionsMeta,
    fsCollectionItems,
    fsStories,
    fsMessages,
    viewedStoryIds,
    recentSearches,
    readNotifications,
    theme,
  ]);

  const currentUser = useMemo(
    () => db.users.find((u) => u.id === db.currentUserId) ?? db.users[0],
    [db.users, db.currentUserId]
  );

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

  const openProfile = useCallback((userId: string) => {
    setProfileUserId(userId);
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
      const demoUid = demoDb.currentUserId;
      const applyLocalLike = () => {
        setDemoDb((prev) => ({
          ...prev,
          posts: prev.posts.map((p) => {
            if (p.id !== postId) return p;
            const liked = p.likedByIds.includes(demoUid);
            if (forceLike && liked) return p;
            return {
              ...p,
              likedByIds: liked
                ? p.likedByIds.filter((id) => id !== demoUid)
                : [...p.likedByIds, demoUid],
            };
          }),
        }));
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode) applyLocalLike();
        return;
      }
      const likeId = `${postId}_${user.uid}`;
      const alreadyLiked = fsLikes.some((l) => l.postId === postId && l.ownerId === user.uid);
      if (forceLike && alreadyLiked) return;
      try {
        const ref = doc(firestoreDb, 'likes', likeId);
        if (alreadyLiked) {
          await deleteDoc(ref);
        } else {
          await setDoc(ref, {
            postId,
            ownerId: user.uid,
            createdAtMs: Date.now(),
          });
        }
      } catch (err) {
        if (isPermissionDenied(err)) {
          applyLocalLike();
        } else {
          handleFirestoreError(err, OperationType.WRITE, `likes/${likeId}`);
        }
      }
    },
    [requireSignedIn, fsLikes, demoDb.currentUserId, guestMode]
  );

  const toggleSavePost = useCallback(
    async (postId: string, collectionId?: string) => {
      const demoUid = demoDb.currentUserId;
      const applyLocalSave = () => {
        let nowSaved = false;
        setDemoDb((prev) => {
          const targetPost = prev.posts.find((p) => p.id === postId);
          const already = targetPost?.savedByUserIds.includes(demoUid) ?? false;
          nowSaved = !already || Boolean(collectionId);
          return {
            ...prev,
            posts: prev.posts.map((p) => {
              if (p.id !== postId) return p;
              if (already && !collectionId) {
                return { ...p, savedByUserIds: p.savedByUserIds.filter((id) => id !== demoUid) };
              }
              return {
                ...p,
                savedByUserIds: Array.from(new Set([...p.savedByUserIds, demoUid])),
              };
            }),
            collections: collectionId
              ? prev.collections.map((c) =>
                  c.id === collectionId && !c.postIds.includes(postId)
                    ? { ...c, postIds: [...c.postIds, postId] }
                    : c
                )
              : prev.collections,
          };
        });
        showToast(
          collectionId
            ? 'Saved to collection'
            : nowSaved
            ? 'Saved to your collection'
            : 'Removed from saved'
        );
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode) applyLocalSave();
        return;
      }
      const saveId = `${postId}_${user.uid}`;
      const alreadySaved = fsSaves.some((s) => s.postId === postId && s.ownerId === user.uid);
      try {
        if (!alreadySaved || !collectionId) {
          const saveRef = doc(firestoreDb, 'saves', saveId);
          if (alreadySaved && !collectionId) {
            await deleteDoc(saveRef);
            showToast('Removed from saved');
          } else if (!alreadySaved) {
            await setDoc(saveRef, {
              postId,
              ownerId: user.uid,
              createdAtMs: Date.now(),
            });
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
        if (isPermissionDenied(err)) {
          applyLocalSave();
        } else {
          handleFirestoreError(err, OperationType.WRITE, `saves/${saveId}`);
        }
      }
    },
    [requireSignedIn, fsSaves, showToast, demoDb.currentUserId, guestMode]
  );

  const createCollection = useCallback(
    async (name: string, initialPostId?: string) => {
      const clean = name.trim().slice(0, 60);
      if (!clean) return;
      const demoUid = demoDb.currentUserId;
      const applyLocalCollection = () => {
        const colId = `col-${Date.now()}`;
        setDemoDb((prev) => ({
          ...prev,
          collections: [
            ...prev.collections,
            {
              id: colId,
              userId: demoUid,
              name: clean,
              postIds: initialPostId ? [initialPostId] : [],
            },
          ],
          posts: initialPostId
            ? prev.posts.map((p) =>
                p.id === initialPostId
                  ? { ...p, savedByUserIds: Array.from(new Set([...p.savedByUserIds, demoUid])) }
                  : p
              )
            : prev.posts,
        }));
        showToast(`Collection "${clean}" created`);
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode) applyLocalCollection();
        return;
      }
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
          const alreadySaved = fsSaves.some(
            (s) => s.postId === initialPostId && s.ownerId === user.uid
          );
          if (!alreadySaved) {
            await setDoc(doc(firestoreDb, 'saves', `${initialPostId}_${user.uid}`), {
              postId: initialPostId,
              ownerId: user.uid,
              createdAtMs: Date.now(),
            });
          }
        }
        showToast(`Collection "${clean}" created`);
      } catch (err) {
        if (isPermissionDenied(err)) {
          applyLocalCollection();
        } else {
          handleFirestoreError(err, OperationType.CREATE, 'collections');
        }
      }
    },
    [requireSignedIn, fsSaves, showToast, demoDb.currentUserId, guestMode]
  );

  const addComment = useCallback(
    async (postId: string, text: string) => {
      const clean = text.trim().slice(0, 500);
      if (!clean) return;
      const demoUid = demoDb.currentUserId;
      const applyLocalComment = (authorId: string) => {
        const newComment: Comment = {
          id: `c-${Date.now()}`,
          postId,
          userId: authorId,
          text: clean,
          createdAt: 'Just now',
          likedByIds: [],
        };
        setDemoDb((prev) => ({
          ...prev,
          posts: prev.posts.map((p) =>
            p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p
          ),
        }));
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode) applyLocalComment(demoUid);
        return;
      }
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
      } catch (err) {
        if (isPermissionDenied(err)) {
          applyLocalComment(user.uid);
        } else {
          handleFirestoreError(err, OperationType.CREATE, 'comments');
        }
      }
    },
    [requireSignedIn, currentUser, demoDb.currentUserId, guestMode]
  );

  const toggleLikeComment = useCallback(
    (postId: string, commentId: string) => {
      const uid = db.currentUserId;
      setDemoDb((prev) => ({
        ...prev,
        posts: prev.posts.map((p) =>
          p.id !== postId
            ? p
            : {
                ...p,
                comments: p.comments.map((c) => {
                  if (c.id !== commentId) return c;
                  const liked = c.likedByIds.includes(uid);
                  return {
                    ...c,
                    likedByIds: liked
                      ? c.likedByIds.filter((id) => id !== uid)
                      : [...c.likedByIds, uid],
                  };
                }),
              }
        ),
      }));
      showToast('Comment liked');
    },
    [db.currentUserId, showToast]
  );

  const deletePost = useCallback(
    async (postId: string) => {
      const applyLocalDelete = () => {
        setDemoDb((prev) => ({
          ...prev,
          posts: prev.posts.filter((p) => p.id !== postId),
        }));
        setModal({ type: 'none' });
        showToast('Post deleted');
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode) applyLocalDelete();
        return;
      }
      try {
        await deleteDoc(doc(firestoreDb, 'posts', postId));
        applyLocalDelete();
      } catch (err) {
        if (isPermissionDenied(err)) {
          applyLocalDelete();
        } else {
          handleFirestoreError(err, OperationType.DELETE, `posts/${postId}`);
        }
      }
    },
    [requireSignedIn, showToast, guestMode]
  );

  const toggleFollow = useCallback(
    async (targetUserId: string) => {
      const demoUid = demoDb.currentUserId;
      const applyLocalFollow = () => {
        setDemoDb((prev) => {
          const me = prev.users.find((u) => u.id === demoUid);
          const already = me?.followingIds.includes(targetUserId) ?? false;
          return {
            ...prev,
            users: prev.users.map((u) => {
              if (u.id === demoUid) {
                return {
                  ...u,
                  followingIds: already
                    ? u.followingIds.filter((id) => id !== targetUserId)
                    : [...u.followingIds, targetUserId],
                };
              }
              if (u.id === targetUserId) {
                return {
                  ...u,
                  followersCount: Math.max(0, u.followersCount + (already ? -1 : 1)),
                };
              }
              return u;
            }),
          };
        });
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode && targetUserId !== demoUid) applyLocalFollow();
        return;
      }
      if (targetUserId === user.uid) return;
      const currentlyFollowing = fsFollowingIds.includes(targetUserId);
      const edgeRef = doc(firestoreDb, 'users', user.uid, 'following', targetUserId);
      try {
        if (currentlyFollowing) {
          await deleteDoc(edgeRef);
        } else {
          await setDoc(edgeRef, {
            targetId: targetUserId,
            createdAtMs: Date.now(),
          });
        }
      } catch (err) {
        if (isPermissionDenied(err)) {
          applyLocalFollow();
        } else {
          handleFirestoreError(
            err,
            OperationType.WRITE,
            `users/${user.uid}/following/${targetUserId}`
          );
        }
      }
    },
    [requireSignedIn, fsFollowingIds, demoDb.currentUserId, guestMode]
  );

  const markStoryViewed = useCallback((storyId: string) => {
    setViewedStoryIds((prev) => (prev.includes(storyId) ? prev : [...prev, storyId]));
  }, []);

  const toggleLikeStory = useCallback(
    async (storyId: string) => {
      const uid = db.currentUserId;
      setDemoDb((prev) => ({
        ...prev,
        stories: prev.stories.map((s) => {
          if (s.id !== storyId) return s;
          const liked = s.likedByIds.includes(uid);
          return {
            ...s,
            likedByIds: liked ? s.likedByIds.filter((id) => id !== uid) : [...s.likedByIds, uid],
          };
        }),
      }));
      showToast('Liked story');
    },
    [db.currentUserId, showToast]
  );

  const startOrOpenThread = useCallback(
    (targetUserId: string) => {
      const tid = canonicalThreadId(db.currentUserId, targetUserId);
      setActiveThreadId(tid);
      setDemoDb((prev) => {
        if (prev.threads.some((t) => canonicalThreadId(t.participantIds[0], t.participantIds[1]) === tid || t.id === tid)) {
          return prev;
        }
        return {
          ...prev,
          threads: [
            {
              id: tid,
              participantIds: [prev.currentUserId, targetUserId],
              messages: [],
              unreadCount: 0,
              updatedAtMs: Date.now(),
            },
            ...prev.threads,
          ],
        };
      });
      return tid;
    },
    [db.currentUserId]
  );

  const sendMessage = useCallback(
    async (
      threadId: string,
      content: { text?: string; imageSrc?: string; sharedPostId?: string }
    ) => {
      const trimmedText = content.text?.trim().slice(0, 1000) || '';
      const img = content.imageSrc || '';
      const shared = content.sharedPostId || '';
      if (!trimmedText && !img && !shared) return;

      const demoUid = demoDb.currentUserId;
      const applyLocalMsg = (senderUid: string) => {
        const msg: DirectMessage = {
          id: `dm-${Date.now()}`,
          senderId: senderUid,
          text: trimmedText || undefined,
          imageSrc: img || undefined,
          sharedPostId: shared || undefined,
          createdAt: 'Just now',
          seen: true,
        };
        setDemoDb((prev) => {
          const exists = prev.threads.some(
            (t) =>
              t.id === threadId ||
              (t.participantIds.length === 2 &&
                canonicalThreadId(t.participantIds[0], t.participantIds[1]) === threadId)
          );
          if (!exists) {
            return {
              ...prev,
              threads: [
                {
                  id: threadId,
                  participantIds: [prev.currentUserId, 'u-maya'],
                  messages: [msg],
                  unreadCount: 0,
                  updatedAtMs: Date.now(),
                },
                ...prev.threads,
              ],
            };
          }
          return {
            ...prev,
            threads: prev.threads.map((t) => {
              const canon =
                t.participantIds.length === 2
                  ? canonicalThreadId(
                      t.participantIds[0] === prev.currentUserId ? senderUid : t.participantIds[0],
                      t.participantIds[1] === prev.currentUserId ? senderUid : t.participantIds[1]
                    )
                  : t.id;
              if (t.id !== threadId && canon !== threadId) return t;
              return {
                ...t,
                messages: [...t.messages, msg],
                unreadCount: 0,
                updatedAtMs: Date.now(),
              };
            }),
          };
        });
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode) applyLocalMsg(demoUid);
        return;
      }

      const thread = db.threads.find((t) => t.id === threadId);
      const recipientId =
        thread?.participantIds.find((id) => id !== user.uid && id !== SHOWCASE_SEED.currentUserId) ??
        'u-maya';
      if (recipientId === user.uid) return;
      const canonTid = canonicalThreadId(user.uid, recipientId);
      try {
        await addDoc(collection(firestoreDb, 'messages'), {
          threadId: canonTid,
          senderId: user.uid,
          recipientId,
          participants: [user.uid, recipientId],
          text: trimmedText,
          imageSrc: img,
          sharedPostId: shared,
          createdAtMs: Date.now(),
        });
      } catch (err) {
        if (isPermissionDenied(err)) {
          applyLocalMsg(user.uid);
        } else {
          handleFirestoreError(err, OperationType.CREATE, 'messages');
        }
      }
    },
    [requireSignedIn, db.threads, demoDb.currentUserId, guestMode]
  );

  const replyToStory = useCallback(
    (userId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const tid = startOrOpenThread(userId);
      void sendMessage(tid, { text: `Replied to story: ${clean}` });
      showToast('Reply sent');
    },
    [startOrOpenThread, sendMessage, showToast]
  );

  const toggleMessageReaction = useCallback(
    (threadId: string, messageId: string, emoji: string) => {
      setDemoDb((prev) => ({
        ...prev,
        threads: prev.threads.map((t) =>
          t.id !== threadId
            ? t
            : {
                ...t,
                messages: t.messages.map((m) =>
                  m.id === messageId
                    ? { ...m, reaction: m.reaction === emoji ? undefined : emoji }
                    : m
                ),
              }
        ),
      }));
    },
    []
  );

  const markThreadRead = useCallback((threadId: string) => {
    setDemoDb((prev) => ({
      ...prev,
      threads: prev.threads.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t)),
    }));
  }, []);

  const markNotificationsRead = useCallback(() => {
    setReadNotifications(true);
  }, []);

  const createPost = useCallback(
    async (payload: CreatePostPayload) => {
      const now = Date.now();
      const safeAlt = (payload.caption || 'Shared media').slice(0, 300);
      const createLocalPost = (authorId: string, username: string) => {
        const media: PostMedia[] = payload.images.slice(0, 5).map((src, idx) => ({
          id: `m-${now}-${idx}`,
          type: payload.kind === 'reel' ? 'reel' : 'image',
          src,
          alt: safeAlt,
          filter: payload.filter,
          brightness: payload.brightness,
          contrast: payload.contrast,
          saturate: payload.saturate,
          reelTheme: payload.reelTheme ?? 'tokyo-rain',
        }));
        const newPost: Post = {
          id: `post-${now}`,
          userId: authorId,
          kind: payload.kind === 'reel' ? 'reel' : payload.images.length > 1 ? 'carousel' : 'post',
          media,
          aspect: payload.aspect,
          caption: payload.caption.trim().slice(0, 2200),
          location: payload.location.trim().slice(0, 120) || undefined,
          category: (payload.category || 'Photography').slice(0, 40),
          audioTitle: payload.kind === 'reel' ? `Original Audio • ${username}` : undefined,
          tags: [],
          likedByIds: [],
          savedByUserIds: [],
          comments: [],
          commentsDisabled: payload.commentsDisabled,
          createdAt: 'Just now',
          timestampMs: now,
        };
        setDemoDb((prev) => ({
          ...prev,
          posts: [newPost, ...prev.posts],
        }));
        setModal({ type: 'none' });
        setRouteState(payload.kind === 'reel' ? 'reels' : 'home');
        showToast(payload.kind === 'reel' ? 'Your reel has been shared' : 'Your post has been shared');
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode) createLocalPost(demoDb.currentUserId, currentUser.username);
        return;
      }
      const safeUsername = normalizeUsername(currentUser.username, user.email, user.uid);
      const media: PostMedia[] = payload.images.slice(0, 5).map((src, idx) => ({
        id: `m-${now}-${idx}`,
        type: payload.kind === 'reel' ? 'reel' : 'image',
        src,
        alt: safeAlt,
        filter: payload.filter,
        brightness: payload.brightness,
        contrast: payload.contrast,
        saturate: payload.saturate,
        reelTheme: payload.reelTheme ?? 'tokyo-rain',
      }));
      try {
        await addDoc(collection(firestoreDb, 'posts'), {
          authorId: user.uid,
          authorUsername: safeUsername,
          authorName: currentUser.fullName.slice(0, 80),
          authorAvatar: currentUser.avatar.slice(0, 200000),
          kind: payload.kind === 'reel' ? 'reel' : payload.images.length > 1 ? 'carousel' : 'post',
          media,
          aspect: payload.aspect,
          caption: payload.caption.trim().slice(0, 2200),
          location: payload.location.trim().slice(0, 120),
          category: (payload.category || 'Photography').slice(0, 40),
          audioTitle: payload.kind === 'reel' ? `Original Audio • ${safeUsername}` : '',
          commentsDisabled: payload.commentsDisabled,
          isPublic: true,
          timestampMs: now,
        });
        setModal({ type: 'none' });
        setRouteState(payload.kind === 'reel' ? 'reels' : 'home');
        showToast(payload.kind === 'reel' ? 'Your reel has been shared' : 'Your post has been shared');
      } catch (err) {
        if (isPermissionDenied(err)) {
          createLocalPost(user.uid, safeUsername);
        } else {
          handleFirestoreError(err, OperationType.CREATE, 'posts');
        }
      }
    },
    [requireSignedIn, currentUser, showToast, demoDb.currentUserId, guestMode]
  );

  const createStory = useCallback(
    async (payload: CreateStoryPayload) => {
      const createLocalStory = (authorId: string) => {
        const story: StoryItem = {
          id: `st-${Date.now()}`,
          userId: authorId,
          mediaSrc: payload.mediaSrc,
          caption: payload.caption.trim().slice(0, 300) || undefined,
          stickerText: payload.stickerText.trim().slice(0, 80) || undefined,
          filter: payload.filter,
          isCloseFriends: payload.isCloseFriends,
          createdAt: 'Just now',
          viewedByIds: [],
          likedByIds: [],
        };
        setDemoDb((prev) => ({
          ...prev,
          stories: [story, ...prev.stories],
        }));
        setModal({ type: 'none' });
        setRouteState('home');
        showToast('Added to your story');
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode) createLocalStory(demoDb.currentUserId);
        return;
      }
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
          isPublic: true,
          createdAtMs: Date.now(),
        });
        setModal({ type: 'none' });
        setRouteState('home');
        showToast('Added to your story');
      } catch (err) {
        if (isPermissionDenied(err)) {
          createLocalStory(user.uid);
        } else {
          handleFirestoreError(err, OperationType.CREATE, 'stories');
        }
      }
    },
    [requireSignedIn, currentUser, showToast, demoDb.currentUserId, guestMode]
  );

  const updateProfile = useCallback(
    async (
      updates: Partial<Pick<User, 'fullName' | 'username' | 'bio' | 'website' | 'category' | 'avatar'>>
    ) => {
      const cleanUsername = updates.username
        ? updates.username.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 40)
        : currentUser.username;
      const applyLocalProfile = () => {
        setDemoDb((prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u.id !== prev.currentUserId
              ? u
              : {
                  ...u,
                  ...updates,
                  username: cleanUsername || u.username,
                  fullName: (updates.fullName ?? u.fullName).slice(0, 80),
                  avatar: (updates.avatar ?? u.avatar).slice(0, 200000),
                  bio: (updates.bio ?? u.bio).slice(0, 300),
                  category: (updates.category ?? u.category ?? '').slice(0, 50),
                  website: (updates.website ?? u.website ?? '').slice(0, 120),
                }
          ),
        }));
        setModal({ type: 'none' });
        showToast('Profile saved');
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode) applyLocalProfile();
        return;
      }
      try {
        await setDoc(
          doc(firestoreDb, 'users', user.uid),
          {
            ...updates,
            username: cleanUsername || currentUser.username,
            fullName: (updates.fullName ?? currentUser.fullName).slice(0, 80),
            avatar: (updates.avatar ?? currentUser.avatar).slice(0, 200000),
            bio: (updates.bio ?? currentUser.bio).slice(0, 300),
            category: (updates.category ?? currentUser.category ?? '').slice(0, 50),
            website: (updates.website ?? currentUser.website ?? '').slice(0, 120),
            uid: user.uid,
            updatedAtMs: Date.now(),
          },
          { merge: true }
        );
        setModal({ type: 'none' });
        showToast('Profile saved');
      } catch (err) {
        if (isPermissionDenied(err)) {
          applyLocalProfile();
        } else {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      }
    },
    [requireSignedIn, currentUser, showToast, guestMode]
  );

  const updateNote = useCallback(
    async (noteText: string) => {
      const cleanNote = noteText.trim().slice(0, 60);
      const applyLocalNote = () => {
        setDemoDb((prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u.id === prev.currentUserId ? { ...u, note: cleanNote } : u
          ),
        }));
        setModal({ type: 'none' });
        showToast(cleanNote ? 'Note shared' : 'Note cleared');
      };

      const user = await requireSignedIn();
      if (!user) {
        if (guestMode) applyLocalNote();
        return;
      }
      try {
        await setDoc(
          doc(firestoreDb, 'users', user.uid),
          {
            note: cleanNote,
            updatedAtMs: Date.now(),
          },
          { merge: true }
        );
        setModal({ type: 'none' });
        showToast(cleanNote ? 'Note shared' : 'Note cleared');
      } catch (err) {
        if (isPermissionDenied(err)) {
          applyLocalNote();
        } else {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      }
    },
    [requireSignedIn, showToast, guestMode]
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

  const value: InstagramContextValue = {
    db,
    currentUser,
    authUser,
    authReady,
    guestMode,
    authScreenMode,
    setAuthScreenMode,
    enterGuestPreview,
    openAuthGate,
    authBannerUrl,
    dismissAuthBanner: () => setAuthBannerUrl(null),
    route,
    setRoute,
    drawer,
    setDrawer,
    profileUserId,
    openProfile,
    exploreTag,
    openExploreTag,
    activeThreadId,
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
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    signOutAccount,
    toggleTheme,
    toggleLikePost,
    toggleSavePost,
    createCollection,
    addComment,
    toggleLikeComment,
    deletePost,
    toggleFollow,
    markStoryViewed,
    toggleLikeStory,
    replyToStory,
    createPost,
    createStory,
    sendMessage,
    startOrOpenThread,
    toggleMessageReaction,
    markThreadRead,
    markNotificationsRead,
    updateProfile,
    updateNote,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  };

  return <InstagramContext.Provider value={value}>{children}</InstagramContext.Provider>;
};

export function useInstagram(): InstagramContextValue {
  const ctx = useContext(InstagramContext);
  if (!ctx) throw new Error('useInstagram must be used within InstagramProvider');
  return ctx;
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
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
  | { type: 'noteEditor' };

interface InstagramContextValue {
  db: DemoDatabase;
  currentUser: User;
  authUser: FirebaseUser | null;
  authReady: boolean;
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
  'auth/unauthorized-domain',
]);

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
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );

      unsubs.push(
        onSnapshot(
          collection(firestoreDb, 'users', user.uid, 'following'),
          (snap) => {
            setFsFollowingIds(snap.docs.map((d) => String(d.data().targetId || d.id)));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/following`)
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'comments')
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'likes')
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'saves')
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'collections')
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'collections/items')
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'stories')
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'messages')
        )
      );
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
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
        showToast('Sign-in was cancelled or unavailable');
      }
      return null;
    }
  }, [showToast]);

  const signOutAccount = useCallback(async () => {
    await signOut(auth);
    setModal({ type: 'none' });
    setRouteState('home');
    showToast('Signed out');
  }, [showToast]);

  const requireSignedIn = useCallback(async (): Promise<FirebaseUser | null> => {
    if (auth.currentUser) return auth.currentUser;
    return signInWithGoogle();
  }, [signInWithGoogle]);

  const db: DemoDatabase = useMemo(() => {
    const activeUid = authUser?.uid ?? SHOWCASE_SEED.currentUserId;

    const userMap = new Map<string, User>();
    for (const u of SHOWCASE_SEED.users) {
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

    const mergedPosts: Post[] = [...fsPosts, ...SHOWCASE_SEED.posts].map((p) => {
      const extraLikes = Array.from(likesByPost.get(p.id) ?? []);
      const combinedLikes = Array.from(new Set([...p.likedByIds, ...extraLikes]));
      const combinedSaves = savedSet.has(p.id)
        ? Array.from(new Set([...p.savedByUserIds, activeUid]))
        : authUser
        ? p.savedByUserIds.filter((id) => id !== activeUid)
        : p.savedByUserIds;
      const extraComments = commentsByPost.get(p.id) ?? [];
      return {
        ...p,
        likedByIds: combinedLikes,
        savedByUserIds: combinedSaves,
        comments: [...p.comments, ...extraComments],
      };
    });

    const mergedStories: StoryItem[] = [...fsStories, ...SHOWCASE_SEED.stories].map((s) => ({
      ...s,
      viewedByIds: viewedStoryIds.includes(s.id)
        ? Array.from(new Set([...s.viewedByIds, activeUid]))
        : s.viewedByIds,
    }));

    const threadMap = new Map<string, MessageThread>();
    for (const t of SHOWCASE_SEED.threads) {
      const remappedParticipants = t.participantIds.map((id) =>
        id === SHOWCASE_SEED.currentUserId ? activeUid : id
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
          senderId: m.senderId === SHOWCASE_SEED.currentUserId ? activeUid : m.senderId,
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
      highlights: SHOWCASE_SEED.highlights.map((h) => ({ ...h, userId: activeUid })),
      threads: Array.from(threadMap.values()),
      notifications: SHOWCASE_SEED.notifications.map((n) =>
        readNotifications ? { ...n, read: true } : n
      ),
      collections: authUser ? hydratedCollections : SHOWCASE_SEED.collections,
      recentSearches,
    };
  }, [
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
      const user = await requireSignedIn();
      if (!user) return;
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
        handleFirestoreError(err, OperationType.WRITE, `likes/${likeId}`);
      }
    },
    [requireSignedIn, fsLikes]
  );

  const toggleSavePost = useCallback(
    async (postId: string, collectionId?: string) => {
      const user = await requireSignedIn();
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
        handleFirestoreError(err, OperationType.WRITE, `saves/${saveId}`);
      }
    },
    [requireSignedIn, fsSaves, showToast]
  );

  const createCollection = useCallback(
    async (name: string, initialPostId?: string) => {
      const clean = name.trim().slice(0, 60);
      if (!clean) return;
      const user = await requireSignedIn();
      if (!user) return;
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
        handleFirestoreError(err, OperationType.CREATE, 'collections');
      }
    },
    [requireSignedIn, fsSaves, showToast]
  );

  const addComment = useCallback(
    async (postId: string, text: string) => {
      const clean = text.trim().slice(0, 500);
      if (!clean) return;
      const user = await requireSignedIn();
      if (!user) return;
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
        handleFirestoreError(err, OperationType.CREATE, 'comments');
      }
    },
    [requireSignedIn, currentUser]
  );

  const toggleLikeComment = useCallback(
    (_postId: string, _commentId: string) => {
      showToast('Comment liked');
    },
    [showToast]
  );

  const deletePost = useCallback(
    async (postId: string) => {
      const user = await requireSignedIn();
      if (!user) return;
      try {
        await deleteDoc(doc(firestoreDb, 'posts', postId));
        setModal({ type: 'none' });
        showToast('Post deleted');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `posts/${postId}`);
      }
    },
    [requireSignedIn, showToast]
  );

  const toggleFollow = useCallback(
    async (targetUserId: string) => {
      const user = await requireSignedIn();
      if (!user || targetUserId === user.uid) return;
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
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `users/${user.uid}/following/${targetUserId}`
        );
      }
    },
    [requireSignedIn, fsFollowingIds]
  );

  const markStoryViewed = useCallback((storyId: string) => {
    setViewedStoryIds((prev) => (prev.includes(storyId) ? prev : [...prev, storyId]));
  }, []);

  const toggleLikeStory = useCallback(
    async (storyId: string) => {
      const user = await requireSignedIn();
      if (!user) return;
      showToast('Liked story');
      void storyId;
    },
    [requireSignedIn, showToast]
  );

  const startOrOpenThread = useCallback(
    (targetUserId: string) => {
      const tid = canonicalThreadId(db.currentUserId, targetUserId);
      setActiveThreadId(tid);
      return tid;
    },
    [db.currentUserId]
  );

  const sendMessage = useCallback(
    async (
      threadId: string,
      content: { text?: string; imageSrc?: string; sharedPostId?: string }
    ) => {
      const user = await requireSignedIn();
      if (!user) return;
      const trimmedText = content.text?.trim().slice(0, 1000) || '';
      const img = content.imageSrc || '';
      const shared = content.sharedPostId || '';
      if (!trimmedText && !img && !shared) return;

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
        handleFirestoreError(err, OperationType.CREATE, 'messages');
      }
    },
    [requireSignedIn, db.threads]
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
    (_threadId: string, _messageId: string, _emoji: string) => {},
    []
  );

  const markThreadRead = useCallback((_threadId: string) => {}, []);

  const markNotificationsRead = useCallback(() => {
    setReadNotifications(true);
  }, []);

  const createPost = useCallback(
    async (payload: CreatePostPayload) => {
      const user = await requireSignedIn();
      if (!user) return;
      const now = Date.now();
      const safeUsername = normalizeUsername(currentUser.username, user.email, user.uid);
      const safeAlt = (payload.caption || 'Shared media').slice(0, 300);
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
        handleFirestoreError(err, OperationType.CREATE, 'posts');
      }
    },
    [requireSignedIn, currentUser, showToast]
  );

  const createStory = useCallback(
    async (payload: CreateStoryPayload) => {
      const user = await requireSignedIn();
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
          isPublic: true,
          createdAtMs: Date.now(),
        });
        setModal({ type: 'none' });
        setRouteState('home');
        showToast('Added to your story');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'stories');
      }
    },
    [requireSignedIn, currentUser, showToast]
  );

  const updateProfile = useCallback(
    async (
      updates: Partial<Pick<User, 'fullName' | 'username' | 'bio' | 'website' | 'category' | 'avatar'>>
    ) => {
      const user = await requireSignedIn();
      if (!user) return;
      const cleanUsername = updates.username
        ? updates.username.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 40)
        : currentUser.username;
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
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [requireSignedIn, currentUser, showToast]
  );

  const updateNote = useCallback(
    async (noteText: string) => {
      const user = await requireSignedIn();
      if (!user) return;
      try {
        await setDoc(
          doc(firestoreDb, 'users', user.uid),
          {
            note: noteText.trim().slice(0, 60),
            updatedAtMs: Date.now(),
          },
          { merge: true }
        );
        setModal({ type: 'none' });
        showToast(noteText.trim() ? 'Note shared' : 'Note cleared');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [requireSignedIn, showToast]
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

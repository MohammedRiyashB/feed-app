import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { AuthGateView } from './components/AuthGateView';
import { FeedAnimatedMark } from './components/FeedBrandMotion';
import { HomeFeed } from './components/HomeFeed';
import { ModalsRoot } from './components/Modals';
import { NavigationShell } from './components/NavigationShell';
import { SwipeNavShell } from './components/SwipeNavShell';
import { ThreadsModalsRoot } from './components/ThreadsModals';
import { CallProvider } from './context/CallContext';
import { InstagramProvider, useInstagram } from './context/InstagramContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { resetFeedAudio, setAudioContext } from './services/musicService';

const ReelsPage = lazy(() =>
  import('./components/ReelsPage').then((m) => ({ default: m.ReelsPage }))
);
const ReelStudioPage = lazy(() =>
  import('./components/ReelsPage').then((m) => ({ default: m.ReelStudioPage }))
);
const ActivityView = lazy(() =>
  import('./components/ActivityView').then((m) => ({ default: m.ActivityView }))
);
const CallOverlay = lazy(() =>
  import('./components/CallOverlay').then((m) => ({ default: m.CallOverlay }))
);
const ExploreView = lazy(() =>
  import('./components/ExploreView').then((m) => ({ default: m.ExploreView }))
);
const MessagesView = lazy(() =>
  import('./components/MessagesView').then((m) => ({ default: m.MessagesView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const PostPermalinkPage = lazy(() =>
  import('./components/DedicatedPages').then((m) => ({ default: m.PostPermalinkPage }))
);
const InsightsPage = lazy(() =>
  import('./components/DedicatedPages').then((m) => ({ default: m.InsightsPage }))
);
const DraftsPage = lazy(() =>
  import('./components/DedicatedPages').then((m) => ({ default: m.DraftsPage }))
);
const SavedPage = lazy(() =>
  import('./components/DedicatedPages').then((m) => ({ default: m.SavedPage }))
);
const LikesPage = lazy(() =>
  import('./components/DedicatedPages').then((m) => ({ default: m.LikesPage }))
);
const CloseFriendsPage = lazy(() =>
  import('./components/DedicatedPages').then((m) => ({ default: m.CloseFriendsPage }))
);
const CreatePage = lazy(() =>
  import('./components/DedicatedPages').then((m) => ({ default: m.CreatePage }))
);
const EditProfilePage = lazy(() =>
  import('./components/DedicatedPages').then((m) => ({ default: m.EditProfilePage }))
);
const SongPage = lazy(() =>
  import('./components/SongPage').then((m) => ({ default: m.SongPage }))
);
const LocationPage = lazy(() =>
  import('./components/LocationPage').then((m) => ({ default: m.LocationPage }))
);
const SpacesPage = lazy(() =>
  import('./components/SpacesPage').then((m) => ({ default: m.SpacesPage }))
);
const CommunitiesPage = lazy(() =>
  import('./components/CommunitiesPage').then((m) => ({ default: m.CommunitiesPage }))
);
const AboutPage = lazy(() =>
  import('./components/pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const FounderPage = lazy(() =>
  import('./components/pages/FounderPage').then((m) => ({ default: m.FounderPage }))
);
const HelpPage = lazy(() =>
  import('./components/pages/HelpPage').then((m) => ({ default: m.HelpPage }))
);
const PrivacyPage = lazy(() =>
  import('./components/pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('./components/pages/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const StoragePage = lazy(() =>
  import('./components/pages/StoragePage').then((m) => ({ default: m.StoragePage }))
);
const VerifiedInfoPage = lazy(() =>
  import('./components/pages/VerifiedInfoPage').then((m) => ({ default: m.VerifiedInfoPage }))
);
const GetVerifiedPage = lazy(() =>
  import('./components/pages/GetVerifiedPage').then((m) => ({ default: m.GetVerifiedPage }))
);
const AuthHandoffPage = lazy(() =>
  import('./components/pages/AuthHandoffPage').then((m) => ({ default: m.AuthHandoffPage }))
);
const AuthCallbackPage = lazy(() =>
  import('./components/pages/AuthCallbackPage').then((m) => ({ default: m.AuthCallbackPage }))
);

const PageFallback: React.FC = () => (
  <div className="rb-page-col" style={{ padding: 24, display: 'grid', gap: 12 }}>
    <div className="rb-skeleton" style={{ width: '40%', height: 18 }} />
    <div className="rb-skeleton" style={{ width: '92%' }} />
    <div className="rb-skeleton" style={{ width: '78%' }} />
    <div className="rb-skeleton" style={{ width: '86%', height: 140, borderRadius: 16 }} />
  </div>
);

/** Keeps real browser URLs synchronized with InstagramContext & SettingsContext */
const RouterBridge: React.FC = () => {
  const { parsed, navigate } = useRouter();
  const {
    db,
    currentUser,
    authUser,
    route,
    profileUserId,
    setRoute,
    openProfile,
    openExploreTag,
    setActiveThreadId,
    setModal,
    setAuthScreenMode,
    getUserByUsername,
  } = useInstagram();
  const { setSettingsSection } = useSettings();
  const prevCtxRouteRef = useRef(route);
  const prevProfileUserIdRef = useRef(profileUserId);
  const prevPathRef = useRef<string>('');
  const skipNextCtxSyncRef = useRef(false);

  // Sync URL -> Context when browser URL changes (initial load, click, Back/Forward, user hydration)
  useEffect(() => {
    const resolvedProfileTarget =
      parsed.page === 'profile'
        ? (parsed.userId ? db.users.find((u) => u.id === parsed.userId) : undefined) ||
          (parsed.username ? getUserByUsername(parsed.username) : undefined)
        : undefined;
    const profileKey =
      parsed.page === 'profile' ? `:target=${resolvedProfileTarget?.id ?? 'pending'}` : '';
    const sig = `${JSON.stringify(parsed)}${profileKey}`;
    if (prevPathRef.current === sig) return;
    prevPathRef.current = sig;

    if (!authUser) {
      if (parsed.page === 'auth') setAuthScreenMode(parsed.mode);
      return;
    }

    skipNextCtxSyncRef.current = true;
    switch (parsed.page) {
      case 'home':
        setRoute('home');
        prevCtxRouteRef.current = 'home';
        break;
      case 'explore':
        openExploreTag(parsed.query || null);
        prevCtxRouteRef.current = 'explore';
        break;
      case 'activity':
        setRoute('activity');
        prevCtxRouteRef.current = 'activity';
        break;
      case 'chat':
        setRoute('messages');
        prevCtxRouteRef.current = 'messages';
        if (parsed.threadId) setActiveThreadId(parsed.threadId);
        break;
      case 'settings':
        setRoute('settings');
        prevCtxRouteRef.current = 'settings';
        if (parsed.section) setSettingsSection(parsed.section);
        break;
      case 'profile': {
        const isExplicitOther =
          (Boolean(parsed.userId) && parsed.userId !== currentUser.id) ||
          (Boolean(parsed.username) &&
            parsed.username!.toLowerCase() !== currentUser.username.toLowerCase());
        const targetId =
          resolvedProfileTarget?.id ||
          (isExplicitOther ? parsed.userId || '' : currentUser.id);
        prevCtxRouteRef.current = 'profile';
        if (targetId) {
          prevProfileUserIdRef.current = targetId;
          if (parsed.sub === 'qr') {
            openProfile(targetId, 'posts');
            setModal({ type: 'profileQr', userId: targetId });
          } else if (parsed.sub === 'followers' || parsed.sub === 'following') {
            openProfile(targetId, 'posts');
            setModal({ type: 'followers', userId: targetId, tab: parsed.sub });
          } else {
            openProfile(targetId, parsed.tab);
          }
        } else {
          // Wait for db.users to hydrate instead of bouncing to currentUser
          setRoute('profile');
        }
        break;
      }
      case 'auth':
        skipNextCtxSyncRef.current = false;
        navigate('/', { replace: true });
        break;
      default:
        skipNextCtxSyncRef.current = false;
        break;
    }
  }, [
    parsed,
    authUser,
    db.users,
    currentUser,
    setRoute,
    openProfile,
    openExploreTag,
    setActiveThreadId,
    setModal,
    setAuthScreenMode,
    getUserByUsername,
    setSettingsSection,
    navigate,
  ]);

  // Sync legacy context-driven route & profileUserId jumps -> real browser URLs
  useEffect(() => {
    if (!authUser) return;
    if (skipNextCtxSyncRef.current) {
      skipNextCtxSyncRef.current = false;
      prevCtxRouteRef.current = route;
      prevProfileUserIdRef.current = profileUserId;
      return;
    }
    const routeChanged = prevCtxRouteRef.current !== route;
    const profileChanged =
      route === 'profile' && prevProfileUserIdRef.current !== profileUserId;
    if (!routeChanged && !profileChanged) return;
    prevCtxRouteRef.current = route;
    prevProfileUserIdRef.current = profileUserId;

    if (route === 'messages' && parsed.page !== 'chat') navigate('/chat');
    else if (route === 'explore' && parsed.page !== 'explore') navigate('/search');
    else if (route === 'activity' && parsed.page !== 'activity') navigate('/activity');
    else if (route === 'settings' && parsed.page !== 'settings') navigate('/settings');
    else if (route === 'profile') {
      const targetUser = profileUserId
        ? db.users.find((u) => u.id === profileUserId)
        : currentUser;
      const targetPath = targetUser?.username
        ? `/@${targetUser.username}`
        : profileUserId
        ? `/profile/${encodeURIComponent(profileUserId)}`
        : `/@${currentUser.username}`;
      const isSameProfile =
        parsed.page === 'profile' &&
        !parsed.sub &&
        ((targetUser?.username &&
          parsed.username?.toLowerCase() === targetUser.username.toLowerCase()) ||
          (profileUserId && parsed.userId === profileUserId));
      if (!isSameProfile) {
        navigate(targetPath);
      }
    } else if (route === 'home' && parsed.page !== 'home') {
      navigate('/');
    }
  }, [route, profileUserId, authUser, parsed, navigate, db.users, currentUser]);

  // Open shared story deep link (?story=<storyId>) once stories load
  useEffect(() => {
    if (!authUser || db.stories.length === 0) return;
    const url = new URL(window.location.href);
    const targetStoryId = url.searchParams.get('story');
    if (!targetStoryId) return;
    const story = db.stories.find((s) => s.id === targetStoryId);
    if (story) {
      url.searchParams.delete('story');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      setModal({ type: 'story', userId: story.userId });
    }
  }, [authUser, db.stories, setModal]);

  return null;
};

const AppWorkspace: React.FC = () => {
  const { authUser, authReady, toast, authBannerUrl, dismissAuthBanner, modal, completeGoogleHandoff } =
    useInstagram();
  const { parsed, navigate } = useRouter();
  const [updateHash, setUpdateHash] = React.useState<string | null>(null);

  // Handle live deep-link OAuth callbacks dispatched straight from Android onNewIntent
  useEffect(() => {
    const onNativeAuthCallback = (ev: Event) => {
      const detail = (ev as CustomEvent<{ hash?: string; search?: string }>).detail || {};
      void completeGoogleHandoff(detail.hash || '', detail.search || '').then((res) => {
        if (res.ok) {
          navigate('/', { replace: true });
        }
      });
    };
    window.addEventListener('feed:auth-callback', onNativeAuthCallback);
    return () => window.removeEventListener('feed:auth-callback', onNativeAuthCallback);
  }, [completeGoogleHandoff, navigate]);

  // Prefetch core lazy route chunks silently right after startup so tab switching is instant
  useEffect(() => {
    if (!authUser) return;
    const run = () => {
      void import('./components/MessagesView');
      void import('./components/ActivityView');
      void import('./components/ExploreView');
      void import('./components/ProfileView');
      void import('./components/SpacesPage');
      void import('./components/DedicatedPages');
      void import('./components/StoryViewer');
      void import('./components/SettingsView');
      void import('./components/pages/GetVerifiedPage');
      void import('./components/pages/AboutPage');
      void import('./components/pages/FounderPage');
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(run, { timeout: 1400 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(run, 400);
    return () => window.clearTimeout(timer);
  }, [authUser]);

  // Automatic website update detection (mirrors Android OTA manifest sync)
  useEffect(() => {
    const win = window as Window & { FeedAndroid?: unknown };
    if (win.FeedAndroid) return; // Native Android APK handles OTA downloads & restarts natively
    let baseline = '';
    let cancelled = false;
    const check = async () => {
      try {
        const res = await fetch(`/ota-manifest.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { bundleHash?: string };
        const hash = data.bundleHash || '';
        if (!hash || cancelled) return;
        if (!baseline) {
          baseline = hash;
        } else if (hash !== baseline) {
          setUpdateHash(hash);
        }
      } catch {
        // offline or local dev
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), 90_000);
    const onVis = () => {
      if (!document.hidden) void check();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const homeTab = parsed.page === 'home' ? parsed.tab : '';

  // Intelligent audio context owner: story > audio-page > feed > none
  useEffect(() => {
    if (modal.type === 'story') {
      setAudioContext('story');
      return;
    }
    if (parsed.page === 'audio') {
      setAudioContext('audio-page');
      return;
    }
    if (parsed.page === 'home' || parsed.page === 'post' || parsed.page === 'reels') {
      setAudioContext('feed');
      return;
    }
    setAudioContext('none');
  }, [parsed.page, modal.type]);

  // Hard Android FLAG_SECURE screenshot & screen-recording block ONLY inside /chat
  useEffect(() => {
    const bridge = (
      window as Window & { FeedAndroid?: { setSecureScreen?: (enabled: boolean) => void } }
    ).FeedAndroid;
    if (!bridge?.setSecureScreen) return;
    const lockChat = Boolean(authUser && parsed.page === 'chat');
    try {
      bridge.setSecureScreen(lockChat);
    } catch {
      // ignore bridge error
    }
    return () => {
      if (lockChat) {
        try {
          bridge.setSecureScreen?.(false);
        } catch {
          // ignore
        }
      }
    };
  }, [authUser, parsed.page]);

  // Reset tracked feed posts when switching between For you / Following / Ghost / custom feed
  useEffect(() => {
    if (parsed.page === 'home') {
      resetFeedAudio();
    }
  }, [parsed.page, homeTab]);

  const updateBanner = updateHash ? (
    <div className="feed-ota-web-pill" role="status">
      <span>New update available</span>
      <button type="button" onClick={() => window.location.reload()}>
        Refresh
      </button>
    </div>
  ) : null;

  const authBanner = authBannerUrl ? (
    <div
      role="status"
      style={{
        position: 'fixed',
        top: 12,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 130,
        background: 'var(--rb-surface)',
        border: '1px solid var(--rb-line)',
        borderRadius: 14,
        boxShadow: 'var(--rb-shadow-pop)',
        padding: '10px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        maxWidth: '92vw',
      }}
    >
      <span style={{ fontSize: 13 }}>Pop-ups are blocked inside this embedded preview.</span>
      <a
        href={authBannerUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="rb-primary-btn"
        style={{ whiteSpace: 'nowrap', textDecoration: 'none' }}
      >
        Open in Browser
      </a>
      <button
        type="button"
        onClick={dismissAuthBanner}
        aria-label="Dismiss sign-in notice"
        style={{ fontSize: 16, padding: '0 4px', color: 'var(--rb-ink-2)', background: 'none', border: 'none', cursor: 'pointer' }}
      >
        ×
      </button>
    </div>
  ) : null;

  if (!authReady) {
    return (
      <div className="ig-auth-loading" aria-label="Loading Feed">
        <FeedAnimatedMark size={56} isRefreshing />
      </div>
    );
  }

  const renderInfoTopic = (topic: string, standalone: boolean) => {
    switch (topic) {
      case 'about':
        return <AboutPage standalone={standalone} />;
      case 'founder':
        return <FounderPage standalone={standalone} />;
      case 'help':
        return <HelpPage standalone={standalone} />;
      case 'privacy':
        return <PrivacyPage standalone={standalone} />;
      case 'terms':
        return <TermsPage standalone={standalone} />;
      case 'storage':
        return <StoragePage standalone={standalone} />;
      case 'verified':
        return <VerifiedInfoPage standalone={standalone} />;
      default:
        return <AboutPage standalone={standalone} />;
    }
  };

  if (parsed.page === 'authHandoff') {
    return (
      <>
        <Suspense fallback={<PageFallback />}>
          <AuthHandoffPage />
        </Suspense>
        {toast && (
          <div className="ig-toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}
      </>
    );
  }

  if (parsed.page === 'authCallback') {
    return (
      <>
        <Suspense fallback={<PageFallback />}>
          <AuthCallbackPage />
        </Suspense>
        {toast && (
          <div className="ig-toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}
      </>
    );
  }

  if (!authUser) {
    if (parsed.page === 'info') {
      return (
        <>
          {updateBanner}
          {authBanner}
          <Suspense fallback={<PageFallback />}>
            {renderInfoTopic(parsed.topic, true)}
          </Suspense>
          {toast && (
            <div className="ig-toast" role="status" aria-live="polite">
              {toast}
            </div>
          )}
        </>
      );
    }
    return (
      <>
        {updateBanner}
        {authBanner}
        <AuthGateView />
        {toast && (
          <div className="ig-toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}
      </>
    );
  }

  const pageKey =
    parsed.page === 'post'
      ? `post-${parsed.postId}`
      : parsed.page === 'audio'
      ? `audio-${parsed.slug}`
      : parsed.page === 'location'
      ? `location-${parsed.slug}`
      : parsed.page === 'insights'
      ? `insights-${parsed.postId ?? 'all'}`
      : parsed.page === 'info'
      ? `info-${parsed.topic}`
      : parsed.page === 'getVerified'
      ? 'get-verified'
      : parsed.page === 'profile'
      ? `profile-${parsed.username ?? parsed.userId ?? 'me'}-${parsed.sub ?? 'view'}`
      : parsed.page === 'settings'
      ? `settings-${parsed.section ?? 'index'}`
      : parsed.page === 'create'
      ? `create-${parsed.mode}-${parsed.songSlug ?? ''}-${parsed.locationName ?? ''}`
      : parsed.page === 'reels'
      ? (parsed.create ? 'reels-create' : 'reels')
      : parsed.page;

  const isChat = parsed.page === 'chat';
  const isStoryCamera = parsed.page === 'create' && parsed.mode === 'story';
  const isReelStudio = parsed.page === 'reels' && Boolean(parsed.create);
  const isFullPageNoNav = isStoryCamera || isReelStudio || parsed.page === 'getVerified';

  return (
    <div
      className={`rb-shell rb-shell--${parsed.page} ${isStoryCamera ? 'rb-shell--story' : ''} ${isReelStudio ? 'rb-shell--reels-studio' : ''}`}
      data-page={isStoryCamera ? 'story' : parsed.page}
    >
      {!isFullPageNoNav && <NavigationShell />}

      <main className={`rb-main ${isChat ? 'rb-main--chat' : ''} ${isStoryCamera ? 'rb-main--story' : ''} ${isReelStudio ? 'rb-main--reels-studio' : ''}`}>
        {updateBanner}
        {authBanner}
        <SwipeNavShell>
          <div key={pageKey} className="rb-route-stage">
            <Suspense fallback={<PageFallback />}>
              {parsed.page === 'home' && <HomeFeed />}
              {parsed.page === 'reels' && (parsed.create ? <ReelStudioPage /> : <ReelsPage />)}
              {parsed.page === 'explore' && <ExploreView />}
              {parsed.page === 'activity' && <ActivityView />}
              {parsed.page === 'chat' && <MessagesView />}
              {parsed.page === 'settings' && <SettingsView />}
              {parsed.page === 'info' && renderInfoTopic(parsed.topic, false)}
              {parsed.page === 'getVerified' && <GetVerifiedPage />}
              {parsed.page === 'post' && <PostPermalinkPage postId={parsed.postId} />}
              {parsed.page === 'audio' && <SongPage slug={parsed.slug} />}
              {parsed.page === 'location' && <LocationPage locationSlug={parsed.slug} />}
              {parsed.page === 'insights' && <InsightsPage postId={parsed.postId} />}
              {parsed.page === 'drafts' && <DraftsPage />}
              {parsed.page === 'saved' && <SavedPage />}
              {parsed.page === 'likes' && <LikesPage />}
              {parsed.page === 'closeFriends' && <CloseFriendsPage />}
              {parsed.page === 'spaces' && (
                <SpacesPage initialSpaceId={parsed.spaceId} initialCreate={parsed.create} />
              )}
              {parsed.page === 'communities' && (
                <CommunitiesPage communityId={parsed.communityId} />
              )}
              {parsed.page === 'create' && (
                <CreatePage
                  initialMode={parsed.mode}
                  quotedPostId={parsed.quotedPostId}
                  initialSongSlug={parsed.songSlug}
                  initialLocation={parsed.locationName}
                />
              )}
              {parsed.page === 'profile' && parsed.sub === 'edit' && <EditProfilePage />}
              {parsed.page === 'profile' && parsed.sub !== 'edit' && <ProfileView />}
            </Suspense>
          </div>
        </SwipeNavShell>
      </main>

      <ModalsRoot />
      <ThreadsModalsRoot />
      <Suspense fallback={null}>
        <CallOverlay />
      </Suspense>

      {toast && (
        <div className="ig-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
};

export function App() {
  useEffect(() => {
    const isMediaTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      return Boolean(target.closest('img, video, .hy-media-frame, .tr-lightbox-stage, .tr-story-frame'));
    };
    const onContextMenu = (e: MouseEvent) => {
      if (isMediaTarget(e.target)) {
        e.preventDefault();
      }
    };
    const onDragStart = (e: DragEvent) => {
      if (isMediaTarget(e.target)) {
        e.preventDefault();
      }
    };
    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('dragstart', onDragStart, true);
    return () => {
      document.removeEventListener('contextmenu', onContextMenu, true);
      document.removeEventListener('dragstart', onDragStart, true);
    };
  }, []);

  return (
    <RouterProvider>
      <InstagramProvider>
        <SettingsProvider>
          <CallProvider>
            <RouterBridge />
            <AppWorkspace />
          </CallProvider>
        </SettingsProvider>
      </InstagramProvider>
    </RouterProvider>
  );
}

export default App;

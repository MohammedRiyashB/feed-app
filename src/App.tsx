import React, { Suspense, lazy } from 'react';
import { AuthGateView } from './components/AuthGateView';
import { FeedAnimatedMark } from './components/FeedBrandMotion';
import { HomeFeed } from './components/HomeFeed';
import { ModalsRoot } from './components/Modals';
import { NavigationShell } from './components/NavigationShell';
import { CallProvider } from './context/CallContext';
import { InstagramProvider, useInstagram } from './context/InstagramContext';
import { SettingsProvider } from './context/SettingsContext';
import { ThreadsModalsRoot } from './components/ThreadsModals';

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

const AppWorkspace: React.FC = () => {
  const { authUser, authReady, route, drawer, toast, authBannerUrl, dismissAuthBanner } =
    useInstagram();
  const isCompact = drawer !== 'none' || route === 'messages';

  const authBanner = authBannerUrl ? (
    <div
      role="status"
      style={{
        position: 'fixed',
        top: 12,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 130,
        background: 'var(--ig-bg-elevated)',
        border: '1px solid var(--ig-border)',
        borderRadius: 12,
        boxShadow: 'var(--ig-shadow-md)',
        padding: '10px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        maxWidth: '92vw',
      }}
    >
      <span style={{ fontSize: 13 }}>
        Pop-ups are blocked inside this embedded preview.
      </span>
      <a
        href={authBannerUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="ig-btn ig-btn--primary"
        style={{ whiteSpace: 'nowrap' }}
      >
        Open in Browser to Sign In
      </a>
      <button
        type="button"
        onClick={dismissAuthBanner}
        aria-label="Dismiss sign-in notice"
        style={{ fontSize: 16, padding: '0 4px', color: 'var(--ig-text-secondary)' }}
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

  if (!authUser) {
    return (
      <>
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

  return (
    <div className={`ig-shell ig-shell--${route}`} data-route={route}>
      <NavigationShell />

      <main
        className={`ig-main ${isCompact ? 'ig-main--compact' : ''} ${
          route === 'messages' ? 'ig-main--messages' : ''
        }`}
      >
        {authBanner}

        <div key={route} className="ig-route-enter">
          <Suspense fallback={<div className="up-lazy-fallback">Loading…</div>}>
            {route === 'home' && <HomeFeed />}
            {route === 'explore' && <ExploreView />}
            {route === 'activity' && <ActivityView />}
            {route === 'messages' && <MessagesView />}
            {route === 'profile' && <ProfileView />}
            {route === 'settings' && <SettingsView />}
          </Suspense>
        </div>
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
  return (
    <InstagramProvider>
      <SettingsProvider>
        <CallProvider>
          <AppWorkspace />
        </CallProvider>
      </SettingsProvider>
    </InstagramProvider>
  );
}

export default App;

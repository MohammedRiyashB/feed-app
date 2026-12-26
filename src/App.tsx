import React from 'react';
import { AuthGateView } from './components/AuthGateView';
import { ExploreView } from './components/ExploreView';
import { HomeFeed } from './components/HomeFeed';
import { InstagramGlyph } from './components/Icons';
import { MessagesView } from './components/MessagesView';
import { ModalsRoot } from './components/Modals';
import { NavigationShell } from './components/NavigationShell';
import { ProfileView } from './components/ProfileView';
import { ReelsView } from './components/ReelsView';
import { InstagramProvider, useInstagram } from './context/InstagramContext';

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
        <InstagramGlyph size={48} />
      </div>
    );
  }

  // Strict live auth gate — users must sign in or create an account to enter Feed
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
    <div className="ig-shell">
      <NavigationShell />

      <main
        className={`ig-main ${isCompact ? 'ig-main--compact' : ''} ${
          route === 'messages' ? 'ig-main--messages' : ''
        }`}
      >
        {authBanner}

        <div key={route} className="ig-route-enter">
          {route === 'home' && <HomeFeed />}
          {route === 'explore' && <ExploreView />}
          {route === 'reels' && <ReelsView />}
          {route === 'messages' && <MessagesView />}
          {route === 'profile' && <ProfileView />}
        </div>
      </main>

      <ModalsRoot />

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
      <AppWorkspace />
    </InstagramProvider>
  );
}

export default App;

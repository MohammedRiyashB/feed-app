import React, { useEffect, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { isInSleepHours, useSettings } from '../context/SettingsContext';
import {
  FeedAnimatedMark,
  FeedBrandLockup,
  triggerFeedRefresh,
  useFeedMotionState,
} from './FeedBrandMotion';
import {
  ArrowLeftIcon,
  BookmarkIcon,
  ChartIcon,
  DraftsIcon,
  ExploreIcon,
  HeartIcon,
  HomeIcon,
  LogOutIcon,
  MenuBarsIcon,
  MessagesIcon,
  PlusIcon,
  QrCodeIcon,
  SearchIcon,
  SettingsGearIcon,
  SpacesIcon,
  StarIcon,
  SunMoonIcon,
  UsersIcon,
  VerifiedBadge,
} from './Icons';
import { AccountSwitcherSheet } from './AccountSwitcherSheet';

const ReelsBetaGlyph: React.FC = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.8" />
    <path d="M10 8.2 16 12l-6 3.8V8.2Z" fill="currentColor" />
    <path d="M8 3 12 8M15 3l4 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const NavigationShell: React.FC = () => {
  const {
    db,
    currentUser,
    markNotificationsRead,
    toggleTheme,
    signOutAccount,
  } = useInstagram();
  const { parsed, pathname, navigate } = useRouter();
  const { settings } = useSettings();
  const { scrollCollapsed, isScrolled, isRefreshing, isRefreshed } = useFeedMotionState(parsed.page);

  const [moreOpen, setMoreOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const profHoldRef = useRef<number | null>(null);
  const profLongFiredRef = useRef(false);

  useEffect(() => {
    setMoreOpen(false);
    setSheetOpen(false);
    setSwitcherOpen(false);
  }, [pathname]);

  const startProfHold = () => {
    profLongFiredRef.current = false;
    if (profHoldRef.current) window.clearTimeout(profHoldRef.current);
    profHoldRef.current = window.setTimeout(() => {
      profLongFiredRef.current = true;
      setSwitcherOpen(true);
    }, 420);
  };
  const cancelProfHold = () => {
    if (profHoldRef.current) {
      window.clearTimeout(profHoldRef.current);
      profHoldRef.current = null;
    }
  };
  const handleProfClick = () => {
    if (profLongFiredRef.current) {
      profLongFiredRef.current = false;
      return;
    }
    go(`/@${currentUser.username}`);
  };

  const quietNow =
    settings.notificationPrefs.pauseAll ||
    (settings.notificationPrefs.quietInSleepMode && isInSleepHours(settings));
  const unreadMessages =
    quietNow || !settings.notificationPrefs.messages
      ? 0
      : db.threads
          .filter((t) => t.participantIds.includes(currentUser.id))
          .reduce((sum, t) => sum + t.unreadCount, 0);
  const unreadNotifs = quietNow ? 0 : db.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setSheetOpen(false);
        setSwitcherOpen(false);
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.altKey) {
        if (e.key === '1') navigate('/');
        if (e.key === '2') navigate('/search');
        if (e.key === '3') {
          markNotificationsRead();
          navigate('/activity');
        }
        if (e.key === '4') navigate('/chat');
        if (e.key === '5') navigate(`/@${currentUser.username}`);
        if (e.key === '6') navigate('/settings');
      } else if (e.key === '/') {
        e.preventDefault();
        navigate('/search');
      }
    };
    const onClick = (e: MouseEvent) => {
      if (moreOpen && moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [moreOpen, navigate, currentUser.username, markNotificationsRead]);

  const go = (path: string) => {
    setMoreOpen(false);
    setSheetOpen(false);
    navigate(path);
  };

  const handleHome = () => {
    if (parsed.page === 'home' && parsed.tab === 'for_you') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      triggerFeedRefresh();
    } else {
      go('/');
    }
  };

  const isHome = parsed.page === 'home';
  const isSearch = parsed.page === 'explore';
  const isActivity = parsed.page === 'activity';
  const isChat = parsed.page === 'chat';
  const isCreate = parsed.page === 'create';
  const isProfile =
    parsed.page === 'profile' &&
    (!parsed.username || parsed.username.toLowerCase() === currentUser.username.toLowerCase()) &&
    (!parsed.userId || parsed.userId === currentUser.id);
  const isSettings = parsed.page === 'settings';

  const menuContent = (
    <>
      <div className="rb-menu-label">Feeds</div>
      <button type="button" className="rb-menu-item" onClick={() => go('/')}>
        <span className="rb-menu-item-left">
          <HomeIcon active={isHome && parsed.tab === 'for_you'} size={18} />
          <span>For you</span>
        </span>
      </button>
      <button type="button" className="rb-menu-item" onClick={() => go('/following')}>
        <span className="rb-menu-item-left">
          <StarIcon size={17} filled={isHome && parsed.tab === 'following'} />
          <span>Following</span>
        </span>
      </button>
      <button type="button" className="rb-menu-item" onClick={() => go('/ghost')}>
        <span className="rb-menu-item-left">
          <PlusIcon size={17} />
          <span>Ghost 24h</span>
        </span>
      </button>
      {settings.customFeeds.map((f) => (
        <button key={f.id} type="button" className="rb-menu-item" onClick={() => go(`/feed/${f.id}`)}>
          <span className="rb-menu-item-left">
            <SearchIcon size={16} />
            <span>{f.name}</span>
          </span>
        </button>
      ))}
      <button type="button" className="rb-menu-item" onClick={() => go('/spaces')}>
        <span className="rb-menu-item-left">
          <SpacesIcon size={18} />
          <span>Live Spaces</span>
        </span>
      </button>
      <button type="button" className="rb-menu-item" onClick={() => go('/communities')}>
        <span className="rb-menu-item-left">
          <UsersIcon size={18} />
          <span>Communities</span>
        </span>
      </button>
      <div className="rb-menu-sep" />
      <button type="button" className="rb-menu-item" onClick={() => go('/insights')}>
        <span className="rb-menu-item-left">
          <ChartIcon size={18} />
          <span>Insights</span>
        </span>
      </button>
      <button type="button" className="rb-menu-item" onClick={() => go('/drafts')}>
        <span className="rb-menu-item-left">
          <DraftsIcon size={18} />
          <span>Drafts</span>
        </span>
        {settings.drafts.length > 0 && <span className="rb-menu-count">{settings.drafts.length}</span>}
      </button>
      <button type="button" className="rb-menu-item" onClick={() => go('/saved')}>
        <span className="rb-menu-item-left">
          <BookmarkIcon size={18} />
          <span>Saved</span>
        </span>
      </button>
      <button type="button" className="rb-menu-item" onClick={() => go('/likes')}>
        <span className="rb-menu-item-left">
          <HeartIcon size={18} color="currentColor" />
          <span>Your likes</span>
        </span>
      </button>
      <button type="button" className="rb-menu-item" onClick={() => go('/close-friends')}>
        <span className="rb-menu-item-left">
          <StarIcon size={18} />
          <span>Close Friends</span>
        </span>
      </button>
      <button type="button" className="rb-menu-item" onClick={() => go(`/@${currentUser.username}/qr`)}>
        <span className="rb-menu-item-left">
          <QrCodeIcon size={18} />
          <span>My QR code</span>
        </span>
      </button>
      <button type="button" className="rb-menu-item" onClick={() => go('/compose/story')}>
        <span className="rb-menu-item-left">
          <PlusIcon size={18} />
          <span>New story</span>
        </span>
      </button>
      <div className="rb-menu-sep" />
      <button
        type="button"
        className="rb-menu-item"
        onClick={() => {
          toggleTheme();
          setMoreOpen(false);
        }}
      >
        <span className="rb-menu-item-left">
          <SunMoonIcon isDark={db.theme === 'dark'} size={18} />
          <span>{db.theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </span>
      </button>
      <button type="button" className="rb-menu-item" onClick={() => go('/settings')}>
        <span className="rb-menu-item-left">
          <SettingsGearIcon size={18} />
          <span>Settings</span>
        </span>
      </button>
      <div className="rb-menu-sep" />
      <button
        type="button"
        className="rb-menu-item is-danger"
        onClick={() => {
          setMoreOpen(false);
          setSheetOpen(false);
          void signOutAccount();
        }}
      >
        <span className="rb-menu-item-left">
          <LogOutIcon size={18} />
          <span>Log out</span>
        </span>
      </button>
    </>
  );

  return (
    <>
      {isRefreshing && (
        <div className="fm-progress-track" aria-hidden="true">
          <div className="fm-progress-bar" />
        </div>
      )}

      {/* Desktop 76px Slim Centered-Icon Left Rail */}
      <aside className="rb-rail" aria-label="Primary navigation">
        <button
          id="nav-brand-logo"
          type="button"
          className="rb-rail-brand"
          onClick={handleHome}
          aria-label="Feed Home"
          title="Home"
        >
          <FeedAnimatedMark size={30} isRefreshing={isRefreshing} isRefreshed={isRefreshed} />
        </button>

        <nav className="rb-rail-center">
          <button
            id="nav-home"
            type="button"
            className={`rb-rail-btn ${isHome ? 'is-active' : ''}`}
            onClick={handleHome}
            title="Home (/)"
            aria-label="Home"
          >
            <HomeIcon active={isHome} size={25} />
          </button>

          <button
            id="nav-explore"
            type="button"
            className={`rb-rail-btn ${isSearch ? 'is-active' : ''}`}
            onClick={() => go('/search')}
            title="Search (/search)"
            aria-label="Search"
          >
            <ExploreIcon active={isSearch} size={25} />
          </button>
          <button
            id="nav-reels"
            type="button"
            className={`rb-rail-btn ${parsed.page === 'reels' && !parsed.create ? 'is-active' : ''}`}
            onClick={() => go('/reels')}
            title="Reels Beta (/reels)"
            aria-label="Reels Beta"
          >
            <ReelsBetaGlyph />
            <span className="rb-reels-rail-label">BETA</span>
          </button>


          <button
            id="nav-create"
            type="button"
            className={`rb-rail-btn is-compose ${isCreate ? 'is-active' : ''}`}
            onClick={() => go('/create')}
            title="Create (/create)"
            aria-label="Create post"
          >
            <PlusIcon size={22} />
          </button>

          <button
            id="nav-activity"
            type="button"
            className={`rb-rail-btn ${isActivity ? 'is-active' : ''}`}
            onClick={() => {
              markNotificationsRead();
              go('/activity');
            }}
            title="Activity (/activity)"
            aria-label="Activity"
          >
            <HeartIcon active={isActivity} size={25} color="currentColor" />
            {unreadNotifs > 0 && <span className="rb-dot" />}
          </button>

          <button
            id="nav-messages"
            type="button"
            className={`rb-rail-btn ${isChat ? 'is-active' : ''}`}
            onClick={() => go('/chat')}
            title="Chat (/chat)"
            aria-label="Chat"
          >
            <MessagesIcon active={isChat} size={25} />
            {unreadMessages > 0 && (
              <span className="rb-badge">{unreadMessages > 99 ? '99+' : unreadMessages}</span>
            )}
          </button>

          <button
            id="nav-spaces"
            type="button"
            className={`rb-rail-btn ${parsed.page === 'spaces' ? 'is-active' : ''}`}
            onClick={() => go('/spaces')}
            title="Live Spaces (/spaces)"
            aria-label="Live Spaces"
          >
            <SpacesIcon size={25} />
          </button>

          <button
            id="nav-profile"
            type="button"
            className={`rb-rail-btn ${isProfile ? 'is-active' : ''}`}
            onPointerDown={startProfHold}
            onPointerUp={cancelProfHold}
            onPointerLeave={cancelProfHold}
            onPointerCancel={cancelProfHold}
            onContextMenu={(e) => {
              e.preventDefault();
              setSwitcherOpen(true);
            }}
            onClick={handleProfClick}
            title={`Profile (/@${currentUser.username}) · Hold to switch accounts`}
            aria-label="Profile"
          >
            <img src={currentUser.avatar} alt={currentUser.username} className="rb-rail-avatar" />
          </button>
        </nav>

        <div className="rb-rail-bottom" ref={moreRef}>
          {moreOpen && (
            <div className="rb-popover" role="menu">
              {menuContent}
            </div>
          )}

          <button
            type="button"
            className={`rb-rail-btn ${isSettings ? 'is-active' : ''}`}
            onClick={() => go('/settings')}
            title="Settings (/settings)"
            aria-label="Settings"
          >
            <SettingsGearIcon size={22} />
          </button>

          <button
            id="nav-more"
            type="button"
            className="rb-rail-btn"
            aria-expanded={moreOpen}
            aria-label="More menu"
            title="More"
            onClick={() => setMoreOpen((v) => !v)}
          >
            <MenuBarsIcon size={23} />
          </button>
        </div>
      </aside>

      {/* Desktop Floating Bottom-Right + Compose Button */}
      <button
        type="button"
        className="rb-fab"
        aria-label="New post"
        title="New post (/create)"
        onClick={() => go('/create')}
      >
        <PlusIcon size={24} />
      </button>

      {/* Mobile Solid Opaque Top Bar (Home only — sub-pages show their own Back header) */}
      {isHome && (
        <header className={`rb-mob-top ${isScrolled ? 'is-scrolled' : ''}`}>
          <button
            id="mobile-menu-btn"
            type="button"
            className="rb-icon-btn"
            aria-label="Open menu"
            onClick={() => setSheetOpen(true)}
          >
            <MenuBarsIcon size={22} />
          </button>

          <button
            id="mobile-brand-logo"
            type="button"
            className="rb-mob-brand"
            aria-label="Feed — tap to refresh"
            onClick={handleHome}
          >
            <FeedBrandLockup
              iconSize={23}
              wordHeight={19}
              collapsed={scrollCollapsed}
              isRefreshing={isRefreshing}
              isRefreshed={isRefreshed}
            />
          </button>

          <button
            id="mobile-reels-btn"
            type="button"
            className="rb-reels-beta-button"
            aria-label="Reels Beta"
            title="FEED Reels — Beta"
            onClick={() => go("/reels")}
          >
            <ReelsBetaGlyph />
            <span>BETA</span>
          </button>
          <button
            id="mobile-search-btn"
            type="button"
            className="rb-icon-btn"
            aria-label="Search"
            onClick={() => go('/search')}
          >
            <SearchIcon size={21} />
          </button>
        </header>
      )}

      {/* Mobile Slide-Up Action Sheet Menu */}
      {sheetOpen && (
        <div
          className="rb-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          onClick={() => setSheetOpen(false)}
        >
          <div className="rb-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="rb-sheet-handle" />
            <button
              type="button"
              className="rb-menu-item"
              onClick={() => go(`/@${currentUser.username}`)}
              style={{ marginBottom: 6 }}
            >
              <span className="rb-menu-item-left">
                <img
                  src={currentUser.avatar}
                  alt={currentUser.username}
                  style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover' }}
                />
                <span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 15 }}>
                    <strong>{currentUser.fullName}</strong>
                    {currentUser.verified && <VerifiedBadge size={13} />}
                  </span>
                  <small style={{ color: 'var(--rb-ink-2)', fontWeight: 500 }}>
                    @{currentUser.username}
                  </small>
                </span>
              </span>
            </button>
            <button
              type="button"
              className="rb-menu-item"
              onClick={() => {
                setSheetOpen(false);
                setSwitcherOpen(true);
              }}
            >
              <span className="rb-menu-item-left">
                <PlusIcon size={17} />
                <span>Switch accounts</span>
              </span>
            </button>
            <div className="rb-menu-sep" />
            {menuContent}
          </div>
        </div>
      )}

      {/* Mobile Floating + Compose Button (appears when footer slides down on scroll) */}
      <button
        type="button"
        className={`rb-mob-fab ${scrollCollapsed && isHome ? 'is-visible' : ''}`}
        aria-label="New post"
        onClick={() => go('/create')}
      >
        <PlusIcon size={22} />
      </button>

      {/* Mobile 5-Slot Borderless Auto-Hide Bottom Tab Dock (hidden on /create full-screen composer) */}
      {!isCreate && (
      <nav
        className={`rb-mob-dock ${scrollCollapsed && !isChat ? 'is-hidden' : ''}`}
        aria-label="Mobile navigation"
      >
        <button
          type="button"
          className={`rb-dock-btn ${isHome ? 'is-active' : ''}`}
          aria-label="Home"
          onClick={handleHome}
        >
          <HomeIcon active={isHome} size={24} />
        </button>

        <button
          id="mobile-messages-btn"
          type="button"
          className={`rb-dock-btn ${isChat ? 'is-active' : ''}`}
          aria-label="Chat"
          onClick={() => go('/chat')}
        >
          <MessagesIcon active={isChat} size={24} />
          {unreadMessages > 0 && (
            <span className="rb-dock-badge">{unreadMessages > 99 ? '99+' : unreadMessages}</span>
          )}
        </button>

        <button
          type="button"
          className="rb-dock-create"
          aria-label="Create post"
          onClick={() => go('/create')}
        >
          <PlusIcon size={22} />
        </button>

        <button
          type="button"
          className={`rb-dock-btn ${isActivity ? 'is-active' : ''}`}
          aria-label="Activity"
          onClick={() => {
            markNotificationsRead();
            go('/activity');
          }}
        >
          <HeartIcon active={isActivity} size={24} color="currentColor" />
          {unreadNotifs > 0 && <span className="rb-dock-dot" />}
        </button>

        <button
          id="mobile-profile-btn"
          type="button"
          className={`rb-dock-btn ${isProfile ? 'is-active' : ''}`}
          aria-label="Profile (hold to switch accounts)"
          onPointerDown={startProfHold}
          onPointerUp={cancelProfHold}
          onPointerLeave={cancelProfHold}
          onPointerCancel={cancelProfHold}
          onContextMenu={(e) => {
            e.preventDefault();
            setSwitcherOpen(true);
          }}
          onClick={handleProfClick}
        >
          <img src={currentUser.avatar} alt={currentUser.username} className="rb-dock-avatar" />
        </button>
      </nav>
      )}

      <AccountSwitcherSheet open={switcherOpen} onClose={() => setSwitcherOpen(false)} />
    </>
  );
};

export const PageHeader: React.FC<{
  title: string;
  backTo?: string;
  right?: React.ReactNode;
}> = ({ title, backTo = '/', right }) => {
  const { goBack } = useRouter();
  return (
    <header className="rb-page-head">
      <button
        type="button"
        className="rb-icon-btn"
        aria-label="Back"
        onClick={() => goBack(backTo)}
      >
        <ArrowLeftIcon size={20} />
      </button>
      <h1 className="rb-page-title">{title}</h1>
      <div style={{ display: 'flex', justifyContent: 'flex-end', minWidth: 36 }}>{right}</div>
    </header>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import {
  FeedAnimatedMark,
  FeedBrandLockup,
  getPageScrollTop,
  triggerFeedRefresh,
  useFeedMotionState,
} from './FeedBrandMotion';
import {
  BookmarkIcon,
  ChartIcon,
  CloseIcon,
  CreateIcon,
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
  StarIcon,
  SunMoonIcon,
  VerifiedBadge,
} from './Icons';
import { useSettings } from '../context/SettingsContext';

export const NavigationShell: React.FC = () => {
  const {
    db,
    route,
    setRoute,
    currentUser,
    setModal,
    openProfile,
    toggleTheme,
    markNotificationsRead,
    signOutAccount,
  } = useInstagram();
  const { settings, setThreadsModal, setSettingsSection } = useSettings();

  const [moreOpen, setMoreOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const { scrollCollapsed, isScrolled, isRefreshing, isRefreshed, showRefreshedPill } =
    useFeedMotionState();

  const unreadMessages = db.threads
    .filter((t) => t.participantIds.includes(currentUser.id))
    .reduce((sum, t) => sum + t.unreadCount, 0);
  const unreadNotifs = db.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setDrawerOpen(false);
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.altKey) {
        if (e.key === '1') setRoute('home');
        if (e.key === '2') setRoute('explore');
        if (e.key === '3') {
          markNotificationsRead();
          setRoute('activity');
        }
        if (e.key === '4') setRoute('messages');
        if (e.key === '5') openProfile(currentUser.id);
      } else if (e.key === '/') {
        e.preventDefault();
        setRoute('explore');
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
  }, [moreOpen, setRoute, openProfile, currentUser.id, markNotificationsRead]);


  // Block Chrome native pull-to-refresh on secondary scrollable routes and trigger internal refresh
  useEffect(() => {
    if (route === 'home' || route === 'messages') return;
    let startX: number | null = null;
    let startY: number | null = null;
    let pulling = false;
    let pulled = false;

    const isInsideScrollable = (el: EventTarget | null): boolean => {
      let node = el instanceof HTMLElement ? el : null;
      while (node && node !== document.body) {
        if (node.closest('.ig-modal-backdrop, .ig-studio-backdrop, input, textarea')) return true;
        if (node.scrollHeight > node.clientHeight + 2 && node.scrollTop > 0) return true;
        node = node.parentElement;
      }
      return false;
    };

    const onStart = (e: TouchEvent) => {
      if (getPageScrollTop() <= 1 && e.touches.length === 1 && !isInsideScrollable(e.target)) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        pulling = false;
        pulled = false;
      } else {
        startX = null;
        startY = null;
      }
    };

    const onMove = (e: TouchEvent) => {
      if (startY === null || startX === null) return;
      const dy = e.touches[0].clientY - startY;
      const dx = Math.abs(e.touches[0].clientX - startX);
      if (!pulling && (dy < -4 || (dx > 8 && dx >= dy) || getPageScrollTop() > 1)) {
        startX = null;
        startY = null;
        return;
      }
      if (dy > 14 && dy > dx * 1.35 && getPageScrollTop() <= 1) {
        if (e.cancelable) e.preventDefault();
        pulling = true;
        if (dy > 76) pulled = true;
      }
    };

    const onEnd = () => {
      if (pulled) triggerFeedRefresh();
      startX = null;
      startY = null;
      pulling = false;
      pulled = false;
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd, { passive: true });
    document.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
    };
  }, [route]);

  const isCompact = route === 'messages';

  const handleBrandOrHome = () => {
    if (route === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      triggerFeedRefresh();
    } else {
      setRoute('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenSaved = () => {
    setMoreOpen(false);
    openProfile(currentUser.id, 'saved');
  };

  return (
    <>
      {/* Top Sweeping Progress Hairline during Reload / Refresh */}
      {isRefreshing && (
        <div className="fm-progress-track" aria-hidden="true">
          <div className="fm-progress-bar" />
        </div>
      )}

      {/* Refreshed Confirmation Pill */}
      {showRefreshedPill && (
        <div className="fm-refreshed-pill" role="status" aria-live="polite">
          <FeedAnimatedMark size={15} isRefreshed />
          <span>Feed updated</span>
        </div>
      )}

      {/* Adaptive Desktop Navigation Rail */}
      <aside
        aria-label="Primary navigation"
        className={`ig-sidebar hy-rail ${isCompact ? 'ig-sidebar--compact is-compact' : ''}`}
      >
        <button
          id="nav-brand-logo"
          type="button"
          className="hy-rail-brand"
          onClick={handleBrandOrHome}
          aria-label="Feed Home — tap to refresh"
          title="Tap to refresh Feed"
        >
          <FeedBrandLockup
            iconSize={28}
            wordHeight={22}
            collapsed={isCompact || scrollCollapsed}
            isRefreshing={isRefreshing}
            isRefreshed={isRefreshed}
          />
        </button>

        <nav className="hy-rail-nav">
          <button
            id="nav-home"
            type="button"
            className={`hy-rail-link ${route === 'home' ? 'is-active' : ''}`}
            onClick={handleBrandOrHome}
            title="Home"
          >
            <HomeIcon active={route === 'home'} size={24} />
            <span className="hy-rail-label">Home</span>
          </button>

          <button
            id="nav-explore"
            type="button"
            className={`hy-rail-link ${route === 'explore' ? 'is-active' : ''}`}
            onClick={() => setRoute('explore')}
            title="Explore"
          >
            <ExploreIcon active={route === 'explore'} size={24} />
            <span className="hy-rail-label">Explore</span>
          </button>

          <button
            id="nav-activity"
            type="button"
            className={`hy-rail-link ${route === 'activity' ? 'is-active' : ''}`}
            onClick={() => {
              markNotificationsRead();
              setRoute('activity');
            }}
            title="Activity"
          >
            <span className="hy-rail-icon-wrap">
              <HeartIcon active={route === 'activity'} size={24} color="currentColor" />
              {unreadNotifs > 0 && <span className="hy-nav-dot" />}
            </span>
            <span className="hy-rail-label">Activity</span>
          </button>

          <button
            id="nav-messages"
            type="button"
            className={`hy-rail-link ${route === 'messages' ? 'is-active' : ''}`}
            onClick={() => setRoute('messages')}
            title="Messages"
          >
            <span className="hy-rail-icon-wrap">
              <MessagesIcon active={route === 'messages'} size={24} />
              {unreadMessages > 0 && (
                <span className="hy-nav-badge">{unreadMessages > 99 ? '99+' : unreadMessages}</span>
              )}
            </span>
            <span className="hy-rail-label">Messages</span>
          </button>

          <button
            id="nav-profile"
            type="button"
            className={`hy-rail-link ${route === 'profile' ? 'is-active' : ''}`}
            onClick={() => openProfile(currentUser.id)}
            title="Profile"
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.username}
              className={`hy-rail-avatar ${route === 'profile' ? 'is-active' : ''}`}
            />
            <span className="hy-rail-label">Profile</span>
          </button>

          <button
            id="nav-create"
            type="button"
            className="hy-rail-post-btn"
            aria-label="Create post"
            onClick={() => setModal({ type: 'create', initialMode: 'post' })}
          >
            <span className="hy-post-btn-icon">
              <PlusIcon size={20} />
            </span>
            <span className="hy-post-btn-text">Post</span>
          </button>
        </nav>

        <div className="hy-rail-bottom" ref={moreRef}>
          {moreOpen && (
            <div className="hy-popover hy-popover--rail" role="menu">
              <button
                id="more-theme-toggle"
                type="button"
                role="menuitem"
                onClick={() => {
                  toggleTheme();
                  setMoreOpen(false);
                }}
              >
                <SunMoonIcon isDark={db.theme === 'dark'} size={18} />
                <span>{db.theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
              </button>
              <button type="button" role="menuitem" onClick={handleOpenSaved}>
                <BookmarkIcon size={18} />
                <span>Saved</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  openProfile(currentUser.id, 'likes');
                }}
              >
                <HeartIcon size={18} color="currentColor" />
                <span>Your likes</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  setThreadsModal({ type: 'drafts' });
                }}
              >
                <DraftsIcon size={18} />
                <span>Drafts{settings.drafts.length > 0 ? ` (${settings.drafts.length})` : ''}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  setThreadsModal({ type: 'insights' });
                }}
              >
                <ChartIcon size={18} />
                <span>Insights</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  setModal({ type: 'closeFriends' });
                }}
              >
                <StarIcon size={18} />
                <span>Close Friends</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  setModal({ type: 'create', initialMode: 'story' });
                }}
              >
                <CreateIcon size={18} />
                <span>New story</span>
              </button>
              <div className="hy-popover-sep" />
              <button
                id="more-settings-btn"
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  setSettingsSection('appearance');
                  setRoute('settings');
                }}
              >
                <SettingsGearIcon size={18} />
                <span>Settings</span>
              </button>
              <button
                id="more-logout-btn"
                type="button"
                role="menuitem"
                className="is-danger"
                onClick={() => {
                  setMoreOpen(false);
                  void signOutAccount();
                }}
              >
                <span>Log out</span>
              </button>
            </div>
          )}

          <button
            id="nav-more"
            type="button"
            className="hy-rail-link"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            title="More"
          >
            <MenuBarsIcon />
            <span className="hy-rail-label">More</span>
          </button>
        </div>
      </aside>

      {/* Mobile Frosted Top Header: Home ONLY — Menu Button | Kinetic Feed Logo | Messages */}
      {route === 'home' && (
        <header className={`ig-mobile-header hy-mob-header ${isScrolled ? 'is-scrolled' : ''}`}>
          <button
            id="mobile-menu-btn"
            type="button"
            className="hy-icon-halo hy-halo-muted hy-mob-menu-btn"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <MenuBarsIcon size={22} />
          </button>

          <button
            id="mobile-brand-logo"
            type="button"
            className="hy-mob-brand"
            aria-label="Feed — tap to scroll to top and refresh"
            onClick={handleBrandOrHome}
          >
            <FeedBrandLockup
              iconSize={24}
              wordHeight={20}
              collapsed={scrollCollapsed}
              isRefreshing={isRefreshing}
              isRefreshed={isRefreshed}
            />
          </button>

          <button
            id="mobile-search-btn"
            type="button"
            className="hy-icon-halo hy-halo-muted"
            aria-label="Search"
            onClick={() => setRoute('explore')}
          >
            <SearchIcon size={22} />
          </button>
        </header>
      )}

      {/* Mobile Slide-Out Menu Drawer */}
      {drawerOpen && (
        <div
          className="hy-mob-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          onClick={() => setDrawerOpen(false)}
        >
          <aside className="hy-mob-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="hy-mob-drawer-head">
              <button
                type="button"
                className="hy-mob-drawer-profile"
                onClick={() => {
                  setDrawerOpen(false);
                  openProfile(currentUser.id);
                }}
              >
                <img src={currentUser.avatar} alt={currentUser.username} />
                <div>
                  <strong>
                    <span>{currentUser.fullName}</span>
                    {currentUser.verified && <VerifiedBadge size={13} />}
                  </strong>
                  <small>@{currentUser.username}</small>
                </div>
              </button>
              <button
                type="button"
                className="hy-icon-halo hy-halo-muted"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="hy-mob-drawer-stats">
              <span><strong>{currentUser.followingIds.length}</strong> Following</span>
              <span><strong>{currentUser.followersCount}</strong> Followers</span>
            </div>

            <div className="hy-mob-drawer-sep" />

            <nav className="hy-mob-drawer-nav" aria-label="Menu links">
              <button
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  openProfile(currentUser.id);
                }}
              >
                <img src={currentUser.avatar} alt="" className="hy-drawer-mini-avatar" />
                <span>Profile</span>
              </button>

              <button
                id="drawer-qr-btn"
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  setModal({ type: 'profileQr', userId: currentUser.id });
                }}
              >
                <QrCodeIcon size={20} />
                <span>My QR code</span>
              </button>

              <button
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  openProfile(currentUser.id, 'saved');
                }}
              >
                <BookmarkIcon size={20} />
                <span>Saved</span>
              </button>

              <button
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  setRoute('explore');
                }}
              >
                <ExploreIcon size={20} />
                <span>Explore</span>
              </button>

              <button
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  markNotificationsRead();
                  setRoute('activity');
                }}
              >
                <HeartIcon size={20} color="currentColor" />
                <span>Activity</span>
                {unreadNotifs > 0 && <span className="hy-drawer-pill">{unreadNotifs}</span>}
              </button>

              <button
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  setRoute('messages');
                }}
              >
                <MessagesIcon size={20} />
                <span>Messages</span>
                {unreadMessages > 0 && (
                  <span className="hy-drawer-pill is-accent">
                    {unreadMessages > 99 ? '99+' : unreadMessages}
                  </span>
                )}
              </button>

              <button
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  setModal({ type: 'create', initialMode: 'story' });
                }}
              >
                <CreateIcon size={20} />
                <span>New story</span>
              </button>
            </nav>

            <div className="hy-mob-drawer-sep" />

            <div className="hy-mob-drawer-nav">
              <button
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  openProfile(currentUser.id, 'likes');
                }}
              >
                <HeartIcon size={20} color="currentColor" />
                <span>Your likes</span>
              </button>

              <button
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  setThreadsModal({ type: 'drafts' });
                }}
              >
                <DraftsIcon size={20} />
                <span>Drafts</span>
                {settings.drafts.length > 0 && <span className="hy-drawer-pill">{settings.drafts.length}</span>}
              </button>

              <button
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  setThreadsModal({ type: 'insights' });
                }}
              >
                <ChartIcon size={20} />
                <span>Insights</span>
              </button>

              <button
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  setModal({ type: 'closeFriends' });
                }}
              >
                <StarIcon size={20} />
                <span>Close Friends</span>
              </button>

              <button
                id="drawer-settings-btn"
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  setDrawerOpen(false);
                  setSettingsSection('appearance');
                  setRoute('settings');
                }}
              >
                <SettingsGearIcon size={20} />
                <span>Settings</span>
              </button>

              <button
                id="drawer-theme-toggle"
                type="button"
                className="hy-mob-drawer-item"
                onClick={() => {
                  toggleTheme();
                }}
              >
                <SunMoonIcon isDark={db.theme === 'dark'} size={20} />
                <span>{db.theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
              </button>

              <button
                id="drawer-logout-btn"
                type="button"
                className="hy-mob-drawer-item is-danger"
                onClick={() => {
                  setDrawerOpen(false);
                  void signOutAccount();
                }}
              >
                <LogOutIcon size={20} />
                <span>Log out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Translucent Dock: Home | Messages | + | Activity | Profile */}
      <nav className="ig-mobile-bottom hy-mob-dock" aria-label="Mobile navigation">
        <button
          type="button"
          className={`hy-dock-btn ${route === 'home' ? 'is-active' : ''}`}
          aria-label="Home"
          onClick={handleBrandOrHome}
        >
          <HomeIcon active={route === 'home'} size={24} />
        </button>

        <button
          id="mobile-messages-btn"
          type="button"
          className={`hy-dock-btn ${route === 'messages' ? 'is-active' : ''}`}
          aria-label="Messages"
          onClick={() => setRoute('messages')}
        >
          <span className="hy-rail-icon-wrap">
            <MessagesIcon active={route === 'messages'} size={24} />
            {unreadMessages > 0 && (
              <span className="hy-nav-badge">{unreadMessages > 99 ? '99+' : unreadMessages}</span>
            )}
          </span>
        </button>

        <button
          type="button"
          className="hy-dock-create"
          aria-label="Create post"
          onClick={() => setModal({ type: 'create', initialMode: 'post' })}
        >
          <PlusIcon size={22} />
        </button>

        <button
          type="button"
          className={`hy-dock-btn ${route === 'activity' ? 'is-active' : ''}`}
          aria-label="Activity"
          onClick={() => {
            markNotificationsRead();
            setRoute('activity');
          }}
        >
          <span className="hy-rail-icon-wrap">
            <HeartIcon active={route === 'activity'} size={24} color="currentColor" />
            {unreadNotifs > 0 && <span className="hy-nav-dot" />}
          </span>
        </button>

        <button
          type="button"
          className={`hy-dock-btn ${route === 'profile' ? 'is-active' : ''}`}
          aria-label="Profile"
          onClick={() => openProfile(currentUser.id)}
        >
          <img
            src={currentUser.avatar}
            alt={currentUser.username}
            className={`hy-rail-avatar ${route === 'profile' ? 'is-active' : ''}`}
          />
        </button>
      </nav>
    </>
  );
};

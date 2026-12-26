import React, { useEffect, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import {
  BookmarkIcon,
  CreateIcon,
  ExploreIcon,
  HeartIcon,
  HomeIcon,
  InstagramGlyph,
  InstagramWordmark,
  MenuBarsIcon,
  MessagesIcon,
  PlusIcon,
  SunMoonIcon,
} from './Icons';

export const NavigationShell: React.FC = () => {
  const {
    db,
    currentUser,
    route,
    setRoute,
    openProfile,
    setModal,
    toggleTheme,
    markNotificationsRead,
    signOutAccount,
  } = useInstagram();

  const [moreOpen, setMoreOpen] = useState(false);

  const isCompact = route === 'messages';
  const unreadMessages = db.threads
    .filter((t) => t.participantIds.includes(currentUser.id))
    .reduce((sum, t) => sum + t.unreadCount, 0);
  const unreadNotifs = db.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        setRoute('explore');
        window.setTimeout(() => document.getElementById('explore-search-input')?.focus(), 40);
      } else if (e.altKey && e.key === '1') {
        setRoute('home');
      } else if (e.altKey && e.key === '2') {
        setRoute('explore');
      } else if (e.altKey && e.key === '3') {
        markNotificationsRead();
        setRoute('activity');
      } else if (e.altKey && e.key === '4') {
        setRoute('messages');
      } else if (e.altKey && e.key === '5') {
        openProfile(currentUser.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setRoute, markNotificationsRead, openProfile, currentUser.id]);

  const handleOpenSaved = () => {
    setMoreOpen(false);
    openProfile(currentUser.id, 'saved');
  };

  return (
    <>
      {/* Desktop Left Navigation Rail (X + Threads hybrid) */}
      <aside
        aria-label="Primary navigation"
        className={`ig-sidebar ${isCompact ? 'ig-sidebar--compact' : ''}`}
      >
        <button
          id="nav-brand-logo"
          type="button"
          className="ig-brand-btn"
          onClick={() => setRoute('home')}
          aria-label="Feed Home"
        >
          <span className="ig-glyph-compact">
            <InstagramGlyph size={26} />
          </span>
          <span className="ig-wordmark-full">
            <InstagramWordmark height={30} />
          </span>
        </button>

        <nav className="ig-nav-list">
          <button
            id="nav-home"
            type="button"
            className={`ig-nav-item ${route === 'home' ? 'is-active' : ''}`}
            onClick={() => setRoute('home')}
          >
            <HomeIcon active={route === 'home'} />
            <span className="ig-nav-label">Home</span>
          </button>

          <button
            id="nav-explore"
            type="button"
            className={`ig-nav-item ${route === 'explore' ? 'is-active' : ''}`}
            onClick={() => setRoute('explore')}
          >
            <ExploreIcon active={route === 'explore'} />
            <span className="ig-nav-label">Explore</span>
          </button>

          <button
            id="nav-activity"
            type="button"
            className={`ig-nav-item ${route === 'activity' ? 'is-active' : ''}`}
            onClick={() => {
              markNotificationsRead();
              setRoute('activity');
            }}
          >
            <HeartIcon active={route === 'activity'} color="currentColor" />
            {unreadNotifs > 0 && <span className="ig-nav-dot" />}
            <span className="ig-nav-label">Activity</span>
          </button>

          <button
            id="nav-messages"
            type="button"
            className={`ig-nav-item ${route === 'messages' ? 'is-active' : ''}`}
            onClick={() => setRoute('messages')}
          >
            <MessagesIcon active={route === 'messages'} />
            {unreadMessages > 0 && <span className="ig-nav-item__badge">{unreadMessages}</span>}
            <span className="ig-nav-label">Messages</span>
          </button>

          <button
            id="nav-profile"
            type="button"
            className={`ig-nav-item ${route === 'profile' ? 'is-active' : ''}`}
            onClick={() => openProfile(currentUser.id)}
          >
            <img
              src={currentUser.avatar}
              alt={currentUser.username}
              className="ig-nav-avatar"
              style={{
                outline: route === 'profile' ? '2px solid var(--ig-text)' : 'none',
                outlineOffset: 1,
              }}
            />
            <span className="ig-nav-label">Profile</span>
          </button>

          <button
            id="nav-create"
            type="button"
            className="hy-sidebar-post-btn"
            onClick={() => setModal({ type: 'create', initialMode: 'post' })}
          >
            {isCompact ? <PlusIcon size={20} /> : <span>Post</span>}
          </button>
        </nav>

        <div className="ig-nav-bottom">
          {moreOpen && (
            <div className="ig-more-popover" role="menu">
              <button
                id="more-theme-toggle"
                type="button"
                className="ig-popover-item"
                onClick={() => {
                  toggleTheme();
                  setMoreOpen(false);
                }}
              >
                <SunMoonIcon isDark={db.theme === 'dark'} size={18} />
                <span>{db.theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
              </button>
              <button type="button" className="ig-popover-item" onClick={handleOpenSaved}>
                <BookmarkIcon size={18} />
                <span>Saved</span>
              </button>
              <button
                type="button"
                className="ig-popover-item"
                onClick={() => {
                  setMoreOpen(false);
                  setModal({ type: 'create', initialMode: 'story' });
                }}
              >
                <CreateIcon size={18} />
                <span>New story</span>
              </button>
              <div style={{ height: 1, background: 'var(--ig-border)', margin: '4px 0' }} />
              <button
                id="more-logout-btn"
                type="button"
                className="ig-popover-item"
                style={{ color: 'var(--ig-error)' }}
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
            className="ig-nav-item"
            onClick={() => setMoreOpen((v) => !v)}
          >
            <MenuBarsIcon />
            <span className="ig-nav-label">More</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header (X + Threads hybrid: Avatar | Feed wordmark | Messages) */}
      <header className="ig-mobile-header hy-mobile-header">
        <button
          type="button"
          className="hy-mobile-avatar-btn"
          aria-label="Open profile"
          onClick={() => openProfile(currentUser.id)}
        >
          <img src={currentUser.avatar} alt={currentUser.username} />
        </button>

        <button
          type="button"
          className="hy-mobile-brand"
          aria-label="Feed Home"
          onClick={() => setRoute('home')}
        >
          <InstagramWordmark height={24} />
        </button>

        <button
          id="mobile-messages-btn"
          type="button"
          className="ig-icon-btn"
          aria-label="Messages"
          style={{ position: 'relative' }}
          onClick={() => setRoute('messages')}
        >
          <MessagesIcon active={route === 'messages'} size={22} />
          {unreadMessages > 0 && (
            <span className="ig-nav-item__badge" style={{ top: 0, right: -2, left: 'auto' }}>
              {unreadMessages}
            </span>
          )}
        </button>
      </header>

      {/* Mobile Bottom Navigation (Threads-style 5-icon bar: Home | Explore | + | Activity | Profile) */}
      <nav className="ig-mobile-bottom hy-mobile-bottom" aria-label="Mobile navigation">
        <button
          type="button"
          className={`ig-mobile-nav-btn ${route === 'home' ? 'is-active' : ''}`}
          aria-label="Home"
          onClick={() => setRoute('home')}
        >
          <HomeIcon active={route === 'home'} />
        </button>

        <button
          type="button"
          className={`ig-mobile-nav-btn ${route === 'explore' ? 'is-active' : ''}`}
          aria-label="Explore"
          onClick={() => setRoute('explore')}
        >
          <ExploreIcon active={route === 'explore'} />
        </button>

        <button
          type="button"
          className="hy-mobile-create-pill"
          aria-label="Create post"
          onClick={() => setModal({ type: 'create', initialMode: 'post' })}
        >
          <PlusIcon size={22} />
        </button>

        <button
          type="button"
          className={`ig-mobile-nav-btn ${route === 'activity' ? 'is-active' : ''}`}
          aria-label="Activity"
          style={{ position: 'relative' }}
          onClick={() => {
            markNotificationsRead();
            setRoute('activity');
          }}
        >
          <HeartIcon active={route === 'activity'} color="currentColor" />
          {unreadNotifs > 0 && <span className="ig-nav-dot ig-nav-dot--mobile" />}
        </button>

        <button
          type="button"
          className={`ig-mobile-nav-btn ${route === 'profile' ? 'is-active' : ''}`}
          aria-label="Profile"
          onClick={() => openProfile(currentUser.id)}
        >
          <img
            src={currentUser.avatar}
            alt={currentUser.username}
            className="ig-nav-avatar"
            style={{
              width: 24,
              height: 24,
              outline: route === 'profile' ? '2px solid var(--ig-text)' : 'none',
            }}
          />
        </button>
      </nav>
    </>
  );
};

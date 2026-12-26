import React, { useEffect, useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import {
  BookmarkIcon,
  CloseIcon,
  CreateIcon,
  ExploreIcon,
  HeartIcon,
  HomeIcon,
  InstagramGlyph,
  InstagramWordmark,
  MenuBarsIcon,
  MessagesIcon,
  ReelsIcon,
  SearchIcon,
  SunMoonIcon,
  VerifiedBadge,
} from './Icons';

export const NavigationShell: React.FC = () => {
  const {
    db,
    currentUser,
    route,
    setRoute,
    drawer,
    setDrawer,
    openProfile,
    openExploreTag,
    setModal,
    toggleTheme,
    toggleFollow,
    isFollowing,
    markNotificationsRead,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    authUser,
    openAuthGate,
    signOutAccount,
    showToast,
  } = useInstagram();

  const [moreOpen, setMoreOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const isCompact = drawer !== 'none' || route === 'messages';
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
        Boolean(target?.isContentEditable);
      if (isTyping) return;
      if (e.key === '/') {
        e.preventDefault();
        setDrawer('search');
      } else if (e.altKey && e.key === '1') setRoute('home');
      else if (e.altKey && e.key === '2') openExploreTag(null);
      else if (e.altKey && e.key === '3') setRoute('reels');
      else if (e.altKey && e.key === '4') setRoute('messages');
      else if (e.altKey && e.key === '5') openProfile(currentUser.id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setDrawer, setRoute, openExploreTag, openProfile, currentUser.id]);

  const toggleDrawer = (target: 'search' | 'notifications') => {
    setMoreOpen(false);
    if (drawer === target) {
      setDrawer('none');
    } else {
      if (target === 'notifications') {
        markNotificationsRead();
      }
      setDrawer(target);
    }
  };

  // Search results across users, hashtags, and locations
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { users: [], hashtags: [], locations: [] };
    const cleanQ = q.replace(/^[@#]/, '');

    const users = db.users.filter(
      (u) =>
        u.username.toLowerCase().includes(cleanQ) ||
        u.fullName.toLowerCase().includes(cleanQ) ||
        (u.category ?? '').toLowerCase().includes(cleanQ)
    );

    const tagCounts = new Map<string, number>();
    const locSet = new Set<string>();
    for (const p of db.posts) {
      const matches = p.caption.match(/#[a-zA-Z0-9_]+/g) ?? [];
      for (const t of matches) {
        if (t.toLowerCase().includes(cleanQ)) {
          tagCounts.set(t.toLowerCase(), (tagCounts.get(t.toLowerCase()) ?? 0) + 1);
        }
      }
      if (p.location && p.location.toLowerCase().includes(cleanQ)) {
        locSet.add(p.location);
      }
    }

    return {
      users,
      hashtags: Array.from(tagCounts.entries()).map(([tag, count]) => ({ tag, count })),
      locations: Array.from(locSet),
    };
  }, [searchQuery, db.users, db.posts]);

  const handleOpenSaved = () => {
    setMoreOpen(false);
    openProfile(currentUser.id);
    showToast('Open the Saved tab on your profile');
  };

  return (
    <>
      {/* Desktop & Tablet Left Sidebar */}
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
            <InstagramGlyph size={24} />
          </span>
          <span className="ig-wordmark-full">
            <InstagramWordmark height={32} />
          </span>
        </button>

        <nav className="ig-nav-list">
          <button
            id="nav-home"
            type="button"
            className={`ig-nav-item ${route === 'home' && drawer === 'none' ? 'is-active' : ''}`}
            onClick={() => setRoute('home')}
          >
            <HomeIcon active={route === 'home' && drawer === 'none'} />
            <span className="ig-nav-label">Home</span>
          </button>

          <button
            id="nav-search"
            type="button"
            className={`ig-nav-item ${drawer === 'search' ? 'is-active' : ''}`}
            onClick={() => toggleDrawer('search')}
          >
            <SearchIcon active={drawer === 'search'} />
            <span className="ig-nav-label">Search</span>
          </button>

          <button
            id="nav-explore"
            type="button"
            className={`ig-nav-item ${route === 'explore' && drawer === 'none' ? 'is-active' : ''}`}
            onClick={() => {
              openExploreTag(null);
            }}
          >
            <ExploreIcon active={route === 'explore' && drawer === 'none'} />
            <span className="ig-nav-label">Explore</span>
          </button>

          <button
            id="nav-reels"
            type="button"
            className={`ig-nav-item ${route === 'reels' && drawer === 'none' ? 'is-active' : ''}`}
            onClick={() => setRoute('reels')}
          >
            <ReelsIcon active={route === 'reels' && drawer === 'none'} />
            <span className="ig-nav-label">Reels</span>
          </button>

          <button
            id="nav-messages"
            type="button"
            className={`ig-nav-item ${route === 'messages' && drawer === 'none' ? 'is-active' : ''}`}
            onClick={() => setRoute('messages')}
          >
            <MessagesIcon active={route === 'messages' && drawer === 'none'} />
            {unreadMessages > 0 && <span className="ig-nav-item__badge">{unreadMessages}</span>}
            <span className="ig-nav-label">Messages</span>
          </button>

          <button
            id="nav-notifications"
            type="button"
            className={`ig-nav-item ${drawer === 'notifications' ? 'is-active' : ''}`}
            onClick={() => toggleDrawer('notifications')}
          >
            <HeartIcon active={drawer === 'notifications'} color="currentColor" />
            {unreadNotifs > 0 && <span className="ig-nav-dot" />}
            <span className="ig-nav-label">Notifications</span>
          </button>

          <button
            id="nav-create"
            type="button"
            className="ig-nav-item"
            onClick={() => {
              setMoreOpen(false);
              setModal({ type: 'create', initialMode: 'post' });
            }}
          >
            <CreateIcon />
            <span className="ig-nav-label">Create</span>
          </button>

          <button
            id="nav-profile"
            type="button"
            className={`ig-nav-item ${route === 'profile' && drawer === 'none' ? 'is-active' : ''}`}
            onClick={() => openProfile(currentUser.id)}
          >
            <img className="ig-nav-avatar" src={currentUser.avatar} alt={currentUser.username} />
            <span className="ig-nav-label">Profile</span>
          </button>
        </nav>

        <div className="ig-sidebar-footer">
          <button
            id="nav-more"
            type="button"
            className={`ig-nav-item ${moreOpen ? 'is-active' : ''}`}
            onClick={() => setMoreOpen((v) => !v)}
          >
            <MenuBarsIcon />
            <span className="ig-nav-label">More</span>
          </button>

          {moreOpen && (
            <div className="ig-more-menu" role="menu">
              <button
                id="menu-toggle-theme"
                type="button"
                className="ig-more-item"
                onClick={() => {
                  toggleTheme();
                }}
              >
                <span className="ig-more-item--left">
                  <SunMoonIcon isDark={db.theme === 'dark'} />
                  <span>Switch appearance</span>
                </span>
                <span style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>
                  {db.theme === 'dark' ? 'Dark' : 'Light'}
                </span>
              </button>

              <button id="menu-saved" type="button" className="ig-more-item" onClick={handleOpenSaved}>
                <span className="ig-more-item--left">
                  <BookmarkIcon size={18} />
                  <span>Saved</span>
                </span>
              </button>

              <button
                id="menu-switch-account"
                type="button"
                className="ig-more-item"
                onClick={() => {
                  setMoreOpen(false);
                  setModal({ type: 'switchAccount' });
                }}
              >
                <span className="ig-more-item--left">
                  <img className="ig-nav-avatar" src={currentUser.avatar} alt="" />
                  <span>{authUser ? 'Account' : 'Demo account'}</span>
                </span>
              </button>

              {authUser && (
                <>
                  <div className="ig-more-divider" />
                  <button
                    id="menu-sign-out"
                    type="button"
                    className="ig-more-item"
                    onClick={() => {
                      setMoreOpen(false);
                      void signOutAccount();
                    }}
                  >
                    <span>Sign out</span>
                  </button>
                </>
              )}
              {!authUser && (
                <>
                  <div className="ig-more-divider" />
                  <button
                    id="menu-sign-in-direct"
                    type="button"
                    className="ig-more-item"
                    onClick={() => {
                      setMoreOpen(false);
                      openAuthGate('login');
                    }}
                  >
                    <span style={{ color: 'var(--ig-primary)', fontWeight: 600 }}>
                      Log in or create account
                    </span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Slide-out Search Drawer */}
      {drawer === 'search' && (
        <section className="ig-drawer" aria-label="Search panel">
          <div className="ig-drawer__header">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 className="ig-drawer__title">Search</h2>
              <button
                type="button"
                className="ig-icon-btn"
                aria-label="Close search"
                onClick={() => setDrawer('none')}
              >
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="ig-search-input-wrap">
              <span className="ig-search-icon">
                <SearchIcon size={16} />
              </span>
              <input
                id="drawer-search-input"
                type="text"
                className="ig-search-input"
                placeholder="Search users, #tags, or places..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  className="ig-search-clear"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                >
                  ×
                </button>
              )}
            </div>
          </div>

          <div className="ig-drawer__body">
            {!searchQuery.trim() ? (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 20px 10px',
                  }}
                >
                  <strong style={{ fontSize: 15 }}>Recent</strong>
                  {db.recentSearches.length > 0 && (
                    <button
                      type="button"
                      className="ig-link-blue"
                      onClick={clearRecentSearches}
                    >
                      Clear all
                    </button>
                  )}
                </div>

                {db.recentSearches.length === 0 ? (
                  <p style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--ig-text-secondary)' }}>
                    No recent searches.
                  </p>
                ) : (
                  db.recentSearches.map((term) => {
                    const matchedUser = db.users.find(
                      (u) => u.username.toLowerCase() === term.replace(/^@/, '').toLowerCase()
                    );
                    return (
                      <div key={term} className="ig-list-row">
                        <button
                          type="button"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            flex: 1,
                            textAlign: 'left',
                          }}
                          onClick={() => {
                            if (matchedUser) {
                              openProfile(matchedUser.id);
                            } else if (term.startsWith('#')) {
                              openExploreTag(term);
                            } else {
                              setSearchQuery(term);
                            }
                          }}
                        >
                          {matchedUser ? (
                            <img
                              src={matchedUser.avatar}
                              alt={matchedUser.username}
                              style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                            />
                          ) : (
                            <span
                              style={{
                                width: 42,
                                height: 42,
                                borderRadius: '50%',
                                border: '1px solid var(--ig-border)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                              }}
                            >
                              {term.startsWith('#') ? '#' : '📍'}
                            </span>
                          )}
                          <div>
                            <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                              {term}
                              {matchedUser?.verified && <VerifiedBadge size={13} />}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>
                              {matchedUser ? matchedUser.fullName : 'Tap to explore'}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          className="ig-icon-btn"
                          aria-label={`Remove ${term}`}
                          onClick={() => removeRecentSearch(term)}
                        >
                          <CloseIcon size={15} />
                        </button>
                      </div>
                    );
                  })
                )}
              </>
            ) : (
              <div>
                {searchResults.users.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className="ig-list-row"
                    onClick={() => {
                      addRecentSearch(u.username);
                      openProfile(u.id);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <img
                        src={u.avatar}
                        alt={u.username}
                        style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }}
                      />
                      <div>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                          {u.username}
                          {u.verified && <VerifiedBadge size={13} />}
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--ig-text-secondary)' }}>
                          {u.fullName} • {u.followersCount.toLocaleString()} followers
                        </div>
                      </div>
                    </div>
                  </button>
                ))}

                {searchResults.hashtags.map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    className="ig-list-row"
                    onClick={() => {
                      addRecentSearch(item.tag);
                      openExploreTag(item.tag);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: '50%',
                          border: '1px solid var(--ig-border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 18,
                          fontWeight: 600,
                        }}
                      >
                        #
                      </span>
                      <div>
                        <div style={{ fontWeight: 600 }}>{item.tag}</div>
                        <div style={{ fontSize: 13, color: 'var(--ig-text-secondary)' }}>
                          {item.count} {item.count === 1 ? 'post' : 'posts'}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}

                {searchResults.locations.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    className="ig-list-row"
                    onClick={() => {
                      addRecentSearch(loc);
                      openExploreTag(loc);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: '50%',
                          border: '1px solid var(--ig-border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        📍
                      </span>
                      <div>
                        <div style={{ fontWeight: 600 }}>{loc}</div>
                        <div style={{ fontSize: 13, color: 'var(--ig-text-secondary)' }}>Location</div>
                      </div>
                    </div>
                  </button>
                ))}

                {searchResults.users.length === 0 &&
                  searchResults.hashtags.length === 0 &&
                  searchResults.locations.length === 0 && (
                    <p style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--ig-text-secondary)' }}>
                      No results found for “{searchQuery}”.
                    </p>
                  )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Slide-out Notifications Drawer */}
      {drawer === 'notifications' && (
        <section className="ig-drawer" aria-label="Notifications panel">
          <div className="ig-drawer__header">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 className="ig-drawer__title" style={{ marginBottom: 0 }}>
                Notifications
              </h2>
              <button
                type="button"
                className="ig-icon-btn"
                aria-label="Close notifications"
                onClick={() => setDrawer('none')}
              >
                <CloseIcon size={18} />
              </button>
            </div>
          </div>
          <div className="ig-drawer__body">
            {(['Today', 'This Week', 'Earlier'] as const).map((bucket) => {
              const items = db.notifications.filter((n) => n.bucket === bucket);
              if (items.length === 0) return null;
              return (
                <div key={bucket} style={{ marginBottom: 18 }}>
                  <div style={{ padding: '8px 20px', fontWeight: 700, fontSize: 15 }}>{bucket}</div>
                  {items.map((n) => {
                    const actor = db.users.find((u) => u.id === n.actorId);
                    const post = n.postId ? db.posts.find((p) => p.id === n.postId) : undefined;
                    if (!actor) return null;
                    const following = isFollowing(actor.id);
                    return (
                      <div key={n.id} className="ig-list-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
                          <button type="button" onClick={() => openProfile(actor.id)}>
                            <img
                              src={actor.avatar}
                              alt={actor.username}
                              style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                            />
                          </button>
                          <div style={{ fontSize: 13, lineHeight: 1.35 }}>
                            <button
                              type="button"
                              style={{ fontWeight: 600 }}
                              onClick={() => openProfile(actor.id)}
                            >
                              {actor.username}
                            </button>{' '}
                            {n.text}{' '}
                            <span style={{ color: 'var(--ig-text-secondary)' }}>{n.createdAt}</span>
                          </div>
                        </div>

                        {n.type === 'follow' ? (
                          <button
                            type="button"
                            className={`ig-btn ${following ? 'ig-btn--secondary' : 'ig-btn--primary'}`}
                            onClick={() => toggleFollow(actor.id)}
                          >
                            {following ? 'Following' : 'Follow back'}
                          </button>
                        ) : post ? (
                          <button
                            type="button"
                            onClick={() => {
                              setDrawer('none');
                              setModal({ type: 'post', postId: post.id });
                            }}
                          >
                            <img
                              src={post.media[0].src}
                              alt="Post thumbnail"
                              style={{ width: 42, height: 42, borderRadius: 6, objectFit: 'cover' }}
                            />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Mobile Top Bar */}
      <header className="ig-mobile-header">
        <button type="button" onClick={() => setRoute('home')} aria-label="Feed Home">
          <InstagramWordmark height={28} />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            id="mobile-search-btn"
            type="button"
            className="ig-icon-btn"
            aria-label="Search"
            onClick={() => openExploreTag(null)}
          >
            <SearchIcon size={22} />
          </button>
          <button
            id="mobile-notifications-btn"
            type="button"
            className="ig-icon-btn"
            aria-label="Notifications"
            style={{ position: 'relative' }}
            onClick={() => {
              markNotificationsRead();
              setModal({ type: 'notifications' });
            }}
          >
            <HeartIcon size={22} color="currentColor" />
            {unreadNotifs > 0 && <span className="ig-nav-dot ig-nav-dot--mobile" />}
          </button>
          <button
            id="mobile-messages-btn"
            type="button"
            className="ig-icon-btn"
            aria-label="Direct messages"
            style={{ position: 'relative' }}
            onClick={() => setRoute('messages')}
          >
            <MessagesIcon size={22} />
            {unreadMessages > 0 && (
              <span
                className="ig-nav-item__badge"
                style={{ top: 0, right: -2, left: 'auto' }}
              >
                {unreadMessages}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav className="ig-mobile-bottom" aria-label="Mobile navigation">
        <button type="button" aria-label="Home" onClick={() => setRoute('home')}>
          <HomeIcon active={route === 'home'} />
        </button>
        <button type="button" aria-label="Explore" onClick={() => openExploreTag(null)}>
          <ExploreIcon active={route === 'explore'} />
        </button>
        <button type="button" aria-label="Reels" onClick={() => setRoute('reels')}>
          <ReelsIcon active={route === 'reels'} />
        </button>
        <button
          type="button"
          aria-label="Create"
          onClick={() => setModal({ type: 'create', initialMode: 'post' })}
        >
          <CreateIcon />
        </button>
        <button type="button" aria-label="Profile" onClick={() => openProfile(currentUser.id)}>
          <img
            className="ig-nav-avatar"
            src={currentUser.avatar}
            alt={currentUser.username}
            style={{
              width: 26,
              height: 26,
              border: route === 'profile' ? '2px solid var(--ig-text)' : '1px solid var(--ig-border)',
            }}
          />
        </button>
      </nav>
    </>
  );
};

import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { VerifiedBadge } from './Icons';
import { PostCard } from './PostCard';
import { StoriesTray } from './StoriesTray';

type FeedFilter = 'for_you' | 'following' | 'favorites';

export const HomeFeed: React.FC = () => {
  const {
    db,
    currentUser,
    authUser,
    signInWithGoogle,
    signOutAccount,
    isFollowing,
    toggleFollow,
    openProfile,
    setModal,
  } = useInstagram();
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('for_you');

  const visiblePosts = useMemo(() => {
    const sorted = [...db.posts].sort((a, b) => b.timestampMs - a.timestampMs);
    if (feedFilter === 'following') {
      return sorted.filter(
        (p) => p.userId === currentUser.id || currentUser.followingIds.includes(p.userId)
      );
    }
    if (feedFilter === 'favorites') {
      const closeIds = new Set(db.users.filter((u) => u.isCloseFriend).map((u) => u.id));
      return sorted.filter((p) => closeIds.has(p.userId) || p.savedByUserIds.includes(currentUser.id));
    }
    return sorted;
  }, [db.posts, db.users, currentUser, feedFilter]);

  const suggestions = useMemo(() => {
    return db.users
      .filter((u) => u.id !== currentUser.id)
      .sort((a, b) => Number(isFollowing(a.id)) - Number(isFollowing(b.id)))
      .slice(0, 5);
  }, [db.users, currentUser.id, isFollowing]);

  return (
    <div className="ig-home-layout">
      <div className="ig-feed-column">
        <h1 className="sr-only">Feed Home</h1>

        <StoriesTray />

        {/* Feed Filter Bar */}
        <div className="ig-feed-tabs">
          <div className="ig-feed-tab-group" role="tablist" aria-label="Feed view">
            <button
              id="feed-tab-for-you"
              type="button"
              role="tab"
              aria-selected={feedFilter === 'for_you'}
              className={`ig-feed-tab ${feedFilter === 'for_you' ? 'is-active' : ''}`}
              onClick={() => setFeedFilter('for_you')}
            >
              For you
            </button>
            <button
              id="feed-tab-following"
              type="button"
              role="tab"
              aria-selected={feedFilter === 'following'}
              className={`ig-feed-tab ${feedFilter === 'following' ? 'is-active' : ''}`}
              onClick={() => setFeedFilter('following')}
            >
              Following
            </button>
            <button
              id="feed-tab-favorites"
              type="button"
              role="tab"
              aria-selected={feedFilter === 'favorites'}
              className={`ig-feed-tab ${feedFilter === 'favorites' ? 'is-active' : ''}`}
              onClick={() => setFeedFilter('favorites')}
            >
              Favorites
            </button>
          </div>
        </div>

        {/* Feed Stream */}
        <div className="ig-feed-posts">
          {visiblePosts.length === 0 ? (
            <div
              style={{
                padding: '48px 20px',
                textAlign: 'center',
                border: '1px solid var(--ig-border)',
                borderRadius: 12,
              }}
            >
              <p style={{ fontWeight: 600, fontSize: 16, marginBottom: 8 }}>
                No posts in this feed yet
              </p>
              <p style={{ color: 'var(--ig-text-secondary)', marginBottom: 16 }}>
                Follow creators or switch back to For you to discover more photography.
              </p>
              <button
                type="button"
                className="ig-btn ig-btn--primary"
                onClick={() => setFeedFilter('for_you')}
              >
                Show For you
              </button>
            </div>
          ) : (
            visiblePosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      </div>

      {/* Desktop Right Suggestions Sidebar */}
      <aside className="ig-right-rail" aria-label="Account and suggestions">
        <div className="ig-rail-profile">
          <button
            type="button"
            className="ig-rail-user"
            onClick={() => openProfile(currentUser.id)}
          >
            <img className="ig-rail-avatar" src={currentUser.avatar} alt={currentUser.username} />
            <div style={{ textAlign: 'left', minWidth: 0 }}>
              <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                {currentUser.username}
                {currentUser.verified && <VerifiedBadge size={13} />}
              </div>
              <div className="ig-rail-sub">{currentUser.fullName}</div>
            </div>
          </button>
          <button
            id="rail-switch-account-btn"
            type="button"
            className="ig-link-blue"
            onClick={() => (authUser ? void signOutAccount() : void signInWithGoogle())}
          >
            {authUser ? 'Sign out' : 'Sign in'}
          </button>
        </div>

        <div className="ig-rail-heading">
          <span>Suggested for you</span>
          <button
            type="button"
            className="ig-rail-see-all"
            onClick={() => setModal({ type: 'suggestions' })}
          >
            See All
          </button>
        </div>

        <div className="ig-suggestion-list">
          {suggestions.map((u) => {
            const following = isFollowing(u.id);
            return (
              <div key={u.id} className="ig-suggestion-row">
                <button
                  type="button"
                  className="ig-rail-user"
                  onClick={() => openProfile(u.id)}
                >
                  <img
                    src={u.avatar}
                    alt={u.username}
                    style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div style={{ textAlign: 'left', minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}>
                      {u.username}
                      {u.verified && <VerifiedBadge size={12} />}
                    </div>
                    <div className="ig-rail-sub" style={{ fontSize: 12 }}>
                      {u.category ?? 'Suggested for you'}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  className="ig-link-blue"
                  style={{ color: following ? 'var(--ig-text-secondary)' : 'var(--ig-primary)' }}
                  onClick={() => toggleFollow(u.id)}
                >
                  {following ? 'Following' : 'Follow'}
                </button>
              </div>
            );
          })}
        </div>

        <div className="ig-rail-footer">
          About • Help • Press • API • Jobs • Privacy • Terms • Locations • Language
          <br />
          © 2026 FEED
        </div>
      </aside>
    </div>
  );
};

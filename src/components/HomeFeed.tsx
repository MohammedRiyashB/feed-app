import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { GalleryIcon, VerifiedBadge } from './Icons';
import { PostCard } from './PostCard';
import { StoriesTray } from './StoriesTray';

type FeedFilter = 'for_you' | 'following' | 'favorites';

export const HomeFeed: React.FC = () => {
  const {
    db,
    currentUser,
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
      return sorted.filter((p) => p.savedByUserIds.includes(currentUser.id));
    }
    return sorted;
  }, [db.posts, currentUser, feedFilter]);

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
              Saved
            </button>
          </div>
        </div>

        <div className="ig-feed-posts">
          {visiblePosts.length === 0 ? (
            <div className="ig-empty-state">
              <div className="ig-empty-state__icon">
                <GalleryIcon size={30} />
              </div>
              <h2>
                {feedFilter === 'for_you'
                  ? 'Welcome to Feed'
                  : feedFilter === 'following'
                  ? 'No posts from people you follow yet'
                  : 'No saved posts yet'}
              </h2>
              <p>
                {feedFilter === 'for_you'
                  ? 'Share your first photo, story, or reel — real posts from everyone on Feed will show up right here.'
                  : feedFilter === 'following'
                  ? 'Follow people on Feed or switch back to For you to discover live posts.'
                  : 'Tap the bookmark icon on any post to save it here.'}
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="ig-btn ig-btn--primary"
                  onClick={() => setModal({ type: 'create', initialMode: 'post' })}
                >
                  Create post
                </button>
                {feedFilter !== 'for_you' && (
                  <button
                    type="button"
                    className="ig-btn ig-btn--secondary"
                    onClick={() => setFeedFilter('for_you')}
                  >
                    Show For you
                  </button>
                )}
              </div>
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
            onClick={() => void signOutAccount()}
          >
            Sign out
          </button>
        </div>

        <div className="ig-rail-heading">
          <span>People on Feed</span>
          {suggestions.length > 0 && (
            <button
              type="button"
              className="ig-rail-see-all"
              onClick={() => setModal({ type: 'suggestions' })}
            >
              See All
            </button>
          )}
        </div>

        <div className="ig-suggestion-list">
          {suggestions.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--ig-text-secondary)', lineHeight: 1.45 }}>
              Invite friends to sign up at feedmedia.web.app to connect and share in real time.
            </div>
          ) : (
            suggestions.map((u) => {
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
                        {u.category || u.fullName}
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
            })
          )}
        </div>

        <div className="ig-rail-footer">
          About · Help · Privacy · Terms · Locations
          <div style={{ marginTop: 8 }}>© 2026 FEED</div>
        </div>
      </aside>
    </div>
  );
};

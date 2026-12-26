import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  CarouselBadgeIcon,
  CloseIcon,
  CommentIcon,
  HeartIcon,
  ReelsIcon,
  SearchIcon,
  VerifiedBadge,
} from './Icons';

const CATEGORIES = [
  'For You',
  'Photography',
  'Coffee & Food',
  'Nature',
  'Music',
  'Ceramics',
  'Architecture',
];

export const ExploreView: React.FC = () => {
  const {
    db,
    currentUser,
    exploreTag,
    openExploreTag,
    openProfile,
    isFollowing,
    toggleFollow,
    setModal,
  } = useInstagram();
  const [selectedCategory, setSelectedCategory] = useState('For You');
  const [localSearch, setLocalSearch] = useState('');
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const effectiveQuery = (exploreTag || localSearch).trim().toLowerCase();

  const filteredPosts = useMemo(() => {
    return db.posts.filter((p) => {
      if (effectiveQuery) {
        const matchesCaption = p.caption.toLowerCase().includes(effectiveQuery);
        const matchesLoc = (p.location ?? '').toLowerCase().includes(effectiveQuery);
        const matchesCat = p.category.toLowerCase().includes(effectiveQuery);
        return matchesCaption || matchesLoc || matchesCat;
      }
      if (selectedCategory !== 'For You') {
        return p.category === selectedCategory;
      }
      return true;
    });
  }, [db.posts, effectiveQuery, selectedCategory]);

  const suggestedProfiles = useMemo(
    () => db.users.filter((u) => u.id !== currentUser.id && !dismissedIds.includes(u.id)),
    [db.users, currentUser.id, dismissedIds]
  );

  return (
    <div className="ig-explore-page">
      <h1 className="sr-only">Explore Feed</h1>

      {/* Search bar */}
      <div style={{ marginBottom: 12 }}>
        <div className="ig-search-input-wrap">
          <span className="ig-search-icon">
            <SearchIcon size={16} />
          </span>
          <input
            id="explore-search-input"
            type="text"
            className="ig-search-input"
            placeholder="Search posts, #hashtags, or locations..."
            value={exploreTag ?? localSearch}
            onChange={(e) => {
              if (exploreTag) openExploreTag(null);
              setLocalSearch(e.target.value);
            }}
          />
          {(exploreTag || localSearch) && (
            <button
              type="button"
              className="ig-search-clear"
              aria-label="Clear filter"
              onClick={() => {
                openExploreTag(null);
                setLocalSearch('');
              }}
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Topic Chips with subtle scroll fade */}
      <div className="ig-scroll-fade-wrap">
        <div className="ig-explore-chips no-scrollbar">
          {exploreTag && (
            <button
              type="button"
              className="ig-chip is-active"
              onClick={() => openExploreTag(null)}
            >
              {exploreTag} ×
            </button>
          )}
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`ig-chip ${
                !exploreTag && selectedCategory === cat ? 'is-active' : ''
              }`}
              onClick={() => {
                openExploreTag(null);
                setSelectedCategory(cat);
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* 2026 Instagram Discover Carousel: Profiles to look out for */}
      {!effectiveQuery && selectedCategory === 'For You' && suggestedProfiles.length > 0 && (
        <section className="ig-discover-section" aria-label="Profiles to look out for">
          <div className="ig-discover-header">
            <h2 className="ig-discover-title">Profiles to look out for</h2>
            <button
              type="button"
              className="ig-link-blue"
              onClick={() => setModal({ type: 'suggestions' })}
            >
              See all
            </button>
          </div>
          <div className="ig-scroll-fade-wrap">
            <div className="ig-discover-profiles no-scrollbar">
              {suggestedProfiles.map((u) => {
                const following = isFollowing(u.id);
                return (
                  <div key={u.id} className="ig-discover-card">
                    <button
                      type="button"
                      className="ig-discover-dismiss"
                      aria-label={`Dismiss ${u.username}`}
                      onClick={() => setDismissedIds((prev) => [...prev, u.id])}
                    >
                      <CloseIcon size={13} />
                    </button>
                    <button
                      type="button"
                      className="ig-discover-avatar-btn"
                      onClick={() => openProfile(u.id)}
                    >
                      <img src={u.avatar} alt={u.username} />
                    </button>
                    <button
                      type="button"
                      className="ig-discover-name"
                      onClick={() => openProfile(u.id)}
                    >
                      <span>{u.fullName}</span>
                      {u.verified && <VerifiedBadge size={13} />}
                    </button>
                    <span className="ig-discover-handle">
                      @{u.username} • {formatCompactNumber(u.followersCount)}
                    </span>
                    <button
                      type="button"
                      className={`ig-btn ${following ? 'ig-btn--secondary' : 'ig-btn--primary'}`}
                      style={{ width: '100%', marginTop: 10 }}
                      onClick={() => toggleFollow(u.id)}
                    >
                      {following ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Asymmetric 3-Column Explore Bento Grid */}
      {filteredPosts.length === 0 ? (
        <div className="ig-empty-state" style={{ marginTop: 18 }}>
          <h2>{effectiveQuery ? `No results for “${effectiveQuery}”` : 'No posts yet'}</h2>
          <p>
            {effectiveQuery
              ? 'Try another keyword, hashtag, or location.'
              : 'Be the first person on Feed to share a photo or reel.'}
          </p>
          {!effectiveQuery && (
            <button
              type="button"
              className="ig-btn ig-btn--primary"
              onClick={() => setModal({ type: 'create', initialMode: 'post' })}
            >
              Share first post
            </button>
          )}
        </div>
      ) : (
        <div className="ig-explore-grid">
          {filteredPosts.map((post, idx) => {
            const isTall = post.kind === 'reel' && idx % 4 === 2;
            const firstMedia = post.media[0];
            const filterClass =
              firstMedia.filter && firstMedia.filter !== 'normal'
                ? `ig-filter-${firstMedia.filter}`
                : '';

            return (
              <div
                key={post.id}
                role="button"
                tabIndex={0}
                className={`ig-grid-tile ig-grid-tile--portrait ${isTall ? 'ig-grid-tile--tall' : ''}`}
                onClick={() => setModal({ type: 'post', postId: post.id })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setModal({ type: 'post', postId: post.id });
                  }
                }}
              >
                {firstMedia.type === 'video' ? (
                  <video src={firstMedia.src} muted playsInline className={filterClass} />
                ) : (
                  <img src={firstMedia.src} alt={firstMedia.alt} className={filterClass} loading="lazy" />
                )}

                <span className="ig-tile-type-icon">
                  {post.kind === 'reel' ? (
                    <ReelsIcon size={18} />
                  ) : post.kind === 'carousel' ? (
                    <CarouselBadgeIcon size={18} />
                  ) : null}
                </span>

                <div className="ig-tile-overlay">
                  <span className="ig-tile-stat">
                    <HeartIcon active size={18} color="#ffffff" />
                    {formatCompactNumber(post.likedByIds.length)}
                  </span>
                  <span className="ig-tile-stat">
                    <CommentIcon size={18} />
                    {post.comments.length}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

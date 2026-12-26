import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  CarouselBadgeIcon,
  CommentIcon,
  HeartIcon,
  ReelsIcon,
  SearchIcon,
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
  const { db, exploreTag, openExploreTag, setModal } = useInstagram();
  const [selectedCategory, setSelectedCategory] = useState('For You');
  const [localSearch, setLocalSearch] = useState('');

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

  return (
    <div className="ig-explore-page">
      <h1 className="sr-only">Explore Feed</h1>

      {/* Search bar (handy on all viewports, especially mobile) */}
      <div style={{ marginBottom: 14 }}>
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

      {/* Topic Chips */}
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

      {/* Asymmetric 3-Column Explore Bento Grid */}
      {filteredPosts.length === 0 ? (
        <div style={{ padding: '64px 20px', textAlign: 'center', color: 'var(--ig-text-secondary)' }}>
          No posts match “{effectiveQuery}”.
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
                className={`ig-grid-tile ${isTall ? 'ig-grid-tile--tall' : ''}`}
                onClick={() => setModal({ type: 'post', postId: post.id })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setModal({ type: 'post', postId: post.id });
                }}
              >
                <img src={firstMedia.src} alt={firstMedia.alt} className={filterClass} loading="lazy" />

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

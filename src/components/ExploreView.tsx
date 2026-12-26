import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  CarouselBadgeIcon,
  CommentIcon,
  HeartIcon,
  SearchIcon,
  VerifiedBadge,
} from './Icons';
import { PostCard } from './PostCard';

type ExploreTab = 'explore' | 'trending' | 'media' | 'people';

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

  const [tab, setTab] = useState<ExploreTab>('explore');
  const [localSearch, setLocalSearch] = useState('');

  const effectiveQuery = (exploreTag || localSearch).trim().toLowerCase();

  const matchingPosts = useMemo(() => {
    const sorted = [...db.posts].sort((a, b) => b.timestampMs - a.timestampMs);
    if (!effectiveQuery) return sorted;
    return sorted.filter((p) => {
      const author = db.users.find((u) => u.id === p.userId);
      return (
        p.caption.toLowerCase().includes(effectiveQuery) ||
        (p.topic ?? '').toLowerCase().includes(effectiveQuery) ||
        (p.location ?? '').toLowerCase().includes(effectiveQuery) ||
        p.category.toLowerCase().includes(effectiveQuery) ||
        Boolean(author && author.username.toLowerCase().includes(effectiveQuery.replace(/^@/, '')))
      );
    });
  }, [db.posts, db.users, effectiveQuery]);

  const mediaPosts = useMemo(
    () => matchingPosts.filter((p) => p.media.length > 0),
    [matchingPosts]
  );

  const matchingPeople = useMemo(() => {
    const q = effectiveQuery.replace(/^@/, '');
    return db.users
      .filter((u) => u.id !== currentUser.id)
      .filter(
        (u) =>
          !q ||
          u.username.toLowerCase().includes(q) ||
          u.fullName.toLowerCase().includes(q) ||
          u.bio.toLowerCase().includes(q)
      );
  }, [db.users, currentUser.id, effectiveQuery]);

  const trending = useMemo(() => {
    const map = new Map<string, { label: string; count: number; latestPostId: string; userIds: Set<string> }>();
    for (const p of db.posts) {
      const keys = new Set<string>();
      if (p.topic?.trim()) keys.add(p.topic.trim());
      (p.caption.match(/#[a-zA-Z0-9_]+/g) ?? []).forEach((tag) => keys.add(tag));
      if (keys.size === 0 && p.category && p.category !== 'General') keys.add(p.category);
      for (const k of keys) {
        const entry = map.get(k) ?? { label: k, count: 0, latestPostId: p.id, userIds: new Set<string>() };
        entry.count += 1;
        entry.userIds.add(p.userId);
        map.set(k, entry);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [db.posts]);

  return (
    <div className="hy-explore-page">
      <h1 className="sr-only">Explore Feed</h1>

      {/* X-style sticky search header */}
      <div className="hy-explore-search-bar">
        <div className="ig-search-input-wrap">
          <span className="ig-search-icon">
            <SearchIcon size={16} />
          </span>
          <input
            id="explore-search-input"
            type="text"
            className="ig-search-input"
            placeholder="Search posts, topics, #tags, or people..."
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
              aria-label="Clear search"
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

      {/* X-style tabs: Explore | Trending | Media | People */}
      <div className="hy-feed-tabs" role="tablist" aria-label="Explore sections">
        {(
          [
            { id: 'explore', label: 'Explore' },
            { id: 'trending', label: 'Trending' },
            { id: 'media', label: 'Media' },
            { id: 'people', label: 'People' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`hy-feed-tab ${tab === item.id ? 'is-active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {exploreTag && (
        <div className="hy-active-filter-bar">
          <span>
            Showing results for <strong>{exploreTag}</strong>
          </span>
          <button type="button" className="ig-link-blue" onClick={() => openExploreTag(null)}>
            Clear
          </button>
        </div>
      )}

      {/* Trending tab or top strip inside Explore */}
      {(tab === 'trending' || (tab === 'explore' && !effectiveQuery && trending.length > 0)) && (
        <section className="hy-trending-section">
          <h2 className="hy-section-heading">Trending on Feed</h2>
          {trending.length === 0 ? (
            <p className="hy-empty-sub" style={{ padding: '0 16px 18px' }}>
              No trending topics yet. Add topics or #hashtags to posts to see them here.
            </p>
          ) : (
            trending.map((t) => {
              const avatars = Array.from(t.userIds)
                .map((uid) => db.users.find((u) => u.id === uid))
                .filter(Boolean)
                .slice(0, 3);
              return (
                <button
                  key={t.label}
                  type="button"
                  className="hy-trend-list-row"
                  onClick={() => {
                    openExploreTag(t.label);
                    setTab('explore');
                  }}
                >
                  <div>
                    <span className="hy-trend-meta">Trending · {t.count} {t.count === 1 ? 'post' : 'posts'}</span>
                    <strong>{t.label}</strong>
                    {avatars.length > 0 && (
                      <div className="hy-avatar-stack">
                        {avatars.map((u) => (
                          <img key={u!.id} src={u!.avatar} alt="" />
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </section>
      )}

      {/* People tab */}
      {tab === 'people' && (
        <section className="hy-people-list">
          {matchingPeople.length === 0 ? (
            <div className="hy-empty-inline">
              <p className="hy-empty-title">No matching people</p>
              <p className="hy-empty-sub">Invite friends to sign up at feedmedia.web.app.</p>
            </div>
          ) : (
            matchingPeople.map((u) => {
              const following = isFollowing(u.id);
              return (
                <div key={u.id} className="hy-activity-row">
                  <button type="button" className="hy-activity-avatar-wrap" onClick={() => openProfile(u.id)}>
                    <img src={u.avatar} alt={u.username} className="hy-activity-avatar" />
                  </button>
                  <button
                    type="button"
                    className="hy-activity-content"
                    style={{ textAlign: 'left' }}
                    onClick={() => openProfile(u.id)}
                  >
                    <div className="hy-activity-top">
                      <strong>{u.fullName}</strong>
                      {u.verified && <VerifiedBadge size={12} />}
                    </div>
                    <p className="hy-activity-text">@{u.username}</p>
                    {u.bio && <p className="hy-activity-snippet">{u.bio}</p>}
                  </button>
                  <button
                    type="button"
                    className={`hy-follow-pill ${following ? 'is-following' : ''}`}
                    onClick={() => toggleFollow(u.id)}
                  >
                    {following ? 'Following' : 'Follow'}
                  </button>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Media 3-column Instagram photo grid */}
      {tab === 'media' && (
        mediaPosts.length === 0 ? (
          <div className="hy-empty-inline">
            <p className="hy-empty-title">No photos yet</p>
            <p className="hy-empty-sub">Photos shared on Feed will appear in this grid.</p>
          </div>
        ) : (
          <div className="ig-explore-grid" style={{ padding: '4px 0 32px' }}>
            {mediaPosts.map((post) => {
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
                  className="ig-grid-tile ig-grid-tile--portrait"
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
                  {post.media.length > 1 && (
                    <span className="ig-tile-type-icon">
                      <CarouselBadgeIcon size={18} />
                    </span>
                  )}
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
        )
      )}

      {/* Explore stream */}
      {tab === 'explore' && (
        <section className="hy-stream">
          {matchingPosts.length === 0 ? (
            <div className="hy-empty-inline">
              <p className="hy-empty-title">
                {effectiveQuery ? `No results for “${effectiveQuery}”` : 'No posts yet'}
              </p>
              <p className="hy-empty-sub">
                {effectiveQuery
                  ? 'Try another topic, #hashtag, or username.'
                  : 'Be the first person on Feed to share a post, thread, or photo.'}
              </p>
              {!effectiveQuery && (
                <button
                  type="button"
                  className="hy-follow-pill"
                  onClick={() => setModal({ type: 'create', initialMode: 'post' })}
                >
                  Create post
                </button>
              )}
            </div>
          ) : (
            matchingPosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </section>
      )}
    </div>
  );
};

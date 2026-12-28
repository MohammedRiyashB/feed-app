import React, { useEffect, useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  getAlgorithmSeed,
  rankPeopleSuggestions,
  rankPostsInstagramStyle,
  rankTrendingTopics,
  reshuffleAlgorithmSeed,
  subscribeAlgorithmSeed,
} from '../services/feedAlgorithm';
import { formatCleanAltText } from '../services/musicService';
import {
  CarouselBadgeIcon,
  CommentIcon,
  HeartIcon,
  SearchIcon,
  VerifiedBadge,
} from './Icons';
import { PostCard } from './PostCard';

type ExploreTab = 'explore' | 'trending' | 'media' | 'people';

const TABS: { id: ExploreTab; label: string }[] = [
  { id: 'explore', label: 'Explore' },
  { id: 'trending', label: 'Trending' },
  { id: 'media', label: 'Media' },
  { id: 'people', label: 'People' },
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

  const [tab, setTab] = useState<ExploreTab>('explore');
  const [localSearch, setLocalSearch] = useState('');
  const [algoSeed, setAlgoSeed] = useState<number>(() => getAlgorithmSeed());
  useEffect(() => subscribeAlgorithmSeed(setAlgoSeed), []);

  const effectiveQuery = (exploreTag || localSearch).trim().toLowerCase();

  const matchingPosts = useMemo(() => {
    const filtered = !effectiveQuery
      ? db.posts
      : db.posts.filter((p) => {
          const author = db.users.find((u) => u.id === p.userId);
          return (
            formatCleanAltText(p.caption, '', 2200).toLowerCase().includes(effectiveQuery) ||
            (p.topic ?? '').toLowerCase().includes(effectiveQuery) ||
            (p.location ?? '').toLowerCase().includes(effectiveQuery) ||
            p.category.toLowerCase().includes(effectiveQuery) ||
            Boolean(author && author.username.toLowerCase().includes(effectiveQuery.replace(/^@/, '')))
          );
        });
    return rankPostsInstagramStyle(filtered, {
      seed: algoSeed,
      currentUserId: currentUser.id,
      isFollowing,
      mode: 'explore',
    });
  }, [db.posts, db.users, effectiveQuery, algoSeed, currentUser.id, isFollowing]);

  const mediaPosts = useMemo(
    () =>
      rankPostsInstagramStyle(
        matchingPosts.filter((p) => p.media.length > 0),
        {
          seed: algoSeed ^ 0x51a7b3,
          currentUserId: currentUser.id,
          isFollowing,
          mode: 'media',
        }
      ),
    [matchingPosts, algoSeed, currentUser.id, isFollowing]
  );

  const matchingPeople = useMemo(() => {
    const q = effectiveQuery.replace(/^@/, '');
    const filtered = db.users
      .filter((u) => u.id !== currentUser.id)
      .filter(
        (u) =>
          !q ||
          u.username.toLowerCase().includes(q) ||
          u.fullName.toLowerCase().includes(q) ||
          u.bio.toLowerCase().includes(q)
      );
    return rankPeopleSuggestions(filtered, {
      seed: algoSeed,
      isFollowing,
      hasQuery: Boolean(q),
    });
  }, [db.users, currentUser.id, effectiveQuery, algoSeed, isFollowing]);

  const trending = useMemo(() => {
    const map = new Map<
      string,
      {
        label: string;
        count: number;
        userIds: Set<string>;
        thumbSrc?: string;
        latestMs: number;
        engagement: number;
      }
    >();
    for (const p of db.posts) {
      const keys = new Set<string>();
      if (p.topic?.trim()) keys.add(p.topic.trim());
      (p.caption.match(/#[a-zA-Z0-9_]+/g) ?? []).forEach((tag) => keys.add(tag));
      if (keys.size === 0 && p.category && p.category !== 'General') keys.add(p.category);
      const eng = p.likedByIds.length + p.comments.length * 2 + p.repostedByIds.length * 2;
      for (const k of keys) {
        const entry = map.get(k) ?? {
          label: k,
          count: 0,
          userIds: new Set<string>(),
          thumbSrc: undefined,
          latestMs: p.timestampMs,
          engagement: 0,
        };
        entry.count += 1;
        entry.userIds.add(p.userId);
        entry.engagement += eng;
        if (!entry.thumbSrc && p.media[0]?.type === 'image') {
          entry.thumbSrc = p.media[0].src;
        }
        if (p.timestampMs > entry.latestMs) entry.latestMs = p.timestampMs;
        map.set(k, entry);
      }
    }
    return rankTrendingTopics(Array.from(map.values()), algoSeed).slice(0, 12);
  }, [db.posts, algoSeed]);

  const activeTabIdx = TABS.findIndex((t) => t.id === tab);

  return (
    <div className="hy-column-page hy-view-enter" onDoubleClick={() => reshuffleAlgorithmSeed()}>
      <h1 className="sr-only">Explore Feed</h1>

      {/* Sticky Single-Pill Search Header + Tabs (fixes nested double-pill bug) */}
      <div className="hy-sticky-top">
        <div className="hy-explore-search-row">
          <div className="hy-search-pill">
            <SearchIcon size={16} />
            <input
              id="explore-search-input"
              type="search"
              placeholder="Search posts, topics, #tags, or people…"
              value={exploreTag ?? localSearch}
              onChange={(e) => {
                if (exploreTag) openExploreTag(null);
                setLocalSearch(e.target.value);
              }}
            />
            {(exploreTag || localSearch) && (
              <button
                type="button"
                className="hy-search-clear"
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

        <div
          className="hy-tabs"
          role="tablist"
          aria-label="Explore sections"
          style={{ '--tab-count': TABS.length, '--tab-index': activeTabIdx } as React.CSSProperties}
        >
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={`hy-tab ${tab === item.id ? 'is-active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              <span>{item.label}</span>
            </button>
          ))}
          <span className="hy-tab-indicator" aria-hidden="true" />
        </div>
      </div>

      {exploreTag && (
        <div className="hy-filter-banner">
          <span>
            Showing results for <strong>{exploreTag}</strong>
          </span>
          <button type="button" className="hy-link-btn" onClick={() => openExploreTag(null)}>
            Clear
          </button>
        </div>
      )}

      {/* X-style Trending section with stacked avatars + optional right-side 64×64 thumbnail */}
      {(tab === 'trending' || (tab === 'explore' && !effectiveQuery && trending.length > 0)) && (
        <section className="hy-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingRight: 16 }}>
            <h2 className="hy-section-title" style={{ margin: 0 }}>Trending on Feed</h2>
            <button
              type="button"
              className="hy-link-btn"
              onClick={() => reshuffleAlgorithmSeed()}
            >
              Shuffle
            </button>
          </div>
          {trending.length === 0 ? (
            <p className="hy-empty-sub hy-pad-x">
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
                  className="hy-explore-trend"
                  onClick={() => {
                    openExploreTag(t.label);
                    setTab('explore');
                  }}
                >
                  <div className="hy-explore-trend-copy">
                    <span className="hy-trend-kicker">Trending</span>
                    <strong>{t.label}</strong>
                    <span className="hy-trend-meta">
                      {avatars.length > 0 && (
                        <span className="hy-avatar-stack">
                          {avatars.map((u) => (
                            <img key={u!.id} src={u!.avatar} alt="" />
                          ))}
                        </span>
                      )}
                      <span>
                        {`${t.count} ${t.count === 1 ? 'post' : 'posts'}`}
                      </span>
                    </span>
                  </div>
                  {t.thumbSrc && (
                    <img src={t.thumbSrc} alt="" className="hy-explore-trend-thumb" />
                  )}
                </button>
              );
            })
          )}
        </section>
      )}

      {/* People tab */}
      {tab === 'people' && (
        <section className="hy-list">
          {matchingPeople.length === 0 ? (
            <div className="hy-empty">
              <p className="hy-empty-title">No matching accounts</p>
              <p className="hy-empty-sub">Try searching a different name or handle.</p>
            </div>
          ) : (
            matchingPeople.map((u) => {
              const following = isFollowing(u.id);
              return (
                <div key={u.id} className="hy-person-row">
                  <button
                    type="button"
                    className="hy-person-main"
                    onClick={() => openProfile(u.id)}
                  >
                    <img src={u.avatar} alt={u.username} />
                    <span>
                      <span className="hy-who-name">
                        <span>{u.fullName}</span>
                        {u.verified && <VerifiedBadge size={13} />}
                      </span>
                      <small>{`@${u.username.trim()}`}</small>
                      {u.bio && <span className="hy-person-bio">{u.bio}</span>}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`hy-pill-solid ${following ? 'is-following' : ''}`}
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

      {/* Instagram-style 3-col Media grid */}
      {tab === 'media' && (
        mediaPosts.length === 0 ? (
          <div className="hy-empty">
            <p className="hy-empty-title">No media posts yet</p>
            <p className="hy-empty-sub">Photos shared on Feed appear here in a crisp grid.</p>
          </div>
        ) : (
          <div className="hy-media-grid">
            {mediaPosts.map((p) => {
              const m = p.media[0];
              if (!m) return null;
              return (
                <button
                  key={p.id}
                  type="button"
                  className="hy-media-tile"
                  aria-label={`View post: ${formatCleanAltText(p.caption, 'member post', 90)}`}
                  onClick={() => setModal({ type: 'post', postId: p.id })}
                >
                  {m.type === 'video' ? (
                    <video src={m.src} muted playsInline preload="metadata" />
                  ) : (
                    <img src={m.src} alt={formatCleanAltText(m.alt || p.caption, 'Shared photo', 140)} loading="lazy" />
                  )}
                  {p.media.length > 1 && (
                    <span className="hy-tile-badge">
                      <CarouselBadgeIcon size={16} />
                    </span>
                  )}
                  <div className="hy-tile-hover">
                    <span>
                      <HeartIcon active size={16} color="#fff" /> {formatCompactNumber(p.likedByIds.length)}
                    </span>
                    <span>
                      <CommentIcon size={16} /> {formatCompactNumber(p.comments.length)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      )}

      {/* Explore stream */}
      {tab === 'explore' && (
        matchingPosts.length === 0 ? (
          <div className="hy-empty">
            <p className="hy-empty-title">Nothing found</p>
            <p className="hy-empty-sub">
              {effectiveQuery
                ? `No posts matched "${effectiveQuery}".`
                : 'Share the first post on Feed to populate Explore.'}
            </p>
          </div>
        ) : (
          <div className="hy-stream">
            {matchingPosts.map((p, i) => (
              <PostCard key={p.id} post={p} index={i} />
            ))}
          </div>
        )
      )}
    </div>
  );
};

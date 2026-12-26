import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  BookmarkIcon,
  CarouselBadgeIcon,
  CommentIcon,
  GridIcon,
  HeartIcon,
  ReelsIcon,
  SunMoonIcon,
  TagPersonIcon,
  VerifiedBadge,
} from './Icons';

type ProfileTab = 'posts' | 'reels' | 'saved' | 'tagged';

export const ProfileView: React.FC = () => {
  const {
    db,
    currentUser,
    profileUserId,
    getUser,
    isFollowing,
    toggleFollow,
    startOrOpenThread,
    setRoute,
    setModal,
    createCollection,
    toggleTheme,
  } = useInstagram();

  const [tab, setTab] = useState<ProfileTab>('posts');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [newCollectionName, setNewCollectionName] = useState('');

  const user = getUser(profileUserId) ?? currentUser;
  const isMe = user.id === currentUser.id;
  const following = isFollowing(user.id);

  const userPosts = useMemo(
    () =>
      db.posts
        .filter((p) => p.userId === user.id)
        .sort((a, b) => b.timestampMs - a.timestampMs),
    [db.posts, user.id]
  );

  const userReels = useMemo(
    () => userPosts.filter((p) => p.kind === 'reel'),
    [userPosts]
  );

  const savedPosts = useMemo(() => {
    const allSaved = db.posts.filter((p) => p.savedByUserIds.includes(currentUser.id));
    if (selectedCollectionId === 'all') return allSaved;
    const col = db.collections.find((c) => c.id === selectedCollectionId);
    if (!col) return allSaved;
    return allSaved.filter((p) => col.postIds.includes(p.id));
  }, [db.posts, db.collections, currentUser.id, selectedCollectionId]);

  const taggedPosts = useMemo(
    () => db.posts.filter((p) => p.tags.some((t) => t.userId === user.id)),
    [db.posts, user.id]
  );

  const userStories = db.stories.filter((s) => s.userId === user.id);
  const userHighlights = db.highlights.filter((h) => h.userId === user.id);

  const activeList =
    tab === 'reels'
      ? userReels
      : tab === 'saved' && isMe
      ? savedPosts
      : tab === 'tagged'
      ? taggedPosts
      : userPosts;

  return (
    <div className="ig-profile-page">
      <header className="ig-profile-header">
        <div className="ig-profile-avatar-wrap">
          <div
            className={`ig-profile-avatar-ring ${
              userStories.length === 0 ? 'ig-profile-avatar-ring--none' : ''
            }`}
            onClick={() => {
              if (userStories.length > 0) {
                setModal({ type: 'story', userId: user.id });
              } else if (isMe) {
                setModal({ type: 'create', initialMode: 'story' });
              }
            }}
          >
            <div className="ig-profile-avatar-inner">
              <img className="ig-profile-avatar" src={user.avatar} alt={user.username} />
            </div>
          </div>
        </div>

        <div className="ig-profile-info">
          <div className="ig-profile-top-row">
            <h1 className="ig-profile-username">
              <span>{user.username}</span>
              {user.verified && <VerifiedBadge size={18} />}
            </h1>

            {isMe ? (
              <>
                <button
                  id="edit-profile-btn"
                  type="button"
                  className="ig-btn ig-btn--secondary"
                  onClick={() => setModal({ type: 'editProfile' })}
                >
                  Edit profile
                </button>
                <button
                  type="button"
                  className="ig-btn ig-btn--secondary"
                  onClick={() => setModal({ type: 'switchAccount' })}
                >
                  Account
                </button>
                <button
                  type="button"
                  className="ig-btn ig-btn--secondary"
                  aria-label="Switch appearance"
                  title="Switch appearance"
                  onClick={toggleTheme}
                  style={{ padding: '0 10px' }}
                >
                  <SunMoonIcon isDark={db.theme === 'dark'} size={17} />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className={`ig-btn ${following ? 'ig-btn--secondary' : 'ig-btn--primary'}`}
                  onClick={() => toggleFollow(user.id)}
                >
                  {following ? 'Following' : 'Follow'}
                </button>
                <button
                  type="button"
                  className="ig-btn ig-btn--secondary"
                  onClick={() => {
                    startOrOpenThread(user.id);
                    setRoute('messages');
                  }}
                >
                  Message
                </button>
              </>
            )}
          </div>

          <div className="ig-profile-stats">
            <span className="ig-profile-stat-btn">
              <strong>{userPosts.length}</strong> posts
            </span>
            <button
              type="button"
              className="ig-profile-stat-btn"
              onClick={() => setModal({ type: 'followers', userId: user.id, tab: 'followers' })}
            >
              <strong>{formatCompactNumber(user.followersCount)}</strong> followers
            </button>
            <button
              type="button"
              className="ig-profile-stat-btn"
              onClick={() => setModal({ type: 'followers', userId: user.id, tab: 'following' })}
            >
              <strong>{user.followingIds.length}</strong> following
            </button>
          </div>

          <div className="ig-profile-bio">
            <div style={{ fontWeight: 600 }}>{user.fullName}</div>
            {user.category && (
              <div style={{ color: 'var(--ig-text-secondary)', marginBottom: 2 }}>
                {user.category}
              </div>
            )}
            <div style={{ whiteSpace: 'pre-line' }}>{user.bio}</div>
            {user.website && (
              <div style={{ color: 'var(--ig-text-link)', fontWeight: 600, marginTop: 3 }}>
                🔗 {user.website}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Story Highlights */}
      {userHighlights.length > 0 && (
        <div className="ig-highlights-row no-scrollbar">
          {userHighlights.map((hl) => (
            <button
              key={hl.id}
              type="button"
              className="ig-highlight-chip"
              onClick={() =>
                setModal({ type: 'story', userId: user.id, highlight: hl })
              }
            >
              <div className="ig-highlight-circle">
                <img src={hl.coverSrc} alt={hl.title} />
              </div>
              <span style={{ fontSize: 12, fontWeight: 600 }}>{hl.title}</span>
            </button>
          ))}
        </div>
      )}

      {/* Profile Tabs */}
      <div className="ig-profile-tabs" role="tablist">
        <button
          type="button"
          className={`ig-profile-tab ${tab === 'posts' ? 'is-active' : ''}`}
          onClick={() => setTab('posts')}
        >
          <GridIcon size={13} />
          <span>Posts</span>
        </button>

        <button
          type="button"
          className={`ig-profile-tab ${tab === 'reels' ? 'is-active' : ''}`}
          onClick={() => setTab('reels')}
        >
          <ReelsIcon size={14} />
          <span>Reels</span>
        </button>

        {isMe && (
          <button
            type="button"
            className={`ig-profile-tab ${tab === 'saved' ? 'is-active' : ''}`}
            onClick={() => setTab('saved')}
          >
            <BookmarkIcon size={13} />
            <span>Saved</span>
          </button>
        )}

        <button
          type="button"
          className={`ig-profile-tab ${tab === 'tagged' ? 'is-active' : ''}`}
          onClick={() => setTab('tagged')}
        >
          <TagPersonIcon size={13} />
          <span>Tagged</span>
        </button>
      </div>

      {/* Saved Collections Bar */}
      {tab === 'saved' && isMe && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: '14px 4px',
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`ig-chip ${selectedCollectionId === 'all' ? 'is-active' : ''}`}
              onClick={() => setSelectedCollectionId('all')}
            >
              All Posts
            </button>
            {db.collections
              .filter((c) => c.userId === currentUser.id)
              .map((col) => (
                <button
                  key={col.id}
                  type="button"
                  className={`ig-chip ${selectedCollectionId === col.id ? 'is-active' : ''}`}
                  onClick={() => setSelectedCollectionId(col.id)}
                >
                  {col.name} ({col.postIds.length})
                </button>
              ))}
          </div>

          <form
            style={{ display: 'flex', gap: 6 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCollectionName.trim()) return;
              createCollection(newCollectionName);
              setNewCollectionName('');
            }}
          >
            <input
              type="text"
              className="ig-input-field"
              placeholder="+ New collection"
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              style={{ width: 150, height: 32, padding: '0 10px' }}
            />
            {newCollectionName.trim() && (
              <button type="submit" className="ig-btn ig-btn--primary">
                Add
              </button>
            )}
          </form>
        </div>
      )}

      {/* 3-Column Profile Photo Grid */}
      {activeList.length === 0 ? (
        <div style={{ padding: '64px 20px', textAlign: 'center', color: 'var(--ig-text-secondary)' }}>
          <p style={{ fontWeight: 600, fontSize: 18, color: 'var(--ig-text)', marginBottom: 6 }}>
            No {tab} yet
          </p>
          {isMe && tab === 'posts' && (
            <button
              type="button"
              className="ig-btn ig-btn--primary"
              onClick={() => setModal({ type: 'create', initialMode: 'post' })}
            >
              Share your first photo
            </button>
          )}
        </div>
      ) : (
        <div className="ig-profile-grid">
          {activeList.map((post) => {
            const m = post.media[0];
            const filterClass =
              m.filter && m.filter !== 'normal' ? `ig-filter-${m.filter}` : '';
            return (
              <div
                key={post.id}
                role="button"
                tabIndex={0}
                className="ig-grid-tile"
                onClick={() => setModal({ type: 'post', postId: post.id })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setModal({ type: 'post', postId: post.id });
                }}
              >
                <img src={m.src} alt={m.alt} className={filterClass} loading="lazy" />
                <span className="ig-tile-type-icon">
                  {post.kind === 'reel' ? (
                    <ReelsIcon size={18} />
                  ) : post.kind === 'carousel' ? (
                    <CarouselBadgeIcon size={18} />
                  ) : null}
                </span>
                <div className="ig-tile-overlay">
                  <span className="ig-tile-stat">
                    <HeartIcon active size={18} color="#fff" />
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

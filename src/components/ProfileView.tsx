import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  CarouselBadgeIcon,
  CommentIcon,
  HeartIcon,
  LinkChainIcon,
  ShareArrowIcon,
  SunMoonIcon,
  VerifiedBadge,
} from './Icons';
import { PostCard } from './PostCard';

export const ProfileView: React.FC = () => {
  const {
    db,
    currentUser,
    profileUserId,
    profileTab,
    setProfileTab,
    getUser,
    isFollowing,
    toggleFollow,
    startOrOpenThread,
    setRoute,
    setModal,
    createCollection,
    toggleTheme,
    showToast,
  } = useInstagram();

  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [newCollectionName, setNewCollectionName] = useState('');

  const user = getUser(profileUserId) ?? currentUser;
  const isMe = user.id === currentUser.id;
  const tab = profileTab === 'saved' && !isMe ? 'posts' : profileTab;
  const setTab = setProfileTab;
  const following = isFollowing(user.id);

  const userPosts = useMemo(
    () =>
      db.posts
        .filter((p) => p.userId === user.id)
        .sort((a, b) => b.timestampMs - a.timestampMs),
    [db.posts, user.id]
  );

  const mediaPosts = useMemo(() => userPosts.filter((p) => p.media.length > 0), [userPosts]);

  const userReplies = useMemo(() => {
    const out: { post: (typeof db.posts)[number]; reply: (typeof db.posts)[number]['comments'][number] }[] = [];
    for (const p of db.posts) {
      for (const c of p.comments) {
        if (c.userId === user.id) {
          out.push({ post: p, reply: c });
        }
      }
    }
    return out;
  }, [db.posts, user.id]);

  const repostedPosts = useMemo(
    () =>
      db.posts
        .filter((p) => p.repostedByIds.includes(user.id))
        .sort((a, b) => b.timestampMs - a.timestampMs),
    [db.posts, user.id]
  );

  const savedPosts = useMemo(() => {
    const allSaved = db.posts.filter((p) => p.savedByUserIds.includes(currentUser.id));
    if (selectedCollectionId === 'all') return allSaved;
    const col = db.collections.find((c) => c.id === selectedCollectionId);
    if (!col) return allSaved;
    return allSaved.filter((p) => col.postIds.includes(p.id));
  }, [db.posts, db.collections, currentUser.id, selectedCollectionId]);

  const userStories = db.stories.filter((s) => s.userId === user.id);

  const handleShareProfile = () => {
    const text = `${window.location.origin}/?user=${user.username}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast(`Copied @${user.username}'s profile link`);
  };

  return (
    <div className="hy-profile-page">
      {/* Threads + X Hybrid Header */}
      <header className="hy-profile-header">
        <div className="hy-profile-top-row">
          <div className="hy-profile-identity">
            <h1 className="hy-profile-fullname">
              <span>{user.fullName}</span>
              {user.verified && <VerifiedBadge size={18} />}
            </h1>
            <p className="hy-profile-handle">
              @{user.username}
              {user.category && <span className="hy-profile-cat"> · {user.category}</span>}
            </p>
          </div>

          <button
            type="button"
            className={`hy-profile-avatar-btn ${userStories.length > 0 ? 'has-story' : ''}`}
            onClick={() => {
              if (userStories.length > 0) setModal({ type: 'story', userId: user.id });
              else if (isMe) setModal({ type: 'create', initialMode: 'story' });
            }}
            aria-label={userStories.length > 0 ? `View ${user.username}'s story` : `${user.username}'s avatar`}
          >
            <img src={user.avatar} alt={user.username} />
          </button>
        </div>

        {user.bio && <p className="hy-profile-bio">{user.bio}</p>}

        {user.website && (
          <a
            href={user.website.startsWith('http') ? user.website : `https://${user.website}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hy-profile-link"
          >
            <LinkChainIcon size={13} />
            <span>{user.website.replace(/^https?:\/\//i, '')}</span>
          </a>
        )}

        {/* Clickable Following / Followers counts */}
        <div className="hy-profile-counts">
          <button
            type="button"
            onClick={() => setModal({ type: 'followers', userId: user.id, tab: 'following' })}
          >
            <strong>{formatCompactNumber(user.followingIds.length)}</strong>{' '}
            <span>Following</span>
          </button>
          <button
            type="button"
            onClick={() => setModal({ type: 'followers', userId: user.id, tab: 'followers' })}
          >
            <strong>{formatCompactNumber(user.followersCount)}</strong>{' '}
            <span>{user.followersCount === 1 ? 'Follower' : 'Followers'}</span>
          </button>
          <span>
            <strong>{userPosts.length}</strong> {userPosts.length === 1 ? 'Post' : 'Posts'}
          </span>
        </div>

        {/* Dual Action Pills (Edit/Share or Follow/Message) */}
        <div className="hy-profile-actions">
          {isMe ? (
            <>
              <button
                type="button"
                className="hy-btn-outline"
                onClick={() => setModal({ type: 'editProfile' })}
              >
                Edit profile
              </button>
              <button
                type="button"
                className="hy-btn-outline"
                onClick={handleShareProfile}
              >
                <ShareArrowIcon size={15} />
                <span>Share profile</span>
              </button>
              <button
                type="button"
                className="hy-btn-icon-outline"
                aria-label="Toggle theme"
                onClick={toggleTheme}
              >
                <SunMoonIcon isDark={db.theme === 'dark'} size={17} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`hy-follow-pill hy-follow-pill--wide ${following ? 'is-following' : ''}`}
                onClick={() => toggleFollow(user.id)}
              >
                {following ? 'Following' : 'Follow'}
              </button>
              <button
                type="button"
                className="hy-btn-outline"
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
      </header>

      {/* Hybrid Tabs: Posts | Replies | Media | Reposts | Saved */}
      <div className="hy-feed-tabs hy-profile-tabs" role="tablist" aria-label="Profile sections">
        {(
          [
            { id: 'posts', label: 'Posts' },
            { id: 'replies', label: 'Replies' },
            { id: 'media', label: 'Media' },
            { id: 'reposts', label: 'Reposts' },
            ...(isMe ? ([{ id: 'saved', label: 'Saved' }] as const) : []),
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`hy-feed-tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Saved Collections Bar */}
      {tab === 'saved' && isMe && (
        <div className="hy-collections-bar">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`hy-pill ${selectedCollectionId === 'all' ? 'is-active' : ''}`}
              onClick={() => setSelectedCollectionId('all')}
            >
              All saved
            </button>
            {db.collections.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`hy-pill ${selectedCollectionId === c.id ? 'is-active' : ''}`}
                onClick={() => setSelectedCollectionId(c.id)}
              >
                {c.name}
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
              placeholder="New collection..."
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              style={{ height: 32, width: 140, padding: '0 10px' }}
            />
            <button type="submit" className="hy-pill is-active">
              Add
            </button>
          </form>
        </div>
      )}

      {/* Tab Contents */}
      {tab === 'posts' && (
        <div className="hy-stream">
          {userPosts.length === 0 ? (
            <div className="hy-empty-inline">
              <p className="hy-empty-title">No posts yet</p>
              {isMe && (
                <button
                  type="button"
                  className="hy-follow-pill"
                  onClick={() => setModal({ type: 'create', initialMode: 'post' })}
                >
                  Write your first post
                </button>
              )}
            </div>
          ) : (
            userPosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      )}

      {tab === 'replies' && (
        <div className="hy-stream">
          {userReplies.length === 0 ? (
            <div className="hy-empty-inline">
              <p className="hy-empty-title">No replies yet</p>
              <p className="hy-empty-sub">Replies to posts and threads will show up here.</p>
            </div>
          ) : (
            userReplies.map(({ post, reply }) => {
              const parentAuthor = getUser(post.userId);
              return (
                <div key={reply.id} className="hy-reply-item">
                  <button
                    type="button"
                    className="hy-reply-parent"
                    onClick={() => setModal({ type: 'post', postId: post.id })}
                  >
                    Replying to @{parentAuthor?.username ?? 'user'}: “{(post.caption || 'Photo post').slice(0, 72)}”
                  </button>
                  <div className="hy-reply-body">
                    <img src={user.avatar} alt={user.username} />
                    <div>
                      <strong>{user.fullName}</strong> <span>@{user.username} · {reply.createdAt}</span>
                      <p>{reply.text}</p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'media' && (
        mediaPosts.length === 0 ? (
          <div className="hy-empty-inline">
            <p className="hy-empty-title">No media yet</p>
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
        )
      )}

      {tab === 'reposts' && (
        <div className="hy-stream">
          {repostedPosts.length === 0 ? (
            <div className="hy-empty-inline">
              <p className="hy-empty-title">No reposts yet</p>
            </div>
          ) : (
            repostedPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                repostedByName={isMe ? 'You' : user.fullName}
              />
            ))
          )}
        </div>
      )}

      {tab === 'saved' && isMe && (
        <div className="hy-stream">
          {savedPosts.length === 0 ? (
            <div className="hy-empty-inline">
              <p className="hy-empty-title">No saved posts yet</p>
              <p className="hy-empty-sub">Tap the bookmark icon on any post to keep it here.</p>
            </div>
          ) : (
            savedPosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      )}
    </div>
  );
};

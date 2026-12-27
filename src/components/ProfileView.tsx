import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import { fetchReelsPage } from '../services/ipfsClient';
import { getInitialsAvatarDataUrl, uploadMediaFile } from '../services/mediaStorage';
import type { Reel } from '../types/reel';
import {
  CarouselBadgeIcon,
  ChartIcon,
  CloseIcon,
  CommentIcon,
  DraftsIcon,
  HeartIcon,
  LinkChainIcon,
  LockShieldIcon,
  PlusIcon,
  SettingsGearIcon,
  ShareArrowIcon,
  StarIcon,
  SunMoonIcon,
  TrashIcon,
  VerifiedBadge,
} from './Icons';
import { PostCard } from './PostCard';
import { useRouter } from '../context/RouterContext';
import { useSettings } from '../context/SettingsContext';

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
    setModal,
    createCollection,
    toggleTheme,
    pinnedPostId,
    closeFriendIds,
    deleteHighlight,
    updateProfile,
    showToast,
  } = useInstagram();
  const { navigate } = useRouter();
  const { settings } = useSettings();

  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [newCollectionName, setNewCollectionName] = useState('');
  const [avatarSheetOpen, setAvatarSheetOpen] = useState(false);
  const [avatarViewOpen, setAvatarViewOpen] = useState(false);
  const [updatingAvatar, setUpdatingAvatar] = useState(false);
  const avatarHoldRef = useRef<number | null>(null);
  const avatarLongFiredRef = useRef(false);
  const avatarFileRef = useRef<HTMLInputElement>(null);

  const user = getUser(profileUserId) ?? currentUser;
  const isMe = user.id === currentUser.id;
  const tab = (profileTab === 'saved' || profileTab === 'likes') && !isMe ? 'posts' : profileTab;
  const setTab = (next: typeof profileTab) => {
    setProfileTab(next);
    navigate(next === 'posts' ? `/@${user.username}` : `/@${user.username}/${next}`);
  };
  const following = isFollowing(user.id);

  const startAvatarHold = () => {
    avatarLongFiredRef.current = false;
    if (avatarHoldRef.current) window.clearTimeout(avatarHoldRef.current);
    avatarHoldRef.current = window.setTimeout(() => {
      avatarLongFiredRef.current = true;
      setAvatarSheetOpen(true);
    }, 420);
  };
  const cancelAvatarHold = () => {
    if (avatarHoldRef.current) {
      window.clearTimeout(avatarHoldRef.current);
      avatarHoldRef.current = null;
    }
  };
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUpdatingAvatar(true);
    try {
      const res = await uploadMediaFile(file, 'avatar');
      await updateProfile({ avatar: res.url });
      showToast('Profile photo updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update profile photo.');
    } finally {
      setUpdatingAvatar(false);
    }
  };
  const handleAvatarRemove = async () => {
    setAvatarSheetOpen(false);
    setUpdatingAvatar(true);
    try {
      await updateProfile({ avatar: getInitialsAvatarDataUrl(currentUser.fullName || currentUser.username) });
      showToast('Profile photo removed');
    } catch {
      showToast('Could not remove profile photo.');
    } finally {
      setUpdatingAvatar(false);
    }
  };

  const [userReels, setUserReels] = useState<Reel[]>([]);

  useEffect(() => {
    let active = true;
    void fetchReelsPage({ pageSize: 18, userId: user.id })
      .then((res) => {
        if (active) setUserReels(res.reels);
      })
      .catch(() => {
        if (active) setUserReels([]);
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  const tabs = useMemo(
    () =>
      [
        { id: 'posts' as const, label: 'Posts' },
        { id: 'reels' as const, label: 'Reels' },
        { id: 'replies' as const, label: 'Replies' },
        { id: 'media' as const, label: 'Media' },
        { id: 'reposts' as const, label: 'Reposts' },
        ...(isMe ? [{ id: 'likes' as const, label: 'Likes' }] : []),
        ...(isMe ? [{ id: 'saved' as const, label: 'Saved' }] : []),
      ],
    [isMe]
  );

  const userPosts = useMemo(
    () =>
      db.posts
        .filter((p) => p.userId === user.id)
        .sort((a, b) => {
          const aPin = isMe && pinnedPostId === a.id ? 1 : 0;
          const bPin = isMe && pinnedPostId === b.id ? 1 : 0;
          if (aPin !== bPin) return bPin - aPin;
          return b.timestampMs - a.timestampMs;
        }),
    [db.posts, user.id, isMe, pinnedPostId]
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

  const likedPosts = useMemo(
    () =>
      db.posts
        .filter((p) => p.likedByIds.includes(currentUser.id))
        .sort((a, b) => b.timestampMs - a.timestampMs),
    [db.posts, currentUser.id]
  );

  const savedPosts = useMemo(() => {
    const allSaved = db.posts.filter((p) => p.savedByUserIds.includes(currentUser.id));
    if (selectedCollectionId === 'all') return allSaved;
    const col = db.collections.find((c) => c.id === selectedCollectionId);
    if (!col) return allSaved;
    return allSaved.filter((p) => col.postIds.includes(p.id));
  }, [db.posts, db.collections, currentUser.id, selectedCollectionId]);

  const userStories = db.stories.filter((s) => s.userId === user.id);
  const canShowProfStoryRing = userStories.length > 0 && (isMe || currentUser.followingIds.includes(user.id));
  const profStoriesAllSeen =
    userStories.length > 0 && userStories.every((s) => s.viewedByIds.includes(currentUser.id));
  const unreadNotifs = db.notifications.filter((n) => !n.read).length;

  const followerAvatars = useMemo(
    () =>
      db.users
        .filter((u) => u.id !== user.id && u.followingIds.includes(user.id))
        .slice(0, 3),
    [db.users, user.id]
  );

  const handleShareProfile = () => {
    setModal({ type: 'profileQr', userId: user.id });
  };

  const activeTabIdx = Math.max(0, tabs.findIndex((t) => t.id === tab));

  return (
    <div className="hy-column-page hy-view-enter">
      {/* Compact Threads-style Top Bar: Insights | Notifications, Theme, Settings */}
      <div className="tr-prof-topbar">
        {isMe ? (
          <button
            type="button"
            className="rb-icon-btn"
            aria-label="Account insights"
            title="Insights"
            onClick={() => navigate('/insights')}
          >
            <ChartIcon size={20} />
          </button>
        ) : (
          <span />
        )}
        <div className="tr-prof-topbar-right">
          <button
            id="profile-notifications-btn"
            type="button"
            className="rb-icon-btn"
            style={{ position: 'relative' }}
            aria-label="Notifications"
            title="Notifications"
            onClick={() => navigate('/activity')}
          >
            <HeartIcon active={false} size={20} color="currentColor" />
            {unreadNotifs > 0 && <span className="rb-dock-dot" />}
          </button>
          <button
            type="button"
            className="rb-icon-btn"
            aria-label="Dark or light theme"
            title="Switch theme"
            onClick={toggleTheme}
          >
            <SunMoonIcon isDark={db.theme === 'dark'} size={19} />
          </button>
          {isMe && (
            <button
              id="profile-settings-btn"
              type="button"
              className="rb-icon-btn"
              aria-label="Settings"
              title="Settings"
              onClick={() => navigate('/settings')}
            >
              <SettingsGearIcon size={20} />
            </button>
          )}
        </div>
      </div>

      {/* Threads + X Hybrid Identity Header */}
      <header className="hy-prof-head">
        <div className="hy-prof-top">
          <div className="hy-prof-id">
            <h1 className="hy-prof-name">
              <span>{user.fullName}</span>
              {user.verified && <VerifiedBadge size={18} />}
            </h1>
            <p className="hy-prof-handle">@{user.username}</p>
            {user.category && <span className="hy-prof-badge">{user.category}</span>}
          </div>

          <input
            ref={avatarFileRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => void handleAvatarUpload(e)}
          />
          <button
            type="button"
            className={`hy-prof-avatar ${canShowProfStoryRing ? (profStoriesAllSeen ? 'has-story nool-avatar-ring is-seen' : 'has-story nool-avatar-ring') : ''}`}
            onPointerDown={startAvatarHold}
            onPointerUp={cancelAvatarHold}
            onPointerLeave={cancelAvatarHold}
            onPointerCancel={cancelAvatarHold}
            onContextMenu={(e) => {
              e.preventDefault();
              setAvatarSheetOpen(true);
            }}
            onClick={() => {
              if (avatarLongFiredRef.current) {
                avatarLongFiredRef.current = false;
                return;
              }
              if (userStories.length > 0) setModal({ type: 'story', userId: user.id });
              else if (isMe) navigate('/compose/story');
              else setAvatarViewOpen(true);
            }}
            aria-label={userStories.length > 0 ? `View ${user.username}'s story` : `${user.username}'s avatar (hold for photo options)`}
          >
            {canShowProfStoryRing && !profStoriesAllSeen && (
              <span className="nool-thread-orbit" aria-hidden="true" />
            )}
            <img src={user.avatar} alt={user.username} />
            {updatingAvatar && <span className="tr-edit-avatar-busy">…</span>}
          </button>
        </div>

        {user.bio && <p className="hy-prof-bio">{user.bio}</p>}

        {isMe && settings.privateProfile && (
          <span className="hy-prof-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 6 }}>
            <LockShieldIcon size={11} /> Private profile
          </span>
        )}

        {isMe && settings.profileInterests.length > 0 && (
          <div className="tr-chip-row" style={{ marginTop: 8 }}>
            {settings.profileInterests.map((tag) => (
              <span key={tag} className="tr-chip" style={{ fontSize: 12, padding: '3px 9px' }}>
                {tag}
              </span>
            ))}
          </div>
        )}

        {isMe && settings.featuredLinkLabel && (
          <a
            href={
              settings.featuredLinkUrl
                ? settings.featuredLinkUrl.startsWith('http')
                  ? settings.featuredLinkUrl
                  : `https://${settings.featuredLinkUrl}`
                : undefined
            }
            target="_blank"
            rel="noopener noreferrer"
            className="hy-prof-link"
            style={{ marginTop: 6 }}
          >
            <LinkChainIcon size={13} />
            <span>{settings.featuredLinkLabel}</span>
          </a>
        )}

        {user.website && (
          <a
            href={user.website.startsWith('http') ? user.website : `https://${user.website}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hy-prof-link"
          >
            <LinkChainIcon size={14} />
            <span>{user.website.replace(/^https?:\/\//i, '')}</span>
          </a>
        )}

        {isMe && settings.profileLinks.length > 0 && (
          <div className="tr-bio-links">
            {settings.profileLinks.map((lnk) => (
              <a
                key={lnk.id}
                href={lnk.url}
                target="_blank"
                rel="noopener noreferrer"
                className="tr-bio-link-pill"
              >
                <LinkChainIcon size={12} />
                <span>{lnk.title}</span>
              </a>
            ))}
          </div>
        )}

        {/* Stacked follower preview + X clickable counts */}
        <div className="hy-prof-stats">
          {followerAvatars.length > 0 && (
            <span className="hy-avatar-stack">
              {followerAvatars.map((u) => (
                <img key={u.id} src={u.avatar} alt="" />
              ))}
            </span>
          )}
          <button
            type="button"
            onClick={() => setModal({ type: 'followers', userId: user.id, tab: 'following' })}
          >
            <strong>{formatCompactNumber(user.followingIds.length)}</strong> Following
          </button>
          <button
            type="button"
            onClick={() => setModal({ type: 'followers', userId: user.id, tab: 'followers' })}
          >
            <strong>{formatCompactNumber(user.followersCount)}</strong>{' '}
            {user.followersCount === 1 ? 'Follower' : 'Followers'}
          </button>
          <span>
            <strong>{userPosts.length}</strong> {userPosts.length === 1 ? 'Post' : 'Posts'}
          </span>
        </div>

        {/* Equal-width Threads rounded-10px action row */}
        <div className="hy-prof-actions">
          {isMe ? (
            <>
              <button
                type="button"
                className="hy-prof-btn"
                onClick={() => navigate(`/@${currentUser.username}/edit`)}
              >
                Edit profile
              </button>
              <button
                id="profile-share-qr-btn"
                type="button"
                className="hy-prof-btn"
                onClick={handleShareProfile}
              >
                <span>Share profile</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`hy-prof-btn is-primary ${following ? 'is-following' : ''}`}
                onClick={() => toggleFollow(user.id)}
              >
                {following ? 'Following' : 'Follow'}
              </button>
              <button
                type="button"
                className="hy-prof-btn"
                onClick={() => {
                  const tid = startOrOpenThread(user.id);
                  navigate(`/chat/${tid}`);
                }}
              >
                Message
              </button>
              <button
                id="profile-share-qr-btn"
                type="button"
                className="hy-prof-icon-btn"
                aria-label={`Share @${user.username} QR code`}
                title="Share profile QR"
                onClick={handleShareProfile}
              >
                <ShareArrowIcon size={16} />
              </button>
            </>
          )}
        </div>

        {/* Close Friends, Drafts & Story Highlights (Own Profile) */}
        {isMe && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="up-cf-pill"
              onClick={() => navigate('/close-friends')}
            >
              <StarIcon size={12} filled />
              <span>Close Friends{closeFriendIds.length > 0 ? ` (${closeFriendIds.length})` : ''}</span>
            </button>
            <button
              type="button"
              className="tr-rail-pill-btn"
              onClick={() => navigate('/drafts')}
            >
              <DraftsIcon size={13} />
              <span>Drafts{settings.drafts.length > 0 ? ` (${settings.drafts.length})` : ''}</span>
            </button>
          </div>
        )}

        {(db.highlights.filter((h) => h.userId === user.id).length > 0 || isMe) && (
          <div className="up-highlights-row" aria-label="Story highlights">
            {isMe && (
              <button
                type="button"
                className="up-hl-item"
                onClick={() => setModal({ type: 'createHighlight' })}
              >
                <span className="up-hl-ring">
                  <PlusIcon size={22} />
                </span>
                <span className="up-hl-label">New</span>
              </button>
            )}
            {db.highlights
              .filter((h) => h.userId === user.id)
              .map((hl) => (
                <button
                  key={hl.id}
                  type="button"
                  className="up-hl-item"
                  onClick={() => setModal({ type: 'story', userId: hl.userId, highlight: hl })}
                  onContextMenu={(e) => {
                    if (!isMe) return;
                    e.preventDefault();
                    deleteHighlight(hl.id);
                  }}
                  title={isMe ? `${hl.title} (Right-click to remove)` : hl.title}
                >
                  <span className="up-hl-ring">
                    <img src={hl.coverSrc} alt={hl.title} />
                  </span>
                  <span className="up-hl-label">{hl.title}</span>
                </button>
              ))}
          </div>
        )}
      </header>

      {/* Hybrid Profile Tabs with sliding underline */}
      <div
        className="hy-tabs hy-tabs--profile"
        role="tablist"
        aria-label="Profile sections"
        style={{ '--tab-count': tabs.length, '--tab-index': activeTabIdx } as React.CSSProperties}
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`hy-tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span>{t.label}</span>
          </button>
        ))}
        <span className="hy-tab-indicator" aria-hidden="true" />
      </div>

      {/* Threads inline quick-prompt on own Posts tab */}
      {isMe && tab === 'posts' && (
        <button
          type="button"
          className="hy-prof-prompt"
          onClick={() => setModal({ type: 'create', initialMode: 'post' })}
        >
          <img src={currentUser.avatar} alt={currentUser.username} />
          <span>
            <strong>{currentUser.username}</strong>
            <small>What’s new?</small>
          </span>
          <span className="hy-post-pill is-ghost">Post</span>
        </button>
      )}

      {/* User Reels 3-Column Grid */}
      {tab === 'reels' && (
        userReels.length === 0 ? (
          <div className="hy-empty">
            <p className="hy-empty-title">No Reels yet</p>
            <p className="hy-empty-sub">
              {isMe ? 'Upload a public Reel backed by IPFS.' : `@${user.username} hasn’t shared any Reels yet.`}
            </p>
            {isMe && (
              <button
                type="button"
                className="rb-primary-btn"
                style={{ marginTop: 10 }}
                onClick={() => navigate('/reels/upload')}
              >
                Upload Reel
              </button>
            )}
          </div>
        ) : (
          <div className="tr-media-grid3">
            {userReels.map((r) => (
              <button
                key={r.reelId}
                type="button"
                className="tr-media-tile"
                onClick={() => navigate(`/reels/${encodeURIComponent(r.reelId)}`)}
              >
                {r.thumbnailUrl ? (
                  <img src={r.thumbnailUrl} alt={r.caption.slice(0, 40)} loading="lazy" />
                ) : (
                  <div className="tr-media-tile-text"><span>▶ Reel</span></div>
                )}
                <span className="tr-media-tile-user">▶ {formatCompactNumber(r.viewsCount)}</span>
              </button>
            ))}
          </div>
        )
      )}

      {/* Saved Collections Bar */}
      {tab === 'saved' && isMe && (
        <div className="hy-pill-strip no-scrollbar hy-collections-strip">
          <button
            type="button"
            className={`hy-filter-pill ${selectedCollectionId === 'all' ? 'is-active' : ''}`}
            onClick={() => setSelectedCollectionId('all')}
          >
            All saved
          </button>
          {db.collections.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`hy-filter-pill ${selectedCollectionId === c.id ? 'is-active' : ''}`}
              onClick={() => setSelectedCollectionId(c.id)}
            >
              {c.name} ({c.postIds.length})
            </button>
          ))}
          <form
            className="hy-new-collection"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCollectionName.trim()) return;
              createCollection(newCollectionName.trim());
              setNewCollectionName('');
            }}
          >
            <input
              type="text"
              placeholder="+ New collection"
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
            />
          </form>
        </div>
      )}

      {/* Posts Tab */}
      {tab === 'posts' && (
        userPosts.length === 0 ? (
          <div className="hy-empty">
            <p className="hy-empty-title">{isMe ? 'Share your first post' : 'No posts yet'}</p>
            <p className="hy-empty-sub">
              {isMe ? 'Text threads, polls, quotes, or photos you share appear right here.' : ''}
            </p>
            {isMe && (
              <button
                type="button"
                className="hy-pill-solid"
                onClick={() => setModal({ type: 'create', initialMode: 'post' })}
              >
                Create post
              </button>
            )}
          </div>
        ) : (
          <div className="hy-stream">
            {userPosts.map((p, i) => (
              <PostCard key={p.id} post={p} index={i} />
            ))}
          </div>
        )
      )}

      {/* Replies Tab */}
      {tab === 'replies' && (
        userReplies.length === 0 ? (
          <div className="hy-empty">
            <p className="hy-empty-title">No replies yet</p>
            <p className="hy-empty-sub">Conversations you join appear here.</p>
          </div>
        ) : (
          <div className="hy-stream">
            {userReplies.map(({ post, reply }) => {
              const parentAuthor = getUser(post.userId);
              return (
                <button
                  key={reply.id}
                  type="button"
                  className="hy-reply-card"
                  onClick={() => setModal({ type: 'post', postId: post.id })}
                >
                  <div className="hy-reply-gutter">
                    <img src={parentAuthor?.avatar ?? user.avatar} alt="" />
                    <span className="hy-threadline" />
                    <img src={user.avatar} alt="" />
                  </div>
                  <div className="hy-reply-content">
                    <span className="hy-reply-parent">
                      Replying to <strong>@{parentAuthor?.username ?? 'member'}</strong>
                      {post.caption ? ` · ${post.caption.slice(0, 72)}` : ''}
                    </span>
                    <span className="hy-reply-text">{reply.text}</span>
                    <span className="hy-muted">{reply.createdAt}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      )}

      {/* Media Tab (Instagram 3-col photo grid) */}
      {tab === 'media' && (
        mediaPosts.length === 0 ? (
          <div className="hy-empty">
            <p className="hy-empty-title">No photos yet</p>
            <p className="hy-empty-sub">Posts containing photos or videos appear in this grid.</p>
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
                  aria-label={`View post ${p.caption}`}
                  onClick={() => setModal({ type: 'post', postId: p.id })}
                >
                  {m.type === 'video' ? (
                    <video src={m.src} muted playsInline preload="metadata" />
                  ) : (
                    <img src={m.src} alt={m.alt} loading="lazy" />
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

      {/* Reposts Tab */}
      {tab === 'reposts' && (
        repostedPosts.length === 0 ? (
          <div className="hy-empty">
            <p className="hy-empty-title">No reposts yet</p>
            <p className="hy-empty-sub">Posts reposted by @{user.username} appear here.</p>
          </div>
        ) : (
          <div className="hy-stream">
            {repostedPosts.map((p, i) => (
              <PostCard key={p.id} post={p} repostedByName={isMe ? 'You' : user.fullName} index={i} />
            ))}
          </div>
        )
      )}

      {/* Likes Tab (Own profile) */}
      {tab === 'likes' && isMe && (
        <>
          {settings.privateLikes && (
            <div className="tr-feed-subbar">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <LockShieldIcon size={13} /> Private likes enabled — only you see this tab
              </span>
            </div>
          )}
          {likedPosts.length === 0 ? (
            <div className="hy-empty">
              <p className="hy-empty-title">No liked posts yet</p>
              <p className="hy-empty-sub">Posts you like appear here for quick access.</p>
            </div>
          ) : (
            <div className="hy-stream">
              {likedPosts.map((p, i) => (
                <PostCard key={p.id} post={p} index={i} />
              ))}
            </div>
          )}
        </>
      )}

      {/* Saved Tab */}
      {tab === 'saved' && isMe && (
        savedPosts.length === 0 ? (
          <div className="hy-empty">
            <p className="hy-empty-title">No saved posts</p>
            <p className="hy-empty-sub">Bookmark posts to revisit them anytime.</p>
          </div>
        ) : (
          <div className="hy-stream">
            {savedPosts.map((p, i) => (
              <PostCard key={p.id} post={p} index={i} />
            ))}
          </div>
        )
      )}

      {avatarSheetOpen && createPortal(
        <div
          className="rb-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Profile photo options"
          onClick={() => setAvatarSheetOpen(false)}
        >
          <div className="rb-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="rb-sheet-handle" />
            <h3 className="tr-sheet-title">Profile photo</h3>
            <div className="tr-action-sheet">
              <div className="tr-action-group">
                <button
                  type="button"
                  className="tr-action-row"
                  onClick={() => {
                    setAvatarSheetOpen(false);
                    setAvatarViewOpen(true);
                  }}
                >
                  <span>View profile photo</span>
                  <SearchSvgMini />
                </button>
                {isMe && (
                  <button
                    type="button"
                    className="tr-action-row"
                    onClick={() => {
                      setAvatarSheetOpen(false);
                      avatarFileRef.current?.click();
                    }}
                  >
                    <span>Update profile photo</span>
                    <PlusIcon size={17} />
                  </button>
                )}
              </div>
              {isMe && (
                <div className="tr-action-group">
                  <button
                    type="button"
                    className="tr-action-row is-danger"
                    onClick={() => void handleAvatarRemove()}
                  >
                    <span>Remove profile photo</span>
                    <TrashIcon size={17} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {avatarViewOpen && createPortal(
        <div
          className="tr-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${user.username}'s profile photo`}
          onClick={() => setAvatarViewOpen(false)}
        >
          <div className="tr-lightbox-top" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="tr-lightbox-circle"
              aria-label="Close photo"
              onClick={() => setAvatarViewOpen(false)}
            >
              <CloseIcon size={18} />
            </button>
            <span />
          </div>
          <div className="tr-lightbox-stage" onClick={(e) => e.stopPropagation()}>
            <img
              src={user.avatar}
              alt={user.username}
              style={{ width: 'min(84vw, 340px)', height: 'min(84vw, 340px)', borderRadius: '50%', objectFit: 'cover' }}
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

const SearchSvgMini: React.FC = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

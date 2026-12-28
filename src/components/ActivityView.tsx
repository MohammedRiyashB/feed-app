import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { extractSongFromCaption } from '../services/musicService';
import { useSettings } from '../context/SettingsContext';
import type { NotificationItem } from '../types/instagram';
import { getInitialsAvatarDataUrl } from '../services/mediaStorage';
import {
  AtMentionIcon,
  CommentIcon,
  HeartIcon,
  RepostIcon,
  TagPersonIcon,
  VerifiedBadge,
} from './Icons';

type ActivityFilter = 'all' | 'follows' | 'replies' | 'reposts' | 'mentions' | 'likes';

const FILTER_PILLS: { id: ActivityFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'follows', label: 'Follows' },
  { id: 'replies', label: 'Replies' },
  { id: 'reposts', label: 'Reposts' },
  { id: 'mentions', label: 'Mentions' },
  { id: 'likes', label: 'Likes' },
];

function badgeForType(type: NotificationItem['type']): { cls: string; node: React.ReactNode } {
  switch (type) {
    case 'follow':
      return { cls: 'is-follow', node: <TagPersonIcon size={11} /> };
    case 'reply':
    case 'comment':
      return { cls: 'is-reply', node: <CommentIcon size={11} /> };
    case 'repost':
      return { cls: 'is-repost', node: <RepostIcon size={11} /> };
    case 'mention':
      return { cls: 'is-mention', node: <AtMentionIcon size={11} /> };
    default:
      return { cls: 'is-like', node: <HeartIcon active size={11} color="#ffffff" /> };
  }
}

export const ActivityView: React.FC = () => {
  const {
    db,
    currentUser,
    getUser,
    isFollowing,
    toggleFollow,
    openProfile,
    setModal,
    markNotificationsRead,
  } = useInstagram();
  const { settings } = useSettings();

  const [filter, setFilter] = useState<ActivityFilter>('all');

  const unreadCount = db.notifications.filter((n) => !n.read).length;

  const filtered = useMemo(() => {
    const prefs = settings.notificationPrefs;
    if (prefs.pauseAll) return [];
    return db.notifications.filter((n) => {
      if (settings.mutedUserIds.includes(n.actorId) || settings.blockedUserIds.includes(n.actorId)) {
        return false;
      }
      if (n.type === 'like' && !prefs.likes) return false;
      if ((n.type === 'reply' || n.type === 'comment') && !prefs.replies) return false;
      if (n.type === 'repost' && !prefs.reposts) return false;
      if (n.type === 'follow' && !prefs.follows) return false;
      if (n.type === 'mention' && !prefs.mentions) return false;
      if (filter === 'follows') return n.type === 'follow';
      if (filter === 'replies') return n.type === 'reply' || n.type === 'comment';
      if (filter === 'reposts') return n.type === 'repost';
      if (filter === 'mentions') return n.type === 'mention';
      if (filter === 'likes') return n.type === 'like';
      return true;
    });
  }, [db.notifications, filter, settings.notificationPrefs, settings.mutedUserIds, settings.blockedUserIds]);

  const suggestedUsers = useMemo(
    () =>
      db.users
        .filter(
          (u) =>
            u.id !== currentUser.id &&
            !isFollowing(u.id) &&
            !settings.blockedUserIds.includes(u.id)
        )
        .slice(0, 5),
    [db.users, currentUser.id, isFollowing, settings.blockedUserIds]
  );

  const grouped = useMemo(() => {
    const order: NotificationItem['bucket'][] = ['Today', 'This Week', 'Earlier'];
    return order
      .map((bucket) => ({
        bucket,
        items: filtered.filter((n) => n.bucket === bucket),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  return (
    <div className="hy-column-page hy-view-enter">
      <div className="hy-sticky-top">
        <header className="hy-page-head">
          <h1 className="hy-page-title">Activity</h1>
          {unreadCount > 0 && (
            <button type="button" className="hy-link-btn" onClick={markNotificationsRead}>
              Mark all read
            </button>
          )}
        </header>

        {/* Threads-style horizontal outlined capsule filter pills */}
        <div className="hy-pill-strip no-scrollbar" role="tablist" aria-label="Activity filter">
          {FILTER_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={filter === pill.id}
              className={`hy-filter-pill ${filter === pill.id ? 'is-active' : ''}`}
              onClick={() => setFilter(pill.id)}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {grouped.length === 0 ? (
        <div className="hy-empty">
          <p className="hy-empty-title">
            {filter === 'all' ? 'Nothing here yet' : `No ${filter} yet`}
          </p>
          <p className="hy-empty-sub">
            When people follow you, reply, repost, mention, or like your posts, it shows up right here.
          </p>
        </div>
      ) : (
        grouped.map((group) => (
          <section key={group.bucket} className="hy-section">
            <h2 className="hy-bucket-label">{group.bucket === 'Today' ? 'New' : group.bucket}</h2>
            {group.items.map((n, idx) => {
              const actor = getUser(n.actorId);
              const actorName = actor?.fullName || 'Feed member';
              const actorUsername = actor?.username || 'member';
              const actorAvatar = actor?.avatar || getInitialsAvatarDataUrl(actorName);
              const post = n.postId ? db.posts.find((p) => p.id === n.postId) : undefined;
              const badge = badgeForType(n.type);
              const following = actor ? isFollowing(actor.id) : false;

              return (
                <div
                  key={n.id}
                  style={{ '--stagger': Math.min(idx, 6) } as React.CSSProperties}
                  className={`hy-act-row ${!n.read ? 'is-unread' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (post) setModal({ type: 'post', postId: post.id });
                    else if (actor) openProfile(actor.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (post) setModal({ type: 'post', postId: post.id });
                      else if (actor) openProfile(actor.id);
                    }
                  }}
                >
                  <div className="hy-act-avatar-wrap">
                    <img src={actorAvatar} alt={actorUsername} className="hy-act-avatar" />
                    <span className={`hy-act-badge ${badge.cls}`}>{badge.node}</span>
                  </div>

                  <div className="hy-act-content">
                    <div className="hy-act-top">
                      <strong>{actorName}</strong>
                      {actor?.verified && <VerifiedBadge size={12} />}
                      <span className="hy-muted">{n.createdAt}</span>
                    </div>
                    <p className="hy-act-text">{n.text}</p>
                    {post?.caption && extractSongFromCaption(post.caption).text && (
                      <p className="hy-act-snippet">{extractSongFromCaption(post.caption).text}</p>
                    )}
                  </div>

                  {n.type === 'follow' && actor ? (
                    <button
                      type="button"
                      className={`hy-pill-solid ${following ? 'is-following' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFollow(actor.id);
                      }}
                    >
                      {following ? 'Following' : 'Follow'}
                    </button>
                  ) : post && post.media[0] ? (
                    <img src={post.media[0].src} alt="" className="hy-act-thumb" />
                  ) : null}
                </div>
              );
            })}
          </section>
        ))
      )}

      {(filter === 'all' || filter === 'follows') && suggestedUsers.length > 0 && (
        <section className="hy-section">
          <h2 className="hy-bucket-label">Follow suggestions</h2>
          {suggestedUsers.map((u) => {
            const following = isFollowing(u.id);
            return (
              <div key={u.id} className="hy-act-row">
                <button
                  type="button"
                  className="hy-act-avatar-wrap"
                  onClick={() => openProfile(u.id)}
                >
                  <img src={u.avatar} alt={u.username} className="hy-act-avatar" />
                  <span className="hy-act-badge is-follow">
                    <TagPersonIcon size={11} />
                  </span>
                </button>
                <button
                  type="button"
                  className="hy-act-content is-btn"
                  onClick={() => openProfile(u.id)}
                >
                  <div className="hy-act-top">
                    <strong>{u.fullName}</strong>
                    {u.verified && <VerifiedBadge size={12} />}
                  </div>
                  <p className="hy-act-text">@{u.username}</p>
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
          })}
        </section>
      )}
    </div>
  );
};

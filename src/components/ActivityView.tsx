import React, { useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import type { NotificationItem } from '../types/instagram';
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

  const [filter, setFilter] = useState<ActivityFilter>('all');

  const unreadCount = db.notifications.filter((n) => !n.read).length;

  const filtered = useMemo(() => {
    return db.notifications.filter((n) => {
      if (filter === 'follows') return n.type === 'follow';
      if (filter === 'replies') return n.type === 'reply' || n.type === 'comment';
      if (filter === 'reposts') return n.type === 'repost';
      if (filter === 'mentions') return n.type === 'mention';
      if (filter === 'likes') return n.type === 'like';
      return true;
    });
  }, [db.notifications, filter]);

  const suggestedUsers = useMemo(
    () => db.users.filter((u) => u.id !== currentUser.id && !isFollowing(u.id)).slice(0, 4),
    [db.users, currentUser.id, isFollowing]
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
    <div className="hy-activity-page">
      <header className="hy-page-header">
        <h1 className="hy-page-title">Activity</h1>
        {unreadCount > 0 && (
          <button type="button" className="ig-link-blue" onClick={markNotificationsRead}>
            Mark all read
          </button>
        )}
      </header>

      {/* Threads-style horizontal filter pills */}
      <div className="hy-activity-pills no-scrollbar" role="tablist" aria-label="Activity filter">
        {FILTER_PILLS.map((pill) => (
          <button
            key={pill.id}
            type="button"
            role="tab"
            aria-selected={filter === pill.id}
            className={`hy-pill ${filter === pill.id ? 'is-active' : ''}`}
            onClick={() => setFilter(pill.id)}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {grouped.length === 0 ? (
        <div className="hy-empty-inline">
          <p className="hy-empty-title">
            {filter === 'all' ? 'Nothing here yet' : `No ${filter} yet`}
          </p>
          <p className="hy-empty-sub">
            When people follow you, reply, repost, mention, or like your posts, you’ll see it here.
          </p>
        </div>
      ) : (
        grouped.map((group) => (
          <section key={group.bucket} className="hy-activity-group">
            <h2 className="hy-activity-bucket">{group.bucket}</h2>
            {group.items.map((n) => {
              const actor = getUser(n.actorId);
              if (!actor) return null;
              const post = n.postId ? db.posts.find((p) => p.id === n.postId) : undefined;
              const badge = badgeForType(n.type);
              const following = isFollowing(actor.id);

              return (
                <div
                  key={n.id}
                  className={`hy-activity-row ${!n.read ? 'is-unread' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (post) setModal({ type: 'post', postId: post.id });
                    else openProfile(actor.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (post) setModal({ type: 'post', postId: post.id });
                      else openProfile(actor.id);
                    }
                  }}
                >
                  <div className="hy-activity-avatar-wrap">
                    <img src={actor.avatar} alt={actor.username} className="hy-activity-avatar" />
                    <span className={`hy-activity-badge ${badge.cls}`}>{badge.node}</span>
                  </div>

                  <div className="hy-activity-content">
                    <div className="hy-activity-top">
                      <strong>{actor.username}</strong>
                      {actor.verified && <VerifiedBadge size={12} />}
                      <span className="hy-muted">· {n.createdAt}</span>
                    </div>
                    <p className="hy-activity-text">{n.text}</p>
                    {post && post.caption && (
                      <p className="hy-activity-snippet">{post.caption.slice(0, 110)}</p>
                    )}
                  </div>

                  {n.type === 'follow' ? (
                    <button
                      type="button"
                      className={`hy-follow-pill ${following ? 'is-following' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFollow(actor.id);
                      }}
                    >
                      {following ? 'Following' : 'Follow'}
                    </button>
                  ) : post && post.media[0] ? (
                    <img src={post.media[0].src} alt="" className="hy-activity-thumb" />
                  ) : null}
                </div>
              );
            })}
          </section>
        ))
      )}

      {/* Real Suggested Follows Section (Threads-style inline card) */}
      {(filter === 'all' || filter === 'follows') && suggestedUsers.length > 0 && (
        <section className="hy-activity-group">
          <h2 className="hy-activity-bucket">Follow suggestions</h2>
          {suggestedUsers.map((u) => {
            const following = isFollowing(u.id);
            return (
              <div key={u.id} className="hy-activity-row">
                <button
                  type="button"
                  className="hy-activity-avatar-wrap"
                  onClick={() => openProfile(u.id)}
                >
                  <img src={u.avatar} alt={u.username} className="hy-activity-avatar" />
                  <span className="hy-activity-badge is-follow">
                    <TagPersonIcon size={11} />
                  </span>
                </button>
                <button
                  type="button"
                  className="hy-activity-content"
                  style={{ textAlign: 'left' }}
                  onClick={() => openProfile(u.id)}
                >
                  <div className="hy-activity-top">
                    <strong>{u.username}</strong>
                    {u.verified && <VerifiedBadge size={12} />}
                  </div>
                  <p className="hy-activity-text">{u.fullName}</p>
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
          })}
        </section>
      )}
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import type { Post } from '../types/instagram';
import {
  BookmarkIcon,
  ChevronIcon,
  CommentIcon,
  GhostIcon,
  HeartIcon,
  MoreDotsIcon,
  PinIcon,
  PlusIcon,
  QuoteIcon,
  RepostIcon,
  ShareArrowIcon,
  VerifiedBadge,
} from './Icons';
import { RichText } from './RichText';
import {
  formatGhostRemaining,
  isGhostPost,
  useSettings,
} from '../context/SettingsContext';

export const PostCard: React.FC<{
  post: Post;
  repostedByName?: string;
  showThreadLine?: boolean;
  index?: number;
}> = ({ post, repostedByName, showThreadLine = false, index = 0 }) => {
  const {
    db,
    currentUser,
    getUser,
    isFollowing,
    toggleFollow,
    toggleLikePost,
    toggleRepost,
    votePoll,
    toggleSavePost,
    deletePost,
    updatePostCaption,
    pinnedPostId,
    togglePinPost,
    openProfile,
    openExploreTag,
    setModal,
    showToast,
    setRoute,
  } = useInstagram();
  const {
    settings,
    setThreadsModal,
    setSettingsSection,
    hidePost,
    toggleMuteUser,
    toggleBlockUser,
    isReplyPendingApproval,
  } = useSettings();

  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState(post.caption);
  const [savingCaption, setSavingCaption] = useState(false);
  const isPinned = pinnedPostId === post.id;
  const ghost = isGhostPost(post);
  const pendingRepliesCount = post.comments.filter((c) =>
    isReplyPendingApproval(c.id, c.userId, post.userId)
  ).length;

  const [slideIdx, setSlideIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [repostMenuOpen, setRepostMenuOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [likeAnim, setLikeAnim] = useState(false);
  const [repostAnim, setRepostAnim] = useState(false);
  const [showBigHeart, setShowBigHeart] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const repostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen && !repostMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (repostMenuOpen && repostRef.current && !repostRef.current.contains(e.target as Node)) {
        setRepostMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setRepostMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [menuOpen, repostMenuOpen]);

  const author = getUser(post.userId);
  if (!author) return null;

  const isMe = author.id === currentUser.id;
  const following = isFollowing(author.id);
  const hasStory = db.stories.some((s) => s.userId === author.id);
  const isLiked = post.likedByIds.includes(currentUser.id);
  const isReposted = post.repostedByIds.includes(currentUser.id);
  const isSaved = post.savedByUserIds.includes(currentUser.id);

  const quotedPost = post.quotedPostId
    ? db.posts.find((p) => p.id === post.quotedPostId)
    : undefined;
  const quotedAuthor = quotedPost ? getUser(quotedPost.userId) : undefined;

  const activeMedia = post.media[slideIdx] ?? post.media[0];
  const filterClass =
    activeMedia?.filter && activeMedia.filter !== 'normal' ? `ig-filter-${activeMedia.filter}` : '';
  const customFilterStyle =
    activeMedia &&
    ((activeMedia.brightness ?? 1) !== 1 ||
      (activeMedia.contrast ?? 1) !== 1 ||
      (activeMedia.saturate ?? 1) !== 1)
      ? `brightness(${activeMedia.brightness ?? 1}) contrast(${activeMedia.contrast ?? 1}) saturate(${
          activeMedia.saturate ?? 1
        })`
      : undefined;

  const isLongText = post.caption.length > 260;
  const displayedCaption =
    isLongText && !expanded ? `${post.caption.slice(0, 260).replace(/\s+\S*$/, '')}…` : post.caption;

  const pollTotal = post.poll ? Object.keys(post.poll.votes).length : 0;
  const myVote = post.poll ? post.poll.votes[currentUser.id] : undefined;

  const triggerLike = (forceLike = false) => {
    if (!isLiked || !forceLike) {
      setLikeAnim(false);
      requestAnimationFrame(() => {
        setLikeAnim(true);
        setTimeout(() => setLikeAnim(false), 480);
      });
    }
    if (forceLike) {
      setShowBigHeart(true);
      setTimeout(() => setShowBigHeart(false), 700);
    }
    toggleLikePost(post.id, forceLike);
  };

  const triggerRepost = () => {
    setRepostAnim(false);
    requestAnimationFrame(() => {
      setRepostAnim(true);
      setTimeout(() => setRepostAnim(false), 420);
    });
    void toggleRepost(post.id);
  };

  const replyAuthors = Array.from(new Set(post.comments.map((c) => c.userId)))
    .map((uid) => getUser(uid))
    .filter(Boolean)
    .slice(0, 3);

  return (
    <article
      className={`hy-post ${ghost ? 'tr-ghost-post' : ''}`}
      style={{ '--stagger': Math.min(index, 8) } as React.CSSProperties}
      aria-label={`Post by ${author.username}`}
      onClick={() => setModal({ type: 'post', postId: post.id })}
    >
      {ghost && settings.showGhostCountdown && (
        <div className="tr-ghost-badge">
          <GhostIcon size={12} />
          <span>Ghost · {formatGhostRemaining(post.timestampMs)}</span>
        </div>
      )}
      {isPinned && (
        <div className="up-pinned-banner">
          <PinIcon size={12} />
          <span>Pinned post</span>
        </div>
      )}
      {repostedByName && (
        <div className="hy-post-repost-banner">
          <RepostIcon size={13} />
          <span>{repostedByName} reposted</span>
        </div>
      )}

      <div className="hy-post-grid">
        {/* Left Gutter: Avatar + Story ring + Quick '+' Follow + Thread Connector */}
        <div className="hy-post-gutter">
          <div className="hy-avatar-wrap">
            <button
              type="button"
              className={`hy-avatar-ring ${hasStory ? 'has-story' : ''}`}
              aria-label={hasStory ? `View ${author.username}'s story` : `View ${author.username}'s profile`}
              onClick={(e) => {
                e.stopPropagation();
                if (hasStory) setModal({ type: 'story', userId: author.id });
                else openProfile(author.id);
              }}
            >
              <img src={author.avatar} alt={author.username} />
            </button>

            {!isMe && !following && (
              <button
                type="button"
                className="hy-avatar-plus"
                aria-label={`Follow ${author.username}`}
                title={`Follow @${author.username}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFollow(author.id);
                }}
              >
                <PlusIcon size={10} />
              </button>
            )}
          </div>

          {(showThreadLine || post.comments.length > 0) && (
            <span className="hy-threadline" aria-hidden="true" />
          )}
        </div>

        {/* Right Body */}
        <div className="hy-post-body">
          <div className="hy-post-head">
            <div className="hy-post-meta">
              <button
                type="button"
                className="hy-post-name"
                onClick={(e) => {
                  e.stopPropagation();
                  openProfile(author.id);
                }}
              >
                {author.fullName}
              </button>
              {author.verified && <VerifiedBadge size={14} />}
              <button
                type="button"
                className="hy-post-handle"
                onClick={(e) => {
                  e.stopPropagation();
                  openProfile(author.id);
                }}
              >
                @{author.username}
              </button>
              {post.topic && (
                <button
                  type="button"
                  className="hy-post-topic"
                  onClick={(e) => {
                    e.stopPropagation();
                    openExploreTag(post.topic!);
                  }}
                >
                  <span>›</span> {post.topic}
                </button>
              )}
              <span className="hy-post-time">· {post.createdAt}</span>
            </div>

            <div className="hy-popover-anchor" ref={menuRef} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="hy-icon-halo hy-halo-muted"
                aria-label="Post options"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                <MoreDotsIcon size={17} />
              </button>

              {menuOpen && (
                <div className="hy-popover" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${window.location.origin}/?post=${post.id}`).catch(() => {});
                      showToast('Link copied');
                      setMenuOpen(false);
                    }}
                  >
                    Copy link
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      toggleSavePost(post.id);
                      setMenuOpen(false);
                    }}
                  >
                    {isSaved ? 'Remove bookmark' : 'Bookmark'}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setModal({ type: 'share', postId: post.id });
                    }}
                  >
                    Send in Messages
                  </button>
                  {isMe ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          setThreadsModal({ type: 'insights', postId: post.id });
                        }}
                      >
                        Post insights
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          togglePinPost(post.id);
                        }}
                      >
                        {isPinned ? 'Unpin from profile' : 'Pin to profile'}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          setCaptionDraft(post.caption);
                          setEditingCaption(true);
                        }}
                      >
                        Edit caption
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="is-danger"
                        onClick={() => {
                          setMenuOpen(false);
                          deletePost(post.id);
                        }}
                      >
                        Delete post
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="hy-popover-sep" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          hidePost(post.id);
                        }}
                      >
                        Not interested (hide)
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          toggleMuteUser(author.id);
                        }}
                      >
                        {settings.mutedUserIds.includes(author.id)
                          ? `Unmute @${author.username}`
                          : `Mute @${author.username}`}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="is-danger"
                        onClick={() => {
                          setMenuOpen(false);
                          toggleBlockUser(author.id);
                        }}
                      >
                        {settings.blockedUserIds.includes(author.id)
                          ? `Unblock @${author.username}`
                          : `Block @${author.username}`}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {editingCaption ? (
            <form
              style={{ display: 'grid', gap: 8, margin: '4px 0 8px' }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                if (savingCaption) return;
                setSavingCaption(true);
                void updatePostCaption(post.id, captionDraft).then((ok) => {
                  setSavingCaption(false);
                  if (ok) setEditingCaption(false);
                });
              }}
            >
              <textarea
                rows={3}
                maxLength={2200}
                className="ig-input-field"
                value={captionDraft}
                onChange={(e) => setCaptionDraft(e.target.value)}
                autoFocus
              />
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="hy-pill"
                  onClick={() => setEditingCaption(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="hy-pill-solid"
                  disabled={savingCaption}
                >
                  {savingCaption ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          ) : (
            post.caption && (
              <div className="hy-post-text">
                <RichText text={displayedCaption} />
                {isLongText && (
                  <button
                    type="button"
                    className="hy-show-more"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExpanded((v) => !v);
                    }}
                  >
                    {expanded ? 'Show less' : 'Show more'}
                  </button>
                )}
              </div>
            )
          )}

          {activeMedia && (
            <div
              className="hy-media-frame"
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={() => triggerLike(true)}
            >
              {activeMedia.type === 'video' ? (
                <video
                  src={activeMedia.src}
                  controls
                  muted
                  loop
                  playsInline
                  className={filterClass}
                  style={{ filter: customFilterStyle }}
                />
              ) : (
                <img
                  src={activeMedia.src}
                  alt={activeMedia.alt}
                  loading="lazy"
                  className={filterClass}
                  style={{ filter: customFilterStyle }}
                />
              )}

              {showBigHeart && (
                <span className="hy-double-heart" aria-hidden="true">
                  <HeartIcon active size={76} color="#ffffff" />
                </span>
              )}

              {post.media.length > 1 && (
                <>
                  <span className="hy-carousel-pill">
                    {slideIdx + 1} / {post.media.length}
                  </span>
                  {slideIdx > 0 && (
                    <button
                      type="button"
                      className="hy-carousel-arrow is-prev"
                      aria-label="Previous photo"
                      onClick={() => setSlideIdx((i) => i - 1)}
                    >
                      <ChevronIcon dir="left" size={14} />
                    </button>
                  )}
                  {slideIdx < post.media.length - 1 && (
                    <button
                      type="button"
                      className="hy-carousel-arrow is-next"
                      aria-label="Next photo"
                      onClick={() => setSlideIdx((i) => i + 1)}
                    >
                      <ChevronIcon dir="right" size={14} />
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {post.poll && (
            <div className="hy-poll" onClick={(e) => e.stopPropagation()}>
              {post.poll.options.map((opt, idx) => {
                const count = Object.values(post.poll!.votes).filter((v) => v === idx).length;
                const pct = pollTotal > 0 ? Math.round((count / pollTotal) * 100) : 0;
                const picked = myVote === idx;
                return (
                  <button
                    key={`${opt}-${idx}`}
                    type="button"
                    className={`hy-poll-opt ${picked ? 'is-picked' : ''} ${myVote !== undefined ? 'has-voted' : ''}`}
                    onClick={() => void votePoll(post.id, idx)}
                  >
                    <span
                      className="hy-poll-fill"
                      style={{ width: myVote !== undefined ? `${pct}%` : '0%' }}
                      aria-hidden="true"
                    />
                    <span className="hy-poll-label">{opt}</span>
                    {myVote !== undefined && <span className="hy-poll-pct">{pct}%</span>}
                  </button>
                );
              })}
              <span className="hy-poll-meta">
                {pollTotal} {pollTotal === 1 ? 'vote' : 'votes'}
                {myVote !== undefined ? ' · Tap another option to change' : ''}
              </span>
            </div>
          )}

          {quotedPost && quotedAuthor && (
            <div
              className="hy-quote-card"
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                setModal({ type: 'post', postId: quotedPost.id });
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  e.preventDefault();
                  setModal({ type: 'post', postId: quotedPost.id });
                }
              }}
            >
              <div className="hy-quote-head">
                <img src={quotedAuthor.avatar} alt={quotedAuthor.username} />
                <strong>{quotedAuthor.fullName}</strong>
                {quotedAuthor.verified && <VerifiedBadge size={12} />}
                <span>@{quotedAuthor.username} · {quotedPost.createdAt}</span>
              </div>
              {quotedPost.caption && <p className="hy-quote-text">{quotedPost.caption.slice(0, 180)}</p>}
              {quotedPost.media[0] && (
                <img src={quotedPost.media[0].src} alt={quotedPost.media[0].alt} className="hy-quote-img" />
              )}
            </div>
          )}

          {post.location && <div className="hy-post-location">{post.location}</div>}

          {/* Threads Exact Action Bar: Like · Reply · Repost · Share · Bookmark */}
          <div className="hy-actions" onClick={(e) => e.stopPropagation()}>
            <button
              id={`like-btn-${post.id}`}
              type="button"
              className={`hy-action hy-action--like ${isLiked ? 'is-active' : ''} ${likeAnim ? 'is-bursting' : ''}`}
              aria-label={isLiked ? 'Unlike' : 'Like'}
              onClick={() => triggerLike(false)}
            >
              <span className="hy-action-halo">
                <HeartIcon active={isLiked} size={20} color={isLiked ? 'var(--hy-rose)' : 'currentColor'} />
                {likeAnim && <span className="hy-like-ring" aria-hidden="true" />}
              </span>
              {!settings.hideLikeCounts && post.likedByIds.length > 0 && (
                <span className="hy-action-count">{formatCompactNumber(post.likedByIds.length)}</span>
              )}
            </button>

            <button
              type="button"
              className="hy-action hy-action--reply"
              aria-label={`Reply (${post.comments.length})`}
              onClick={() => setModal({ type: 'post', postId: post.id })}
            >
              <span className="hy-action-halo">
                <CommentIcon size={20} />
              </span>
              {post.comments.length > 0 && <span className="hy-action-count">{formatCompactNumber(post.comments.length)}</span>}
            </button>

            <div className="hy-popover-anchor" ref={repostRef}>
              <button
                type="button"
                className={`hy-action hy-action--repost ${isReposted ? 'is-active' : ''} ${repostAnim ? 'is-spinning' : ''}`}
                aria-label={isReposted ? 'Repost options (reposted)' : 'Repost or Quote'}
                aria-expanded={repostMenuOpen}
                onClick={() => setRepostMenuOpen((v) => !v)}
              >
                <span className="hy-action-halo">
                  <RepostIcon active={isReposted} size={20} />
                </span>
                {post.repostedByIds.length > 0 && (
                  <span className="hy-action-count">{formatCompactNumber(post.repostedByIds.length)}</span>
                )}
              </button>

              {repostMenuOpen && (
                <div className="hy-popover hy-popover--left" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRepostMenuOpen(false);
                      triggerRepost();
                    }}
                  >
                    <RepostIcon active={isReposted} size={15} />
                    <span>{isReposted ? 'Undo repost' : 'Repost'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setRepostMenuOpen(false);
                      setModal({ type: 'create', initialMode: 'post', quotedPostId: post.id });
                    }}
                  >
                    <QuoteIcon size={15} />
                    <span>Quote</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="hy-action hy-action--share"
              aria-label="Share post"
              onClick={() => setModal({ type: 'share', postId: post.id })}
            >
              <span className="hy-action-halo">
                <ShareArrowIcon size={18} />
              </span>
            </button>

            <button
              type="button"
              className={`hy-action hy-action--save ${isSaved ? 'is-active' : ''}`}
              aria-label={isSaved ? 'Remove bookmark' : 'Bookmark'}
              onClick={() => toggleSavePost(post.id)}
            >
              <span className="hy-action-halo">
                <BookmarkIcon active={isSaved} size={18} />
              </span>
            </button>
          </div>
          {isMe && pendingRepliesCount > 0 && (
            <button
              type="button"
              className="tr-pending-pill"
              onClick={(e) => {
                e.stopPropagation();
                setSettingsSection('privacy');
                setRoute('settings');
              }}
            >
              {pendingRepliesCount} {pendingRepliesCount === 1 ? 'reply' : 'replies'} awaiting approval
            </button>
          )}
        </div>
      </div>

      {/* Threads-style Reply Teaser with mini stacked avatars */}
      {post.comments.length > 0 && (
        <button
          type="button"
          className="hy-replies-teaser"
          onClick={(e) => {
            e.stopPropagation();
            setModal({ type: 'post', postId: post.id });
          }}
        >
          {replyAuthors.length > 0 && (
            <span className="hy-avatar-stack hy-avatar-stack--reply">
              {replyAuthors.map((u) => (
                <img key={u!.id} src={u!.avatar} alt="" />
              ))}
            </span>
          )}
          <span>
            {post.comments.length} {post.comments.length === 1 ? 'reply' : 'replies'} · View thread
          </span>
        </button>
      )}
    </article>
  );
};

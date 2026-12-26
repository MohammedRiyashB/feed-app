import React, { useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import type { Post } from '../types/instagram';
import {
  BookmarkIcon,
  ChevronIcon,
  CommentIcon,
  HeartIcon,
  MoreDotsIcon,
  PlusIcon,
  QuoteIcon,
  RepostIcon,
  ShareArrowIcon,
  VerifiedBadge,
} from './Icons';
import { RichText } from './RichText';

export const PostCard: React.FC<{
  post: Post;
  repostedByName?: string;
  showThreadLine?: boolean;
}> = ({ post, repostedByName, showThreadLine = false }) => {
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
    openProfile,
    openExploreTag,
    setModal,
    showToast,
  } = useInstagram();

  const [slideIdx, setSlideIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [repostMenuOpen, setRepostMenuOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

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

  // Real Poll tally
  const pollTotal = post.poll ? Object.keys(post.poll.votes).length : 0;
  const myVote = post.poll ? post.poll.votes[currentUser.id] : undefined;

  return (
    <article
      className="hy-post"
      aria-label={`Post by ${author.username}`}
      onClick={() => setModal({ type: 'post', postId: post.id })}
    >
      {repostedByName && (
        <div className="hy-post-repost-banner">
          <RepostIcon size={13} />
          <span>{repostedByName} reposted</span>
        </div>
      )}

      <div className="hy-post-layout">
        {/* Left Avatar + Threads quick follow '+' + connector line */}
        <div className="hy-post-gutter">
          <div className="hy-post-avatar-wrap">
            <button
              type="button"
              className={`hy-post-avatar-ring ${hasStory ? 'has-story' : ''}`}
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
                className="hy-avatar-follow-badge"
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

          {(showThreadLine || post.comments.length > 0) && <span className="hy-thread-line" aria-hidden="true" />}
        </div>

        {/* Right Content Column */}
        <div className="hy-post-body">
          {/* Header Row: Full name ✓ @handle > topic · time ... */}
          <div className="hy-post-header">
            <div className="hy-post-author-line">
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
                  › {post.topic}
                </button>
              )}
              <span className="hy-post-time">· {post.createdAt}</span>
            </div>

            <div className="hy-post-menu-wrap" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="hy-post-more-btn"
                aria-label="Post options"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <MoreDotsIcon size={18} />
              </button>

              {menuOpen && (
                <div className="hy-menu-popover">
                  <button
                    type="button"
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
                    onClick={() => {
                      toggleSavePost(post.id);
                      setMenuOpen(false);
                    }}
                  >
                    {isSaved ? 'Remove bookmark' : 'Bookmark'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setModal({ type: 'share', postId: post.id });
                    }}
                  >
                    Send in Messages
                  </button>
                  {isMe && (
                    <button
                      type="button"
                      className="is-danger"
                      onClick={() => {
                        setMenuOpen(false);
                        deletePost(post.id);
                      }}
                    >
                      Delete post
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Caption / Thread Text */}
          {post.caption && (
            <div className="hy-post-text">
              <RichText text={displayedCaption} />
              {isLongText && (
                <button
                  type="button"
                  className="hy-more-toggle"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpanded((v) => !v);
                  }}
                >
                  {expanded ? ' Show less' : ' Show more'}
                </button>
              )}
            </div>
          )}

          {/* Optional Rounded Media Container (Photos / Carousel) */}
          {activeMedia && (
            <div
              className="hy-post-media"
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={() => toggleLikePost(post.id, true)}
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

              {post.media.length > 1 && (
                <>
                  <span className="ig-carousel-count">
                    {slideIdx + 1}/{post.media.length}
                  </span>
                  {slideIdx > 0 && (
                    <button
                      type="button"
                      className="ig-carousel-btn ig-carousel-btn--prev"
                      aria-label="Previous photo"
                      onClick={() => setSlideIdx((i) => i - 1)}
                    >
                      <ChevronIcon dir="left" size={14} />
                    </button>
                  )}
                  {slideIdx < post.media.length - 1 && (
                    <button
                      type="button"
                      className="ig-carousel-btn ig-carousel-btn--next"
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

          {/* Optional Live Firestore Poll */}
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
                    className={`hy-poll-option ${picked ? 'is-picked' : ''} ${myVote !== undefined ? 'has-voted' : ''}`}
                    onClick={() => void votePoll(post.id, idx)}
                  >
                    {myVote !== undefined && (
                      <span className="hy-poll-bar" style={{ width: `${pct}%` }} aria-hidden="true" />
                    )}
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

          {/* Optional Quote Post Card */}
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

          {/* Location subtle tag */}
          {post.location && <div className="hy-post-location">{post.location}</div>}

          {/* X + Threads Action Bar: Reply | Repost/Quote | Like | Bookmark | Share */}
          <div className="hy-post-actions" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="hy-action-btn"
              aria-label={`Reply (${post.comments.length})`}
              onClick={() => setModal({ type: 'post', postId: post.id })}
            >
              <CommentIcon size={18} />
              {post.comments.length > 0 && <span>{formatCompactNumber(post.comments.length)}</span>}
            </button>

            <div className="hy-repost-wrap">
              <button
                type="button"
                className={`hy-action-btn hy-action-repost ${isReposted ? 'is-active' : ''}`}
                aria-label={isReposted ? 'Repost options (reposted)' : 'Repost or Quote'}
                onClick={() => setRepostMenuOpen((v) => !v)}
              >
                <RepostIcon active={isReposted} size={18} />
                {post.repostedByIds.length > 0 && (
                  <span>{formatCompactNumber(post.repostedByIds.length)}</span>
                )}
              </button>

              {repostMenuOpen && (
                <div className="hy-menu-popover hy-menu-popover--left">
                  <button
                    type="button"
                    onClick={() => {
                      setRepostMenuOpen(false);
                      void toggleRepost(post.id);
                    }}
                  >
                    <RepostIcon active={isReposted} size={15} />
                    <span>{isReposted ? 'Undo repost' : 'Repost'}</span>
                  </button>
                  <button
                    type="button"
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
              id={`like-btn-${post.id}`}
              type="button"
              className={`hy-action-btn hy-action-like ${isLiked ? 'is-active' : ''}`}
              aria-label={isLiked ? 'Unlike' : 'Like'}
              onClick={() => toggleLikePost(post.id)}
            >
              <HeartIcon active={isLiked} size={18} color={isLiked ? 'var(--ig-like)' : 'currentColor'} />
              {post.likedByIds.length > 0 && <span>{formatCompactNumber(post.likedByIds.length)}</span>}
            </button>

            <button
              type="button"
              className={`hy-action-btn ${isSaved ? 'is-saved' : ''}`}
              aria-label={isSaved ? 'Remove bookmark' : 'Bookmark'}
              onClick={() => toggleSavePost(post.id)}
            >
              <BookmarkIcon active={isSaved} size={17} />
            </button>

            <button
              type="button"
              className="hy-action-btn"
              aria-label="Share post"
              onClick={() => setModal({ type: 'share', postId: post.id })}
            >
              <ShareArrowIcon size={17} />
            </button>
          </div>

          {/* Replies summary teaser (Threads-style) */}
          {post.comments.length > 0 && (
            <button
              type="button"
              className="hy-replies-teaser"
              onClick={(e) => {
                e.stopPropagation();
                setModal({ type: 'post', postId: post.id });
              }}
            >
              {post.comments.length} {post.comments.length === 1 ? 'reply' : 'replies'} · View thread
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

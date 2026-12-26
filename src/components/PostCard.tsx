import React, { useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import type { Post } from '../types/instagram';
import {
  BookmarkIcon,
  ChevronIcon,
  CommentIcon,
  EmojiSmileIcon,
  HeartIcon,
  MessagesIcon,
  MoreDotsIcon,
  MusicNoteIcon,
  ReelsIcon,
  TagPersonIcon,
  VerifiedBadge,
  VolumeIcon,
} from './Icons';
import { MotionReelCanvas } from './MotionReelCanvas';
import { RichText } from './RichText';

const QUICK_EMOJIS = ['❤️', '🔥', '🙌', '😍', '👏', '✨'];

function truncateAtWordBoundary(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const slice = text.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > maxLen * 0.45 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[.,;:\s]+$/, '')}... `;
}

export const PostCard: React.FC<{ post: Post }> = ({ post }) => {
  const {
    db,
    currentUser,
    getUser,
    isFollowing,
    toggleFollow,
    toggleLikePost,
    toggleSavePost,
    addComment,
    toggleLikeComment,
    deletePost,
    openProfile,
    openExploreTag,
    setModal,
    setRoute,
    showToast,
  } = useInstagram();

  const author = getUser(post.userId);
  const [slideIdx, setSlideIdx] = useState(0);
  const [heartBurstKey, setHeartBurstKey] = useState(0);
  const [showTags, setShowTags] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [showEmojiBar, setShowEmojiBar] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [reelPlaying, setReelPlaying] = useState(true);
  const [reelMuted, setReelMuted] = useState(true);

  const commentInputRef = useRef<HTMLInputElement | null>(null);
  const lastTapRef = useRef(0);

  if (!author) return null;

  const isLiked = post.likedByIds.includes(currentUser.id);
  const isSaved = post.savedByUserIds.includes(currentUser.id);
  const authorStories = db.stories.filter((s) => s.userId === author.id);
  const hasStory = authorStories.length > 0;
  const allStoriesSeen =
    hasStory && authorStories.every((s) => s.viewedByIds.includes(currentUser.id));

  const followingAuthor = isFollowing(author.id);
  const isOwnPost = author.id === currentUser.id;
  const isReel = post.kind === 'reel';
  const totalSlides = post.media.length;

  const firstLiker = post.likedByIds
    .map((id) => getUser(id))
    .find((u) => u && u.id !== currentUser.id);

  const triggerDoubleTapLike = () => {
    setHeartBurstKey((k) => k + 1);
    toggleLikePost(post.id, true);
  };

  const handleMediaClick = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      triggerDoubleTapLike();
    } else if (isReel) {
      setReelPlaying((p) => !p);
    }
    lastTapRef.current = now;
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(post.id, commentText);
    setCommentText('');
    setShowEmojiBar(false);
  };

  const slideAspectClass =
    post.aspect === '1/1'
      ? 'ig-post-media-slide--square'
      : post.aspect === '4/3'
      ? 'ig-post-media-slide--landscape'
      : '';

  const longCaption = post.caption.length > 108;
  const shownCaption =
    !longCaption || captionExpanded ? post.caption : truncateAtWordBoundary(post.caption, 108);

  return (
    <article className="ig-post-card" id={`post-card-${post.id}`}>
      {/* Header */}
      <header className="ig-post-header">
        <div className="ig-post-author">
          <button
            type="button"
            className={`ig-avatar-ring-sm ${
              !hasStory
                ? 'ig-avatar-ring-sm--none'
                : allStoriesSeen
                ? 'ig-avatar-ring-sm--seen'
                : ''
            }`}
            onClick={() =>
              hasStory
                ? setModal({ type: 'story', userId: author.id })
                : openProfile(author.id)
            }
            aria-label={hasStory ? `View ${author.username}'s story` : `Open ${author.username}'s profile`}
          >
            <div className="ig-avatar-ring-sm-inner">
              <img className="ig-avatar-sm" src={author.avatar} alt={author.username} />
            </div>
          </button>

          <div className="ig-post-meta">
            <div className="ig-post-meta-top">
              <button
                type="button"
                className="ig-username"
                onClick={() => openProfile(author.id)}
              >
                {author.username}
              </button>
              {author.verified && <VerifiedBadge size={13} />}
              <span className="ig-dot-sep">•</span>
              <span className="ig-time-ago">{post.createdAt}</span>
              {!isOwnPost && !followingAuthor && (
                <>
                  <span className="ig-dot-sep">•</span>
                  <button
                    type="button"
                    className="ig-follow-inline"
                    onClick={() => toggleFollow(author.id)}
                  >
                    Follow
                  </button>
                </>
              )}
            </div>
            {post.audioTitle ? (
              <button
                type="button"
                className="ig-location-link"
                style={{ display: 'flex', alignItems: 'center', gap: 4, textAlign: 'left' }}
                onClick={() => setRoute('reels')}
              >
                <MusicNoteIcon size={11} />
                <span>{post.audioTitle}</span>
              </button>
            ) : (
              post.location && (
                <button
                  type="button"
                  className="ig-location-link"
                  style={{ textAlign: 'left' }}
                  onClick={() => openExploreTag(post.location!)}
                >
                  {post.location}
                </button>
              )
            )}
          </div>
        </div>

        <button
          type="button"
          className="ig-icon-btn"
          aria-label="Post options"
          onClick={() => setOptionsOpen(true)}
        >
          <MoreDotsIcon />
        </button>
      </header>

      {/* Media Canvas / Carousel */}
      <div
        className="ig-post-media"
        onDoubleClick={triggerDoubleTapLike}
        onClick={handleMediaClick}
      >
        <div
          className="ig-post-media-track"
          style={{ transform: `translateX(-${slideIdx * 100}%)` }}
        >
          {post.media.map((m) => {
            const filterClass = m.filter && m.filter !== 'normal' ? `ig-filter-${m.filter}` : '';
            const customFilter =
              m.brightness || m.contrast || m.saturate
                ? `brightness(${m.brightness ?? 1}) contrast(${m.contrast ?? 1}) saturate(${
                    m.saturate ?? 1
                  })`
                : undefined;

            return (
              <div key={m.id} className={`ig-post-media-slide ${slideAspectClass}`}>
                {m.type === 'video' ? (
                  <video
                    src={m.src}
                    autoPlay={reelPlaying}
                    muted={reelMuted}
                    loop
                    playsInline
                    className={`ig-post-img ${filterClass}`}
                    style={customFilter ? { filter: customFilter } : undefined}
                  />
                ) : m.type === 'reel' ? (
                  <MotionReelCanvas
                    src={m.src}
                    theme={m.reelTheme}
                    filter={m.filter}
                    playing={reelPlaying}
                    className="ig-post-img"
                  />
                ) : (
                  <img
                    src={m.src}
                    alt={m.alt}
                    className={`ig-post-img ${filterClass}`}
                    style={customFilter ? { filter: customFilter } : undefined}
                    loading="lazy"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Double-tap heart animation */}
        {heartBurstKey > 0 && (
          <div key={heartBurstKey} className="ig-heart-burst">
            <HeartIcon active size={92} color="#ffffff" />
          </div>
        )}

        {/* Reel Indicators */}
        {isReel && (
          <>
            <button
              type="button"
              aria-label="Open in Reels"
              onClick={(e) => {
                e.stopPropagation();
                setRoute('reels');
              }}
              style={{
                position: 'absolute',
                top: 12,
                right: 12,
                color: '#fff',
                background: 'rgba(0,0,0,0.55)',
                borderRadius: 999,
                padding: '5px 10px',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                fontWeight: 600,
                zIndex: 4,
              }}
            >
              <ReelsIcon size={14} />
              Reel
            </button>
            <button
              type="button"
              aria-label={reelMuted ? 'Unmute reel' : 'Mute reel'}
              onClick={(e) => {
                e.stopPropagation();
                setReelMuted((v) => !v);
              }}
              style={{
                position: 'absolute',
                bottom: 12,
                right: 12,
                width: 30,
                height: 30,
                borderRadius: '50%',
                background: 'rgba(0,0,0,0.68)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 5,
              }}
            >
              <VolumeIcon muted={reelMuted} size={15} />
            </button>
          </>
        )}

        {/* Carousel Controls */}
        {totalSlides > 1 && (
          <>
            <span className="ig-carousel-count">
              {slideIdx + 1}/{totalSlides}
            </span>
            {slideIdx > 0 && (
              <button
                type="button"
                className="ig-carousel-btn ig-carousel-btn--prev"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideIdx((i) => Math.max(0, i - 1));
                }}
              >
                <ChevronIcon dir="left" size={14} />
              </button>
            )}
            {slideIdx < totalSlides - 1 && (
              <button
                type="button"
                className="ig-carousel-btn ig-carousel-btn--next"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideIdx((i) => Math.min(totalSlides - 1, i + 1));
                }}
              >
                <ChevronIcon dir="right" size={14} />
              </button>
            )}
            <div className="ig-carousel-dots">
              {post.media.map((m, idx) => (
                <span
                  key={m.id}
                  className={`ig-carousel-dot ${idx === slideIdx ? 'is-active' : ''}`}
                />
              ))}
            </div>
          </>
        )}

        {/* People Tags Toggle */}
        {post.tags.length > 0 && slideIdx === 0 && (
          <>
            <button
              type="button"
              className="ig-tag-toggle-btn"
              aria-label="Show tagged people"
              onClick={(e) => {
                e.stopPropagation();
                setShowTags((v) => !v);
              }}
            >
              <TagPersonIcon size={14} />
            </button>
            {showTags &&
              post.tags.map((t) => (
                <button
                  key={t.userId}
                  type="button"
                  className="ig-tag-pill"
                  style={{ left: `${t.x}%`, top: `${t.y}%` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    openProfile(t.userId);
                  }}
                >
                  {t.username}
                </button>
              ))}
          </>
        )}
      </div>

      {/* Action Buttons */}
      <div className="ig-post-actions">
        <div className="ig-post-actions-left">
          <button
            id={`like-btn-${post.id}`}
            type="button"
            className={`ig-action-btn ${isLiked ? 'is-liked' : ''}`}
            aria-label={isLiked ? 'Unlike post' : 'Like post'}
            onClick={() => toggleLikePost(post.id)}
          >
            <HeartIcon active={isLiked} size={24} />
          </button>

          {!post.commentsDisabled && (
            <button
              id={`comment-btn-${post.id}`}
              type="button"
              className="ig-action-btn"
              aria-label="Comment on post"
              onClick={() => setModal({ type: 'post', postId: post.id })}
            >
              <CommentIcon size={24} />
            </button>
          )}

          <button
            id={`share-btn-${post.id}`}
            type="button"
            className="ig-action-btn"
            aria-label="Share post"
            onClick={() => setModal({ type: 'share', postId: post.id })}
          >
            <MessagesIcon size={23} />
          </button>
        </div>

        <button
          id={`save-btn-${post.id}`}
          type="button"
          className={`ig-action-btn ${isSaved ? 'is-saved' : ''}`}
          aria-label={isSaved ? 'Remove from saved' : 'Save post'}
          onClick={() => toggleSavePost(post.id)}
        >
          <BookmarkIcon active={isSaved} size={23} />
        </button>
      </div>

      {/* Likes Counter */}
      {post.likedByIds.length > 0 && (
        <button
          type="button"
          className="ig-likes-row"
          onClick={() => setModal({ type: 'likes', postId: post.id })}
        >
          <div className="ig-likes-stack">
            {post.likedByIds.slice(0, 3).map((uid) => {
              const u = getUser(uid);
              return u ? <img key={uid} src={u.avatar} alt={u.username} /> : null;
            })}
          </div>
          <span>
            {firstLiker && post.likedByIds.length > 1 ? (
              <>
                Liked by <strong>{firstLiker.username}</strong> and{' '}
                <strong>{formatCompactNumber(post.likedByIds.length - 1)}</strong> others
              </>
            ) : (
              <>
                {formatCompactNumber(post.likedByIds.length)}{' '}
                {post.likedByIds.length === 1 ? 'like' : 'likes'}
              </>
            )}
          </span>
        </button>
      )}

      {/* Caption */}
      {post.caption && (
        <div className="ig-caption-row">
          <button
            type="button"
            className="ig-username"
            style={{ marginRight: 6 }}
            onClick={() => openProfile(author.id)}
          >
            {author.username}
          </button>
          <RichText text={shownCaption} />
          {longCaption && !captionExpanded && (
            <button
              type="button"
              className="ig-more-text-btn"
              onClick={() => setCaptionExpanded(true)}
            >
              more
            </button>
          )}
        </div>
      )}

      {/* Comments Preview */}
      {!post.commentsDisabled && post.comments.length > 0 && (
        <>
          {post.comments.length > 2 && (
            <button
              type="button"
              className="ig-view-comments-btn"
              onClick={() => setModal({ type: 'post', postId: post.id })}
            >
              View all {post.comments.length} comments
            </button>
          )}
          <div className="ig-comment-preview-list">
            {post.comments.slice(-2).map((c) => {
              const commenter = getUser(c.userId);
              if (!commenter) return null;
              const commentLiked = c.likedByIds.includes(currentUser.id);
              return (
                <div key={c.id} className="ig-comment-preview">
                  <div style={{ minWidth: 0 }}>
                    <button
                      type="button"
                      className="ig-username"
                      style={{ marginRight: 6 }}
                      onClick={() => openProfile(commenter.id)}
                    >
                      {commenter.username}
                    </button>
                    <RichText text={c.text} />
                  </div>
                  <button
                    type="button"
                    aria-label="Like comment"
                    onClick={() => toggleLikeComment(post.id, c.id)}
                    style={{ flexShrink: 0, paddingTop: 2 }}
                  >
                    <HeartIcon active={commentLiked} size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Inline Add Comment */}
      {!post.commentsDisabled ? (
        <form className="ig-add-comment-row" onSubmit={handleSubmitComment}>
          <button
            type="button"
            className="ig-icon-btn"
            aria-label="Emoji quick reactions"
            onClick={() => setShowEmojiBar((v) => !v)}
            style={{ color: 'var(--ig-text-secondary)', padding: 2 }}
          >
            <EmojiSmileIcon size={18} />
          </button>
          <input
            ref={commentInputRef}
            type="text"
            className="ig-add-comment-input"
            placeholder="Add a comment..."
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
          />
          {commentText.trim().length > 0 && (
            <button type="submit" className="ig-post-comment-btn">
              Post
            </button>
          )}
          {showEmojiBar && (
            <div className="ig-emoji-popover">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  className="ig-emoji-popover__btn"
                  onClick={() => {
                    setCommentText((prev) => `${prev}${em}`);
                    commentInputRef.current?.focus();
                  }}
                >
                  {em}
                </button>
              ))}
            </div>
          )}
        </form>
      ) : (
        <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)', paddingTop: 4 }}>
          Comments are turned off for this post.
        </div>
      )}

      {/* Post Options Modal */}
      {optionsOpen && (
        <div className="ig-modal-backdrop" onClick={() => setOptionsOpen(false)}>
          <div className="ig-modal-card" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            {isOwnPost && (
              <button
                type="button"
                style={{
                  padding: '14px 16px',
                  fontWeight: 700,
                  color: 'var(--ig-like)',
                  borderBottom: '1px solid var(--ig-border)',
                }}
                onClick={() => {
                  setOptionsOpen(false);
                  deletePost(post.id);
                }}
              >
                Delete
              </button>
            )}
            {!isOwnPost && (
              <button
                type="button"
                style={{
                  padding: '14px 16px',
                  fontWeight: 700,
                  color: followingAuthor ? 'var(--ig-like)' : 'var(--ig-primary)',
                  borderBottom: '1px solid var(--ig-border)',
                }}
                onClick={() => {
                  toggleFollow(author.id);
                  setOptionsOpen(false);
                }}
              >
                {followingAuthor ? `Unfollow @${author.username}` : `Follow @${author.username}`}
              </button>
            )}
            <button
              type="button"
              style={{ padding: '14px 16px', borderBottom: '1px solid var(--ig-border)' }}
              onClick={() => {
                setOptionsOpen(false);
                setModal({ type: 'post', postId: post.id });
              }}
            >
              Go to post
            </button>
            <button
              type="button"
              style={{ padding: '14px 16px', borderBottom: '1px solid var(--ig-border)' }}
              onClick={() => {
                setOptionsOpen(false);
                setModal({ type: 'share', postId: post.id });
              }}
            >
              Share to Direct Message
            </button>
            <button
              type="button"
              style={{ padding: '14px 16px', borderBottom: '1px solid var(--ig-border)' }}
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                setOptionsOpen(false);
                showToast('Link copied to clipboard');
              }}
            >
              Copy link
            </button>
            <button
              type="button"
              style={{ padding: '14px 16px', borderBottom: '1px solid var(--ig-border)' }}
              onClick={() => {
                setOptionsOpen(false);
                openProfile(author.id);
              }}
            >
              About this account
            </button>
            <button
              type="button"
              style={{ padding: '14px 16px', color: 'var(--ig-text-secondary)' }}
              onClick={() => setOptionsOpen(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </article>
  );
};

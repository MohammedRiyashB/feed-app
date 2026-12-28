import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { formatCompactNumber } from '../services/instagramApi';
import type { Post } from '../types/instagram';
import {
  BanIcon,
  BookmarkIcon,
  ChartIcon,
  ChevronIcon,
  CloseIcon,
  CommentIcon,
  CopyIcon,
  EyeOffIcon,
  GhostIcon,
  HeartIcon,
  LinkChainIcon,
  MoreDotsIcon,
  MusicNoteIcon,
  PinIcon,
  PlusIcon,
  QuoteIcon,
  RepostIcon,
  ShareArrowIcon,
  TrashIcon,
  VerifiedBadge,
  VolumeIcon,
} from './Icons';
import { RichText } from './RichText';
import { SongPill } from './SongPill';
import { getLocationSlug } from '../services/locationService';
import {
  extractSongFromCaption,
  formatCleanAltText,
  getSongSlug,
  isMusicMuted,
  setMusicMuted,
  subscribeSongPlayer,
  unregisterFeedPost,
  updateFeedPostVisibility,
} from '../services/musicService';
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
  showAuthorHandle?: boolean;
}> = ({ post, repostedByName, showThreadLine = false, index = 0, showAuthorHandle = true }) => {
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
  } = useInstagram();
  const { navigate } = useRouter();
  const {
    settings,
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
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [audioMuted, setAudioMuted] = useState(() => isMusicMuted());
  const [showSongSubline, setShowSongSubline] = useState(false);

  const cardRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const repostRef = useRef<HTMLDivElement>(null);
  const lbTouchYRef = useRef<number | null>(null);
  const tapTimerRef = useRef<number | null>(null);

  const { text: cleanCaption, song: attachedSong } = extractSongFromCaption(post.caption);
  const hasLocation = Boolean(post.location && post.location.trim());
  const hasBothSublines = hasLocation && Boolean(attachedSong);

  useEffect(() => {
    return subscribeSongPlayer((snap) => setAudioMuted(snap.muted));
  }, []);

  // Alternate smoothly between Location and Song in header (matches Instagram)
  useEffect(() => {
    if (!hasBothSublines) return;
    const id = window.setInterval(() => {
      setShowSongSubline((prev) => !prev);
    }, 3500);
    return () => window.clearInterval(id);
  }, [hasBothSublines]);

  // Register visibility ratio & viewport distance with the intelligent audio arbiter
  useEffect(() => {
    if (!attachedSong || !cardRef.current || typeof IntersectionObserver === 'undefined') return;
    const el = cardRef.current;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const rect = entry.boundingClientRect;
        const centerDist = Math.abs(rect.top + rect.height / 2 - window.innerHeight / 2);
        updateFeedPostVisibility(post.id, attachedSong, entry.intersectionRatio, centerDist);
      },
      { threshold: [0, 0.25, 0.45, 0.65, 0.85, 1] }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      unregisterFeedPost(post.id);
    };
  }, [attachedSong, post.id]);

  useEffect(() => {
    if (!menuOpen && !repostMenuOpen && !lightboxOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setRepostMenuOpen(false);
        setLightboxOpen(false);
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('keydown', onEsc);
    };
  }, [menuOpen, repostMenuOpen, lightboxOpen]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    };
  }, []);

  const author = getUser(post.userId);
  if (!author) return null;

  const isMe = author.id === currentUser.id;
  const following = isFollowing(author.id);
  const authorStories = db.stories.filter((s) => s.userId === author.id);
  const hasStory = authorStories.length > 0;
  const showStoryRing = hasStory && (isMe || following);
  const allAuthorStoriesSeen =
    hasStory && authorStories.every((s) => s.viewedByIds.includes(currentUser.id));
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

  const isLongText = cleanCaption.length > 260;
  const displayedCaption =
    isLongText && !expanded ? `${cleanCaption.slice(0, 260).replace(/\s+\S*$/, '')}…` : cleanCaption;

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
      ref={cardRef}
      className={`hy-post ${ghost ? 'tr-ghost-post' : ''}`}
      style={{ '--stagger': Math.min(index, 8) } as React.CSSProperties}
      aria-label={`Post by ${author.username}`}
      onClick={() => navigate(`/post/${post.id}`)}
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
              className={`hy-avatar-ring ${showStoryRing ? (allAuthorStoriesSeen ? 'has-story nool-avatar-ring is-seen' : 'has-story nool-avatar-ring') : ''}`}
              aria-label={hasStory ? `View ${author.username}'s story` : `View ${author.username}'s profile`}
              onClick={(e) => {
                e.stopPropagation();
                if (hasStory) setModal({ type: 'story', userId: author.id });
                else openProfile(author.id);
              }}
            >
              {showStoryRing && !allAuthorStoriesSeen && <span className="nool-thread-orbit" aria-hidden="true" />}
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
            <div style={{ minWidth: 0, flex: 1 }}>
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
                {showAuthorHandle && (
                  <button
                    type="button"
                    className="hy-post-handle"
                    onClick={(e) => {
                      e.stopPropagation();
                      openProfile(author.id);
                    }}
                  >
                    {`@${author.username.trim()}`}
                  </button>
                )}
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
                <span className="hy-post-time">{`· ${post.createdAt}`}</span>
              </div>

              {(hasLocation || attachedSong) && (
                <div className="tr-post-subline-wrap" onClick={(e) => e.stopPropagation()}>
                  {attachedSong && (!hasLocation || showSongSubline) ? (
                    <button
                      key="song"
                      type="button"
                      className="tr-post-subline tr-subline-swap"
                      onClick={() => navigate(`/audio/${getSongSlug(attachedSong)}`)}
                    >
                      <MusicNoteIcon size={11} />
                      <span>
                        {[attachedSong.artist?.trim(), attachedSong.title?.trim()]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </button>
                  ) : hasLocation ? (
                    <button
                      key="loc"
                      type="button"
                      className="tr-post-subline tr-subline-swap"
                      onClick={() => navigate(`/location/${getLocationSlug(post.location!)}`)}
                    >
                      <span>{post.location}</span>
                    </button>
                  ) : null}
                </div>
              )}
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

              {menuOpen && createPortal(
                <div
                  className="rb-sheet-backdrop"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Post options"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen(false);
                  }}
                >
                  <div className="rb-sheet" onClick={(e) => e.stopPropagation()}>
                    <div className="rb-sheet-handle" />
                    <div className="tr-action-sheet">
                      <div className="tr-action-group">
                        <button
                          type="button"
                          className="tr-action-row"
                          onClick={() => {
                            const url =
                              settings.shareLinkStyle === 'full'
                                ? `${window.location.origin}/post/${post.id}?ref=share`
                                : `${window.location.origin}/post/${post.id}`;
                            navigator.clipboard?.writeText(url).catch(() => {});
                            showToast('Link copied');
                            setMenuOpen(false);
                          }}
                        >
                          <span>Copy link</span>
                          <LinkChainIcon size={17} />
                        </button>
                        <button
                          type="button"
                          className="tr-action-row"
                          onClick={() => {
                            setMenuOpen(false);
                            setModal({ type: 'share', postId: post.id });
                          }}
                        >
                          <span>Send in Messages</span>
                          <ShareArrowIcon size={17} />
                        </button>
                      </div>

                      <div className="tr-action-group">
                        <button
                          type="button"
                          className="tr-action-row"
                          onClick={() => {
                            toggleSavePost(post.id);
                            setMenuOpen(false);
                          }}
                        >
                          <span>{isSaved ? 'Remove bookmark' : 'Save'}</span>
                          <BookmarkIcon active={isSaved} size={17} />
                        </button>
                        {!isMe && (
                          <button
                            type="button"
                            className="tr-action-row"
                            onClick={() => {
                              setMenuOpen(false);
                              hidePost(post.id);
                            }}
                          >
                            <span>Not interested</span>
                            <EyeOffIcon size={17} />
                          </button>
                        )}
                      </div>

                      {isMe ? (
                        <>
                          <div className="tr-action-group">
                            <button
                              type="button"
                              className="tr-action-row"
                              onClick={() => {
                                setMenuOpen(false);
                                navigate(`/insights/${post.id}`);
                              }}
                            >
                              <span>Post insights</span>
                              <ChartIcon size={17} />
                            </button>
                            <button
                              type="button"
                              className="tr-action-row"
                              onClick={() => {
                                setMenuOpen(false);
                                togglePinPost(post.id);
                              }}
                            >
                              <span>{isPinned ? 'Unpin from profile' : 'Pin to profile'}</span>
                              <PinIcon size={16} />
                            </button>
                            <button
                              type="button"
                              className="tr-action-row"
                              onClick={() => {
                                setMenuOpen(false);
                                setCaptionDraft(post.caption);
                                setEditingCaption(true);
                              }}
                            >
                              <span>Edit caption</span>
                              <CopyIcon size={16} />
                            </button>
                          </div>
                          <div className="tr-action-group">
                            <button
                              type="button"
                              className="tr-action-row is-danger"
                              onClick={() => {
                                setMenuOpen(false);
                                deletePost(post.id);
                              }}
                            >
                              <span>Delete post</span>
                              <TrashIcon size={17} />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="tr-action-group">
                          <button
                            type="button"
                            className="tr-action-row"
                            onClick={() => {
                              setMenuOpen(false);
                              toggleMuteUser(author.id);
                            }}
                          >
                            <span>
                              {settings.mutedUserIds.includes(author.id)
                                ? `Unmute @${author.username}`
                                : `Mute @${author.username}`}
                            </span>
                            <EyeOffIcon size={17} />
                          </button>
                          <button
                            type="button"
                            className="tr-action-row is-danger"
                            onClick={() => {
                              setMenuOpen(false);
                              toggleBlockUser(author.id);
                            }}
                          >
                            <span>
                              {settings.blockedUserIds.includes(author.id)
                                ? `Unblock @${author.username}`
                                : `Block @${author.username}`}
                            </span>
                            <BanIcon size={17} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>,
                document.body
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
            <>
              {cleanCaption && (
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
              )}
              {!activeMedia && attachedSong && <SongPill song={attachedSong} />}
            </>
          )}

          {activeMedia && (
            <div
              className="hy-media-frame"
              onClick={(e) => {
                e.stopPropagation();
                if (activeMedia.type !== 'image') return;
                if (tapTimerRef.current !== null) {
                  window.clearTimeout(tapTimerRef.current);
                  tapTimerRef.current = null;
                  triggerLike(true);
                  return;
                }
                tapTimerRef.current = window.setTimeout(() => {
                  tapTimerRef.current = null;
                  setLightboxOpen(true);
                }, 240);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (tapTimerRef.current !== null) {
                  window.clearTimeout(tapTimerRef.current);
                  tapTimerRef.current = null;
                }
                triggerLike(true);
              }}
              style={{ cursor: activeMedia.type === 'image' ? 'zoom-in' : undefined }}
            >
              {activeMedia.type === 'video' ? (
                <video
                  src={activeMedia.src}
                  controls
                  controlsList="nodownload"
                  muted
                  loop
                  playsInline
                  className={filterClass}
                  style={{ filter: customFilterStyle }}
                />
              ) : (
                <img
                  src={activeMedia.src}
                  alt={formatCleanAltText(activeMedia.alt || post.caption, `Photo by ${author.fullName}`, 140)}
                  loading="eager"
                  decoding="async"
                  draggable={false}
                  className={filterClass}
                  style={{ filter: customFilterStyle }}
                />
              )}

              {showBigHeart && (
                <span className="hy-double-heart" aria-hidden="true">
                  <HeartIcon active size={76} color="#ffffff" />
                </span>
              )}

              {attachedSong && (
                <button
                  type="button"
                  className={`tr-media-mute-btn ${activeMedia.type === 'video' ? 'is-above-controls' : ''}`}
                  aria-label={audioMuted ? `Unmute ${attachedSong.title}` : `Mute ${attachedSong.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMusicMuted(!audioMuted, attachedSong, `post:${post.id}`);
                  }}
                >
                  <VolumeIcon muted={audioMuted} size={15} />
                </button>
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
                    {myVote !== undefined && <span className="hy-poll-pct">{`${pct}%`}</span>}
                  </button>
                );
              })}
              <span className="hy-poll-meta">
                {`${pollTotal} ${pollTotal === 1 ? 'vote' : 'votes'}`}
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
                <span>{`@${quotedAuthor.username.trim()} · ${quotedPost.createdAt}`}</span>
              </div>
              {quotedPost.caption && (
                <p className="hy-quote-text">
                  {formatCleanAltText(quotedPost.caption, '', 180)}
                </p>
              )}
              {quotedPost.media[0] && (
                <img
                  src={quotedPost.media[0].src}
                  alt={formatCleanAltText(quotedPost.media[0].alt || quotedPost.caption, `Photo by ${quotedAuthor.fullName}`, 140)}
                  className="hy-quote-img"
                />
              )}
            </div>
          )}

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

              {repostMenuOpen && createPortal(
                <div
                  className="rb-sheet-backdrop"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Repost options"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRepostMenuOpen(false);
                  }}
                >
                  <div className="rb-sheet" onClick={(e) => e.stopPropagation()}>
                    <div className="rb-sheet-handle" />
                    <h3 className="tr-sheet-title">Repost options</h3>
                    <div className="tr-action-sheet">
                      <div className="tr-action-group">
                        <button
                          type="button"
                          className="tr-action-row"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRepostMenuOpen(false);
                            navigate(`/create?quote=${post.id}`);
                          }}
                        >
                          <span>Quote</span>
                          <QuoteIcon size={17} />
                        </button>
                        <button
                          type="button"
                          className="tr-action-row"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRepostMenuOpen(false);
                            triggerRepost();
                          }}
                        >
                          <span>{isReposted ? 'Undo repost' : 'Repost only'}</span>
                          <RepostIcon active={isReposted} size={18} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>,
                document.body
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
                navigate('/settings/privacy');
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
      {lightboxOpen && activeMedia?.type === 'image' && createPortal(
        <div
          className="tr-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Photo viewer"
          onTouchStart={(e) => {
            lbTouchYRef.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            const start = lbTouchYRef.current;
            const end = e.changedTouches[0]?.clientY ?? null;
            lbTouchYRef.current = null;
            if (start !== null && end !== null && end - start > 80) {
              setLightboxOpen(false);
            }
          }}
          onClick={(e) => {
            e.stopPropagation();
            setLightboxOpen(false);
          }}
        >
          <div className="tr-lightbox-top" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="tr-lightbox-circle"
              aria-label="Close photo viewer"
              onClick={() => setLightboxOpen(false)}
            >
              <CloseIcon size={18} />
            </button>
            <button
              type="button"
              className="tr-lightbox-circle"
              aria-label="Post options"
              onClick={() => {
                setLightboxOpen(false);
                setMenuOpen(true);
              }}
            >
              <MoreDotsIcon size={18} />
            </button>
          </div>

          <div className="tr-lightbox-stage" onClick={(e) => e.stopPropagation()}>
            {post.media.length > 1 && slideIdx > 0 && (
              <button
                type="button"
                className="hy-carousel-arrow is-prev"
                aria-label="Previous photo"
                onClick={() => setSlideIdx((i) => i - 1)}
              >
                <ChevronIcon dir="left" size={16} />
              </button>
            )}
            <img
              src={activeMedia.src}
              alt={formatCleanAltText(activeMedia.alt || post.caption, `Photo by ${author.fullName}`, 140)}
              draggable={false}
              className={filterClass}
              style={{ filter: customFilterStyle }}
            />
            {attachedSong && (
              <button
                type="button"
                className="tr-media-mute-btn is-lightbox"
                aria-label={audioMuted ? `Unmute ${attachedSong.title}` : `Mute ${attachedSong.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setMusicMuted(!audioMuted, attachedSong, `post:${post.id}`);
                }}
              >
                <VolumeIcon muted={audioMuted} size={16} />
              </button>
            )}
            {post.media.length > 1 && slideIdx < post.media.length - 1 && (
              <button
                type="button"
                className="hy-carousel-arrow is-next"
                aria-label="Next photo"
                onClick={() => setSlideIdx((i) => i + 1)}
              >
                <ChevronIcon dir="right" size={16} />
              </button>
            )}
          </div>

          <div className="tr-lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="tr-lightbox-act"
              aria-label={isLiked ? 'Unlike' : 'Like'}
              onClick={() => triggerLike(false)}
            >
              <HeartIcon active={isLiked} size={20} color={isLiked ? 'var(--hy-rose)' : '#ffffff'} />
              {!settings.hideLikeCounts && post.likedByIds.length > 0 && (
                <span>{formatCompactNumber(post.likedByIds.length)}</span>
              )}
            </button>
            <button
              type="button"
              className="tr-lightbox-act"
              aria-label={`Reply (${post.comments.length})`}
              onClick={() => {
                setLightboxOpen(false);
                setModal({ type: 'post', postId: post.id });
              }}
            >
              <CommentIcon size={20} />
              {post.comments.length > 0 && <span>{formatCompactNumber(post.comments.length)}</span>}
            </button>
            <button
              type="button"
              className="tr-lightbox-act"
              aria-label="Repost options"
              onClick={() => {
                setLightboxOpen(false);
                setRepostMenuOpen(true);
              }}
            >
              <RepostIcon active={isReposted} size={20} />
              {post.repostedByIds.length > 0 && (
                <span>{formatCompactNumber(post.repostedByIds.length)}</span>
              )}
            </button>
            <button
              type="button"
              className="tr-lightbox-act"
              aria-label="Share post"
              onClick={() => {
                setLightboxOpen(false);
                setModal({ type: 'share', postId: post.id });
              }}
            >
              <ShareArrowIcon size={19} />
            </button>
          </div>
        </div>,
        document.body
      )}
    </article>
  );
};

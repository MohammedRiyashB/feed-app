import React, { Suspense, lazy, useEffect, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { formatCompactNumber } from '../services/instagramApi';
import { getInitialsAvatarDataUrl, uploadMediaFile } from '../services/mediaStorage';
import {
  BookmarkIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  CommentIcon,
  HeartIcon,
  MessagesIcon,
  QuoteIcon,
  RepostIcon,
  StarIcon,
  TrashIcon,
  VerifiedBadge,
} from './Icons';
import { RichText } from './RichText';
import { SmartAutocomplete } from './SmartAutocomplete';
import { extractSongFromCaption, formatCleanAltText } from '../services/musicService';

const CreateStudioModal = lazy(() =>
  import('./CreateStudioModal').then((m) => ({ default: m.CreateStudioModal }))
);
const ProfileQrModal = lazy(() =>
  import('./ProfileQrModal').then((m) => ({ default: m.ProfileQrModal }))
);
const StoryViewer = lazy(() =>
  import('./StoryViewer').then((m) => ({ default: m.StoryViewer }))
);

export const ModalsRoot: React.FC = () => {
  const { modal } = useInstagram();

  useEffect(() => {
    const isOpen = modal.type !== 'none';
    document.documentElement.classList.toggle('ig-modal-open', isOpen);
    document.body.classList.toggle('ig-modal-open', isOpen);
    return () => {
      document.documentElement.classList.remove('ig-modal-open');
      document.body.classList.remove('ig-modal-open');
    };
  }, [modal.type]);

  if (modal.type === 'none') return null;
  if (modal.type === 'story') {
    return (
      <Suspense fallback={null}>
        <StoryViewer
          key={`${modal.userId}-${modal.highlight?.id ?? 'stories'}`}
          initialUserId={modal.userId}
          highlight={modal.highlight}
        />
      </Suspense>
    );
  }
  if (modal.type === 'create') {
    return (
      <Suspense fallback={null}>
        <CreateStudioModal
          initialMode={modal.initialMode}
          quotedPostId={modal.quotedPostId}
        />
      </Suspense>
    );
  }
  if (modal.type === 'post') {
    return <PostDetailModal postId={modal.postId} />;
  }
  if (modal.type === 'share') {
    return <SharePostModal postId={modal.postId} />;
  }
  if (modal.type === 'likes') {
    return <LikesModal postId={modal.postId} />;
  }
  if (modal.type === 'followers') {
    return <FollowersModal userId={modal.userId} initialTab={modal.tab} />;
  }
  if (modal.type === 'editProfile') {
    return <EditProfileModal />;
  }
  if (modal.type === 'switchAccount') {
    return <SwitchAccountModal />;
  }
  if (modal.type === 'noteEditor') {
    return <NoteEditorModal />;
  }
  if (modal.type === 'newMessage') {
    return <NewMessageModal />;
  }
  if (modal.type === 'suggestions') {
    return <SuggestionsModal />;
  }
  if (modal.type === 'notifications') {
    return <NotificationsModal />;
  }
  if (modal.type === 'profileQr') {
    return (
      <Suspense fallback={null}>
        <ProfileQrModal userId={modal.userId} />
      </Suspense>
    );
  }
  if (modal.type === 'closeFriends') {
    return <CloseFriendsModal />;
  }
  if (modal.type === 'createHighlight') {
    return <CreateHighlightModal />;
  }
  return null;
};

const PostDetailModal: React.FC<{ postId: string }> = ({ postId }) => {
  const {
    db,
    currentUser,
    getUser,
    toggleLikePost,
    toggleRepost,
    votePoll,
    toggleSavePost,
    createCollection,
    addComment,
    toggleLikeComment,
    deleteComment,
    deletePost,
    allHashtags,
    openProfile,
    openExploreTag,
    setModal,
  } = useInstagram();

  const post = db.posts.find((p) => p.id === postId);
  const [slideIdx, setSlideIdx] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [showCollections, setShowCollections] = useState(false);
  const [newColName, setNewColName] = useState('');

  if (!post) return null;
  const author = getUser(post.userId);
  if (!author) return null;

  const isLiked = post.likedByIds.includes(currentUser.id);
  const isReposted = post.repostedByIds.includes(currentUser.id);
  const isSaved = post.savedByUserIds.includes(currentUser.id);
  const activeMedia = post.media[slideIdx] ?? post.media[0];
  const filterClass =
    activeMedia?.filter && activeMedia.filter !== 'normal'
      ? `ig-filter-${activeMedia.filter}`
      : '';
  const quotedPost = post.quotedPostId
    ? db.posts.find((p) => p.id === post.quotedPostId)
    : undefined;
  const quotedAuthor = quotedPost ? getUser(quotedPost.userId) : undefined;
  const pollTotal = post.poll ? Object.keys(post.poll.votes).length : 0;
  const myVote = post.poll ? post.poll.votes[currentUser.id] : undefined;
  const { text: cleanCaption } = extractSongFromCaption(post.caption);
  const quotedCleanCaption = quotedPost ? extractSongFromCaption(quotedPost.caption).text : '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(post.id, commentText);
    setCommentText('');
  };

  return (
    <div
      className="ig-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Thread details"
      onClick={() => setModal({ type: 'none' })}
    >
      <button
        type="button"
        className="ig-modal-close-floating"
        aria-label="Close post details"
        onClick={() => setModal({ type: 'none' })}
      >
        <CloseIcon size={20} />
      </button>

      <div
        className={`ig-post-modal ${!activeMedia ? 'is-thread-only' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {activeMedia && (
          <div className="ig-post-modal__media">
            {activeMedia.type === 'video' ? (
              <video
                src={activeMedia.src}
                controls
                muted
                loop
                playsInline
                className={filterClass}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            ) : (
              <img src={activeMedia.src} alt={formatCleanAltText(activeMedia.alt || post.caption, 'Shared photo', 140)} className={filterClass} />
            )}

            {post.media.length > 1 && (
              <>
                {slideIdx > 0 && (
                  <button
                    type="button"
                    className="ig-carousel-btn ig-carousel-btn--prev"
                    onClick={() => setSlideIdx((i) => i - 1)}
                  >
                    <ChevronIcon dir="left" size={14} />
                  </button>
                )}
                {slideIdx < post.media.length - 1 && (
                  <button
                    type="button"
                    className="ig-carousel-btn ig-carousel-btn--next"
                    onClick={() => setSlideIdx((i) => i + 1)}
                  >
                    <ChevronIcon dir="right" size={14} />
                  </button>
                )}
              </>
            )}
          </div>
        )}

        <div className="ig-post-modal__pane">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px',
              borderBottom: '1px solid var(--ig-border)',
            }}
          >
            <button
              type="button"
              style={{ display: 'flex', alignItems: 'center', gap: 10 }}
              onClick={() => openProfile(author.id)}
            >
              <img
                src={author.avatar}
                alt={author.username}
                style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }}
              />
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                  {author.fullName}
                  {author.verified && <VerifiedBadge size={12} />}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>
                  @{author.username}
                  {post.topic ? ` · ${post.topic}` : ''}
                  {post.location ? ` · ${post.location}` : ''}
                </div>
              </div>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {author.id === currentUser.id && (
                <button
                  type="button"
                  style={{ fontSize: 12, fontWeight: 600, color: 'var(--ig-like)' }}
                  onClick={() => deletePost(post.id)}
                >
                  Delete
                </button>
              )}
              {!activeMedia && (
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setModal({ type: 'none' })}
                  style={{ color: 'var(--ig-text-secondary)', display: 'inline-flex' }}
                >
                  <CloseIcon size={18} />
                </button>
              )}
            </div>
          </div>

          <div className="ig-post-modal__comments">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 12, borderBottom: '1px solid var(--ig-border-subtle)' }}>
            {cleanCaption && (
                <div style={{ fontSize: 15, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  <RichText text={cleanCaption} />
                </div>
              )}

              {post.topic && (
                <button
                  type="button"
                  className="hy-post-topic"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => {
                    setModal({ type: 'none' });
                    openExploreTag(post.topic!);
                  }}
                >
                  › {post.topic}
                </button>
              )}

              {post.poll && (
                <div className="hy-poll">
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
                  <span className="hy-poll-meta">{pollTotal} {pollTotal === 1 ? 'vote' : 'votes'}</span>
                </div>
              )}

              {quotedPost && quotedAuthor && (
                <div
                  className="hy-quote-card"
                  onClick={() => setModal({ type: 'post', postId: quotedPost.id })}
                >
                  <div className="hy-quote-head">
                    <img src={quotedAuthor.avatar} alt={quotedAuthor.username} />
                    <strong>{quotedAuthor.fullName}</strong>
                    {quotedAuthor.verified && <VerifiedBadge size={12} />}
                    <span>@{quotedAuthor.username} · {quotedPost.createdAt}</span>
                  </div>
                  {quotedCleanCaption && <p className="hy-quote-text">{quotedCleanCaption}</p>}
                  {quotedPost.media[0] && (
                    <img src={quotedPost.media[0].src} alt={formatCleanAltText(quotedPost.media[0].alt || quotedPost.caption, 'Shared photo', 140)} className="hy-quote-img" />
                  )}
                </div>
              )}

              <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>
                {post.createdAt} · {formatCompactNumber(post.likedByIds.length)} likes · {formatCompactNumber(post.repostedByIds.length)} reposts · {post.comments.length} replies
              </div>
            </div>

            {post.comments.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ig-text-secondary)', textAlign: 'center', padding: '16px 0' }}>
                No replies yet. Start the thread below.
              </p>
            ) : (
              post.comments.map((c) => {
                const commenter = getUser(c.userId);
                if (!commenter) return null;
                const liked = c.likedByIds.includes(currentUser.id);
                return (
                  <div key={c.id} style={{ display: 'flex', gap: 10, justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <img
                        src={commenter.avatar}
                        alt={commenter.username}
                        style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                      />
                      <div style={{ fontSize: 14 }}>
                        <button
                          type="button"
                          className="ig-username"
                          style={{ marginRight: 6, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          onClick={() => openProfile(commenter.id)}
                        >
                          <span>{commenter.fullName}</span>
                          {commenter.verified && <VerifiedBadge size={12} />}
                        </button>
                        <RichText text={c.text} />
                        <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)', marginTop: 3 }}>
                          {c.createdAt}
                          {c.likedByIds.length > 0 && ` • ${c.likedByIds.length} likes`}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                      <button
                        type="button"
                        aria-label={liked ? 'Unlike reply' : 'Like reply'}
                        onClick={() => toggleLikeComment(post.id, c.id)}
                        style={{ paddingTop: 4 }}
                      >
                        <HeartIcon active={liked} size={13} />
                      </button>
                      {c.userId === currentUser.id && (
                        <button
                          type="button"
                          aria-label="Delete reply"
                          onClick={() => void deleteComment(c.id)}
                          style={{ paddingTop: 4, color: 'var(--ig-text-secondary)' }}
                        >
                          <TrashIcon size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div style={{ borderTop: '1px solid var(--ig-border)', padding: '10px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <button type="button" aria-label="Like" onClick={() => toggleLikePost(post.id)}>
                  <HeartIcon active={isLiked} size={22} color={isLiked ? 'var(--ig-like)' : 'currentColor'} />
                </button>
                <button type="button" aria-label="Repost" onClick={() => void toggleRepost(post.id)}>
                  <RepostIcon active={isReposted} size={21} />
                </button>
                <button
                  type="button"
                  aria-label="Quote post"
                  onClick={() => setModal({ type: 'create', initialMode: 'post', quotedPostId: post.id })}
                >
                  <QuoteIcon size={19} />
                </button>
                <button type="button" aria-label="Share in Messages" onClick={() => setModal({ type: 'share', postId: post.id })}>
                  <MessagesIcon size={21} />
                </button>
                {!post.commentsDisabled && <CommentIcon size={21} />}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  className="ig-link-blue"
                  onClick={() => setShowCollections((v) => !v)}
                >
                  Save to collection
                </button>
                <button type="button" aria-label="Bookmark" onClick={() => toggleSavePost(post.id)}>
                  <BookmarkIcon active={isSaved} size={21} />
                </button>
              </div>
            </div>

            {showCollections && (
              <div
                style={{
                  padding: 10,
                  marginBottom: 8,
                  borderRadius: 10,
                  background: 'var(--ig-bg-secondary)',
                  border: '1px solid var(--ig-border)',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {db.collections
                    .filter((c) => c.userId === currentUser.id)
                    .map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        className={`ig-chip ${col.postIds.includes(post.id) ? 'is-active' : ''}`}
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        onClick={() => toggleSavePost(post.id, col.id)}
                      >
                        {col.name}
                      </button>
                    ))}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    type="text"
                    className="ig-input-field"
                    placeholder="New collection name..."
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    style={{ height: 30, padding: '0 8px', fontSize: 12 }}
                  />
                  <button
                    type="button"
                    className="ig-btn ig-btn--primary"
                    style={{ height: 30 }}
                    onClick={() => {
                      if (!newColName.trim()) return;
                      createCollection(newColName, post.id);
                      setNewColName('');
                    }}
                  >
                    Save
                  </button>
                </div>
              </div>
            )}

            {!post.commentsDisabled && (
              <form
                className="up-ac-anchor"
                onSubmit={handleSubmit}
                style={{
                  display: 'flex',
                  gap: 8,
                  borderTop: '1px solid var(--ig-border-subtle)',
                  paddingTop: 8,
                }}
              >
                <SmartAutocomplete
                  value={commentText}
                  users={db.users}
                  hashtags={allHashtags}
                  onSelect={(next) => setCommentText(next)}
                  position="above"
                />
                <input
                  type="text"
                  className="ig-add-comment-input"
                  placeholder={`Reply to @${author.username}...`}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                />
                <button
                  type="submit"
                  className="ig-post-comment-btn"
                  disabled={!commentText.trim()}
                >
                  Reply
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const SharePostModal: React.FC<{ postId: string }> = ({ postId }) => {
  const { db, currentUser, startOrOpenThread, sendMessage, setModal, setRoute, showToast } =
    useInstagram();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [note, setNote] = useState('');

  const recipients = db.users.filter((u) => u.id !== currentUser.id);

  const toggleRecipient = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (selectedIds.length === 0 || sending) return;
    setSending(true);
    const results = await Promise.all(
      selectedIds.map((uid) => {
        const tid = startOrOpenThread(uid);
        return sendMessage(tid, {
          recipientId: uid,
          sharedPostId: postId,
          text: note.trim() || undefined,
        });
      })
    );
    setSending(false);
    const delivered = results.filter(Boolean).length;
    if (delivered === 0) {
      showToast('Could not send message. Please try again.');
      return;
    }
    setModal({ type: 'none' });
    showToast(`Sent to ${delivered} ${delivered === 1 ? 'person' : 'people'}`);
    setRoute('messages');
  };

  return (
    <div className="ig-modal-backdrop" onClick={() => setModal({ type: 'none' })}>
      <div className="ig-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <span />
          <span>Share</span>
          <button type="button" onClick={() => setModal({ type: 'none' })}>
            <CloseIcon size={18} />
          </button>
        </div>

        <div style={{ padding: 14, overflowY: 'auto', maxHeight: 360 }}>
          {recipients.map((u) => {
            const checked = selectedIds.includes(u.id);
            return (
              <button
                key={u.id}
                type="button"
                className="ig-list-row"
                style={{ padding: '8px 6px', borderRadius: 10 }}
                onClick={() => toggleRecipient(u.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <img
                    src={u.avatar}
                    alt={u.username}
                    style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div>
                    <div style={{ fontWeight: 600 }}>{u.fullName}</div>
                    <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>
                      @{u.username}
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    border: checked ? 'none' : '1.5px solid var(--ig-border)',
                    background: checked ? 'var(--ig-primary)' : 'transparent',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 13,
                  }}
                >
                  {checked ? '✓' : ''}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ padding: 14, borderTop: '1px solid var(--ig-border)', display: 'grid', gap: 10 }}>
          <input
            type="text"
            className="ig-input-field"
            placeholder="Write a message..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            type="button"
            className="ig-btn ig-btn--primary"
            style={{ width: '100%', height: 38, opacity: selectedIds.length === 0 || sending ? 0.5 : 1 }}
            disabled={selectedIds.length === 0 || sending}
            onClick={() => void handleSend()}
          >
            {sending ? 'Sending...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
};

const LikesModal: React.FC<{ postId: string }> = ({ postId }) => {
  const { db, currentUser, isFollowing, toggleFollow, openProfile, setModal } = useInstagram();
  const post = db.posts.find((p) => p.id === postId);
  if (!post) return null;

  const likers = post.likedByIds
    .map((id) => db.users.find((u) => u.id === id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  return (
    <div className="ig-modal-backdrop" onClick={() => setModal({ type: 'none' })}>
      <div className="ig-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <span />
          <span>Likes</span>
          <button type="button" onClick={() => setModal({ type: 'none' })}>
            <CloseIcon size={18} />
          </button>
        </div>
        <div style={{ overflowY: 'auto', padding: '10px 0', maxHeight: 400 }}>
          {likers.map((u) => (
            <div key={u.id} className="ig-list-row">
              <button
                type="button"
                style={{ display: 'flex', alignItems: 'center', gap: 12 }}
                onClick={() => openProfile(u.id)}
              >
                <img
                  src={u.avatar}
                  alt={u.username}
                  style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 600 }}>{u.username}</div>
                  <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>{u.fullName}</div>
                </div>
              </button>
              {u.id !== currentUser.id && (
                <button
                  type="button"
                  className={`ig-btn ${isFollowing(u.id) ? 'ig-btn--secondary' : 'ig-btn--primary'}`}
                  onClick={() => toggleFollow(u.id)}
                >
                  {isFollowing(u.id) ? 'Following' : 'Follow'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const FollowersModal: React.FC<{ userId: string; initialTab: 'followers' | 'following' }> = ({
  userId,
  initialTab,
}) => {
  const { db, currentUser, isFollowing, toggleFollow, openProfile, setModal } = useInstagram();
  const [tab, setTab] = useState<'followers' | 'following'>(initialTab);
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;

  const ids = tab === 'followers' ? user.followerIds : user.followingIds;
  const list = ids
    .map((id) => db.users.find((u) => u.id === id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u));

  return (
    <div className="ig-modal-backdrop" onClick={() => setModal({ type: 'none' })}>
      <div className="ig-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <span />
          <div style={{ display: 'flex', gap: 14 }}>
            <button
              type="button"
              style={{ fontWeight: tab === 'followers' ? 700 : 400 }}
              onClick={() => setTab('followers')}
            >
              Followers
            </button>
            <button
              type="button"
              style={{ fontWeight: tab === 'following' ? 700 : 400 }}
              onClick={() => setTab('following')}
            >
              Following
            </button>
          </div>
          <button type="button" onClick={() => setModal({ type: 'none' })}>
            <CloseIcon size={18} />
          </button>
        </div>
        <div style={{ overflowY: 'auto', padding: '10px 0', maxHeight: 400 }}>
          {list.map((u) => (
            <div key={u.id} className="ig-list-row">
              <button
                type="button"
                style={{ display: 'flex', alignItems: 'center', gap: 12 }}
                onClick={() => openProfile(u.id)}
              >
                <img
                  src={u.avatar}
                  alt={u.username}
                  style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                />
                <div style={{ textAlign: 'left' }}>
                  <div style={{ fontWeight: 600 }}>{u.username}</div>
                  <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>{u.fullName}</div>
                </div>
              </button>
              {u.id !== currentUser.id && (
                <button
                  type="button"
                  className={`ig-btn ${isFollowing(u.id) ? 'ig-btn--secondary' : 'ig-btn--primary'}`}
                  onClick={() => toggleFollow(u.id)}
                >
                  {isFollowing(u.id) ? 'Following' : 'Follow'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const EditProfileModal: React.FC = () => {
  const { currentUser, authUser, updateProfile, checkUsernameAvailability, setModal, showToast } = useInstagram();
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [username, setUsername] = useState(currentUser.username);
  const [bio, setBio] = useState(currentUser.bio);
  const [website, setWebsite] = useState(currentUser.website ?? '');
  const [category, setCategory] = useState(currentUser.category ?? '');
  const [avatar, setAvatar] = useState(currentUser.avatar);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [handleStatus, setHandleStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [handleStatusMsg, setHandleStatusMsg] = useState<string>('');
  const hydratedUidRef = React.useRef<string>(currentUser.id);

  // Sync form if Firestore user profile finishes hydrating right after modal opens
  useEffect(() => {
    if (dirty) return;
    if (
      hydratedUidRef.current !== currentUser.id ||
      (authUser && currentUser.id === authUser.uid && fullName === 'Feed User' && currentUser.fullName !== 'Feed User')
    ) {
      hydratedUidRef.current = currentUser.id;
      setFullName(currentUser.fullName);
      setUsername(currentUser.username);
      setBio(currentUser.bio);
      setWebsite(currentUser.website ?? '');
      setCategory(currentUser.category ?? '');
      setAvatar(currentUser.avatar);
    }
  }, [currentUser, authUser, dirty, fullName]);

  const normalizedHandle = username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 30);

  // Live debounced availability check whenever username is edited
  useEffect(() => {
    const rawTrimmed = username.trim().toLowerCase().replace(/^@/, '');
    if (!rawTrimmed || rawTrimmed === currentUser.username.toLowerCase()) {
      setHandleStatus('idle');
      setHandleStatusMsg('');
      return;
    }
    let cancelled = false;
    setHandleStatus('checking');
    setHandleStatusMsg('Checking availability…');
    const timer = window.setTimeout(() => {
      void checkUsernameAvailability(username).then((res) => {
        if (cancelled) return;
        if (res.available) {
          setHandleStatus('available');
          setHandleStatusMsg(`@${res.normalized} is available`);
        } else {
          setHandleStatus('taken');
          setHandleStatusMsg(res.error || `@${res.normalized} is already taken`);
        }
      });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, currentUser.username, checkUsernameAvailability]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setUploadingAvatar(true);
    try {
      const res = await uploadMediaFile(file, 'avatar');
      setAvatar(res.url);
      setDirty(true);
      showToast('Photo ready — tap Save changes');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not process profile photo.';
      setErrorMsg(msg);
      showToast(msg);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingAvatar || saving) return;
    setErrorMsg(null);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setErrorMsg('Please enter your display name.');
      return;
    }
    if (!normalizedHandle) {
      setErrorMsg('Username must contain letters, numbers, dots, or underscores.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        fullName: trimmedName,
        username: normalizedHandle,
        bio: bio.trim(),
        website: website.trim(),
        category: category.trim(),
        avatar,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save profile changes. Please try again.';
      setErrorMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ig-modal-backdrop" onClick={() => !saving && setModal({ type: 'none' })}>
      <div className="ig-modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <span />
          <span>Edit profile</span>
          <button type="button" disabled={saving} onClick={() => setModal({ type: 'none' })} aria-label="Close edit profile">
            <CloseIcon size={18} />
          </button>
        </div>

        <form
          style={{ padding: 18, display: 'grid', gap: 12, overflowY: 'auto' }}
          onSubmit={(e) => void handleSubmit(e)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <img
                src={avatar}
                alt={normalizedHandle || username}
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '1px solid var(--ig-border)',
                  opacity: uploadingAvatar ? 0.55 : 1,
                }}
              />
            </div>
            <div style={{ display: 'grid', gap: 6, minWidth: 0 }}>
              <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                @{normalizedHandle || currentUser.username}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <label className="ig-link-blue" style={{ cursor: uploadingAvatar ? 'wait' : 'pointer', fontSize: 13, fontWeight: 600 }}>
                  {uploadingAvatar ? 'Processing…' : 'Choose photo'}
                  <input
                    id="edit-profile-avatar-input"
                    type="file"
                    accept="image/*"
                    disabled={uploadingAvatar || saving}
                    onChange={(e) => void handleAvatarUpload(e)}
                    style={{ display: 'none' }}
                  />
                </label>
                <label className="ig-link-blue" style={{ cursor: uploadingAvatar ? 'wait' : 'pointer', fontSize: 13 }}>
                  Take photo
                  <input
                    type="file"
                    accept="image/*"
                    capture="user"
                    disabled={uploadingAvatar || saving}
                    onChange={(e) => void handleAvatarUpload(e)}
                    style={{ display: 'none' }}
                  />
                </label>
                <button
                  type="button"
                  disabled={uploadingAvatar || saving}
                  style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}
                  onClick={() => {
                    setAvatar(getInitialsAvatarDataUrl(fullName || normalizedHandle || currentUser.username));
                    setDirty(true);
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                fontSize: 13,
                color: '#fecaca',
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
              }}
            >
              {errorMsg}
            </div>
          )}

          <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 600 }}>
            Name
            <input
              id="edit-profile-name-input"
              type="text"
              maxLength={80}
              required
              className="ig-input-field"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setDirty(true);
              }}
            />
          </label>

          <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 600 }}>
            Username
            <input
              id="edit-profile-username-input"
              type="text"
              maxLength={30}
              required
              className="ig-input-field"
              value={username}
              onChange={(e) => {
                setUsername(
                  e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 30)
                );
                setDirty(true);
              }}
            />
            {handleStatus !== 'idle' && (
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  color:
                    handleStatus === 'available'
                      ? '#10b981'
                      : handleStatus === 'taken'
                      ? '#ef4444'
                      : 'var(--ig-text-secondary)',
                }}
              >
                {handleStatus === 'available' ? '✓ ' : handleStatus === 'taken' ? '✕ ' : ''}
                {handleStatusMsg}
              </span>
            )}
          </label>

          <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 600 }}>
            Category
            <input
              type="text"
              maxLength={50}
              className="ig-input-field"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setDirty(true);
              }}
            />
          </label>

          <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 600 }}>
            <span style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Bio</span>
              <span style={{ fontWeight: 400, color: 'var(--ig-text-secondary)' }}>{bio.length}/300</span>
            </span>
            <textarea
              rows={3}
              maxLength={300}
              className="ig-input-field"
              value={bio}
              onChange={(e) => {
                setBio(e.target.value);
                setDirty(true);
              }}
            />
          </label>

          <label style={{ display: 'grid', gap: 4, fontSize: 12, fontWeight: 600 }}>
            Website
            <input
              type="text"
              maxLength={120}
              placeholder="https://example.com"
              className="ig-input-field"
              value={website}
              onChange={(e) => {
                setWebsite(e.target.value);
                setDirty(true);
              }}
            />
          </label>

          <button
            id="edit-profile-save-btn"
            type="submit"
            disabled={uploadingAvatar || saving || handleStatus === 'taken' || handleStatus === 'checking'}
            className="ig-btn ig-btn--primary"
            style={{
              height: 40,
              opacity:
                uploadingAvatar || saving || handleStatus === 'taken' || handleStatus === 'checking'
                  ? 0.6
                  : 1,
            }}
          >
            {saving ? 'Saving…' : uploadingAvatar ? 'Processing photo…' : 'Save changes'}
          </button>
        </form>
      </div>
    </div>
  );
};

const SwitchAccountModal: React.FC = () => {
  const { currentUser, authUser, signOutAccount, setModal } = useInstagram();

  return (
    <div className="ig-modal-backdrop" onClick={() => setModal({ type: 'none' })}>
      <div className="ig-modal-card" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <span />
          <span>Account</span>
          <button type="button" onClick={() => setModal({ type: 'none' })} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>

        <div style={{ padding: 20, display: 'grid', gap: 14, textAlign: 'center' }}>
          <img
            src={currentUser.avatar}
            alt={currentUser.username}
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              objectFit: 'cover',
              margin: '0 auto',
              border: '1px solid var(--ig-border)',
            }}
          />

          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{currentUser.fullName}</div>
            <div style={{ fontSize: 13, color: 'var(--ig-text-secondary)' }}>
              @{currentUser.username}
              {authUser?.email ? ` • ${authUser.email}` : ''}
            </div>
          </div>

          <button
            type="button"
            className="ig-btn ig-btn--secondary"
            style={{ height: 40, width: '100%', borderRadius: 9999 }}
            onClick={() => void signOutAccount()}
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
};

const NoteEditorModal: React.FC = () => {
  const { currentUser, updateNote, setModal } = useInstagram();
  const [note, setNote] = useState(currentUser.note ?? '');

  return (
    <div className="ig-modal-backdrop" onClick={() => setModal({ type: 'none' })}>
      <div className="ig-modal-card" style={{ maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <span />
          <span>New note</span>
          <button type="button" onClick={() => setModal({ type: 'none' })}>
            <CloseIcon size={18} />
          </button>
        </div>
        <form
          style={{ padding: 18, display: 'grid', gap: 12, textAlign: 'center' }}
          onSubmit={(e) => {
            e.preventDefault();
            void updateNote(note);
          }}
        >
          <img
            src={currentUser.avatar}
            alt={currentUser.username}
            style={{ width: 68, height: 68, borderRadius: '50%', objectFit: 'cover', margin: '0 auto' }}
          />
          <input
            type="text"
            maxLength={60}
            className="ig-input-field"
            placeholder="Share a thought..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            autoFocus
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="ig-btn ig-btn--secondary"
              style={{ flex: 1 }}
              onClick={() => void updateNote('')}
            >
              Clear
            </button>
            <button type="submit" className="ig-btn ig-btn--primary" style={{ flex: 1 }}>
              Share
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const NewMessageModal: React.FC = () => {
  const { db, currentUser, startOrOpenThread, setRoute, setModal } = useInstagram();
  const [queryText, setQueryText] = useState('');
  const cleanQ = queryText.trim().toLowerCase().replace(/^@/, '');
  const others = db.users
    .filter((u) => u.id !== currentUser.id)
    .filter(
      (u) =>
        !cleanQ ||
        u.username.toLowerCase().includes(cleanQ) ||
        u.fullName.toLowerCase().includes(cleanQ)
    );

  return (
    <div className="ig-modal-backdrop" onClick={() => setModal({ type: 'none' })}>
      <div className="ig-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <span />
          <span>New message</span>
          <button type="button" onClick={() => setModal({ type: 'none' })} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="ig-dm-modal-search">
          <label htmlFor="new-message-search">To:</label>
          <input
            id="new-message-search"
            type="text"
            placeholder="Search people..."
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            autoFocus
          />
        </div>
        <div style={{ padding: '6px 0', maxHeight: 360, overflowY: 'auto' }}>
          {others.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', fontSize: 13.5, color: 'var(--ig-text-secondary)' }}>
              {db.users.length <= 1
                ? 'No other members have joined yet. Invite friends to sign up at feedmedia.web.app to chat live.'
                : 'No matching accounts found.'}
            </div>
          ) : (
            others.map((u) => (
              <button
                key={u.id}
                type="button"
                className="ig-list-row"
                onClick={() => {
                  startOrOpenThread(u.id);
                  setModal({ type: 'none' });
                  setRoute('messages');
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <img
                    src={u.avatar}
                    alt={u.username}
                    style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 600 }}>{u.fullName}</div>
                    <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>
                      @{u.username}
                    </div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const SuggestionsModal: React.FC = () => {
  const { db, currentUser, isFollowing, toggleFollow, openProfile, setModal } = useInstagram();
  const others = db.users.filter((u) => u.id !== currentUser.id);

  return (
    <div className="ig-modal-backdrop" onClick={() => setModal({ type: 'none' })}>
      <div className="ig-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <span />
          <span>People on Feed</span>
          <button type="button" onClick={() => setModal({ type: 'none' })}>
            <CloseIcon size={18} />
          </button>
        </div>
        <div style={{ padding: '10px 0', maxHeight: 420, overflowY: 'auto' }}>
          {others.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', fontSize: 13.5, color: 'var(--ig-text-secondary)' }}>
              When more people join Feed, you&apos;ll see them here.
            </div>
          ) : (
            others.map((u) => (
              <div key={u.id} className="ig-list-row">
                <button
                  type="button"
                  style={{ display: 'flex', alignItems: 'center', gap: 12 }}
                  onClick={() => openProfile(u.id)}
                >
                  <img
                    src={u.avatar}
                    alt={u.username}
                    style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 600 }}>{u.username}</div>
                    <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>
                      {u.fullName}
                      {u.category ? ` • ${u.category}` : ''}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  className={`ig-btn ${isFollowing(u.id) ? 'ig-btn--secondary' : 'ig-btn--primary'}`}
                  onClick={() => toggleFollow(u.id)}
                >
                  {isFollowing(u.id) ? 'Following' : 'Follow'}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const NotificationsModal: React.FC = () => {
  const { db, isFollowing, toggleFollow, openProfile, setModal } = useInstagram();

  return (
    <div className="ig-modal-backdrop" onClick={() => setModal({ type: 'none' })}>
      <div
        className="ig-modal-card"
        style={{ maxWidth: 460 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notifications-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ig-modal-header">
          <span />
          <h2 id="notifications-modal-title" style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
            Notifications
          </h2>
          <button type="button" onClick={() => setModal({ type: 'none' })} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>
        <div style={{ padding: '8px 0', maxHeight: '72vh', overflowY: 'auto' }}>
          {db.notifications.length === 0 ? (
            <div style={{ padding: '38px 20px', textAlign: 'center', color: 'var(--ig-text-secondary)', fontSize: 14 }}>
              Activity on your posts, stories, and followers will show up here.
            </div>
          ) : (
            (['Today', 'This Week', 'Earlier'] as const).map((bucket) => {
              const items = db.notifications.filter((n) => n.bucket === bucket);
              if (items.length === 0) return null;
              return (
                <div key={bucket} style={{ marginBottom: 14 }}>
                  <div style={{ padding: '8px 18px', fontWeight: 700, fontSize: 15 }}>{bucket}</div>
                  {items.map((n) => {
                    const actor = db.users.find((u) => u.id === n.actorId);
                    const post = n.postId ? db.posts.find((p) => p.id === n.postId) : undefined;
                    if (!actor) return null;
                    const following = isFollowing(actor.id);
                    return (
                      <div key={n.id} className="ig-list-row">
                        <div
                          style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}
                        >
                          <button type="button" onClick={() => openProfile(actor.id)}>
                            <img
                              src={actor.avatar}
                              alt={actor.username}
                              style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                            />
                          </button>
                          <div style={{ fontSize: 13, lineHeight: 1.35 }}>
                            <button
                              type="button"
                              style={{ fontWeight: 600 }}
                              onClick={() => openProfile(actor.id)}
                            >
                              {actor.username}
                            </button>{' '}
                            {n.text}{' '}
                            <span style={{ color: 'var(--ig-text-secondary)' }}>{n.createdAt}</span>
                          </div>
                        </div>

                        {n.type === 'follow' ? (
                          <button
                            type="button"
                            className={`ig-btn ${following ? 'ig-btn--secondary' : 'ig-btn--primary'}`}
                            onClick={() => toggleFollow(actor.id)}
                          >
                            {following ? 'Following' : 'Follow back'}
                          </button>
                        ) : post ? (
                          <button
                            type="button"
                            onClick={() => setModal({ type: 'post', postId: post.id })}
                          >
                            <img
                              src={post.media[0].src}
                              alt="Post thumbnail"
                              style={{ width: 42, height: 42, borderRadius: 6, objectFit: 'cover' }}
                            />
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

const CloseFriendsModal: React.FC = () => {
  const { db, currentUser, closeFriendIds, toggleCloseFriend, setModal } = useInstagram();
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase().replace(/^@/, '');
  const list = db.users
    .filter((u) => u.id !== currentUser.id)
    .filter(
      (u) =>
        !q ||
        u.username.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q)
    )
    .sort((a, b) => Number(closeFriendIds.includes(b.id)) - Number(closeFriendIds.includes(a.id)));

  return (
    <div className="ig-modal-backdrop" onClick={() => setModal({ type: 'none' })}>
      <div className="ig-modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <span />
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <StarIcon size={15} filled /> Close Friends
          </span>
          <button type="button" onClick={() => setModal({ type: 'none' })} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>
        <div style={{ padding: '10px 14px 4px' }}>
          <input
            type="search"
            className="ig-input-field"
            placeholder="Search people..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <p style={{ fontSize: 12, color: 'var(--ig-text-secondary)', margin: '8px 2px 4px' }}>
            {closeFriendIds.length} selected. People you star appear with a green ring on Close Friends stories.
          </p>
        </div>
        <div style={{ overflowY: 'auto', padding: '6px 10px 14px', maxHeight: 360 }}>
          {list.map((u) => {
            const checked = closeFriendIds.includes(u.id);
            return (
              <button
                key={u.id}
                type="button"
                className="ig-list-row"
                style={{ width: '100%', padding: '8px 6px', borderRadius: 10 }}
                onClick={() => toggleCloseFriend(u.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <img
                    src={u.avatar}
                    alt={u.username}
                    style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 600 }}>{u.fullName}</div>
                    <div style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}>@{u.username}</div>
                  </div>
                </div>
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    border: checked ? 'none' : '1.5px solid var(--ig-border)',
                    background: checked ? '#10b981' : 'transparent',
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {checked && <CheckIcon size={13} />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const CreateHighlightModal: React.FC = () => {
  const { db, currentUser, createHighlight, setModal } = useInstagram();
  const myStories = db.stories.filter((s) => s.userId === currentUser.id);
  const [title, setTitle] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    myStories[0] ? [myStories[0].id] : []
  );

  const toggleStory = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="ig-modal-backdrop" onClick={() => setModal({ type: 'none' })}>
      <div className="ig-modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="ig-modal-header">
          <span />
          <span>New Highlight</span>
          <button type="button" onClick={() => setModal({ type: 'none' })} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </div>
        <form
          style={{ padding: 16, display: 'grid', gap: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            createHighlight(title, selectedIds);
          }}
        >
          <input
            type="text"
            maxLength={28}
            className="ig-input-field"
            placeholder="Highlight name (e.g. Travel, Favorites)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          {myStories.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '18px 8px', color: 'var(--ig-text-secondary)', fontSize: 13 }}>
              <p>Post a story first so you can save it into a profile Highlight.</p>
              <button
                type="button"
                className="ig-btn ig-btn--primary"
                style={{ marginTop: 10 }}
                onClick={() => setModal({ type: 'create', initialMode: 'story' })}
              >
                Create Story
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
              {myStories.map((st) => {
                const picked = selectedIds.includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => toggleStory(st.id)}
                    style={{
                      position: 'relative',
                      aspectRatio: '9 / 14',
                      borderRadius: 10,
                      overflow: 'hidden',
                      border: picked ? '2.5px solid var(--hy-blue)' : '1px solid var(--ig-border)',
                      padding: 0,
                    }}
                  >
                    <img
                      src={st.mediaSrc}
                      alt={formatCleanAltText(st.caption, 'Story', 100)}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        background: picked ? 'var(--hy-blue)' : 'rgba(0,0,0,0.55)',
                        color: '#fff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 12,
                      }}
                    >
                      {picked ? '✓' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="submit"
            disabled={!title.trim() || selectedIds.length === 0}
            className="ig-btn ig-btn--primary"
            style={{ height: 40, opacity: !title.trim() || selectedIds.length === 0 ? 0.5 : 1 }}
          >
            Save Highlight
          </button>
        </form>
      </div>
    </div>
  );
};

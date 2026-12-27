import React, { useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  formatGhostRemaining,
  isGhostPost,
  useSettings,
} from '../context/SettingsContext';
import { formatCompactNumber } from '../services/instagramApi';
import { uploadMediaFile } from '../services/mediaStorage';
import {
  BookmarkIcon,
  CameraIcon,
  ChartIcon,
  CloseIcon,
  DraftsIcon,
  GalleryIcon,
  GhostIcon,
  GifBadgeIcon,
  HeartIcon,
  LinkChainIcon,
  LockShieldIcon,
  MapPinIcon,
  MusicNoteIcon,
  PollIcon,
  StarIcon,
  TrashIcon,
  VerifiedBadge,
} from './Icons';
import { GifPickerModal } from './GifPickerModal';
import { MusicPickerModal } from './MusicPickerModal';
import { PageHeader } from './NavigationShell';
import { PostCard } from './PostCard';
import { RichText } from './RichText';
import { SmartAutocomplete } from './SmartAutocomplete';
import { SongPill } from './SongPill';
import { detectCurrentLocationName } from '../services/locationService';
import {
  attachSongToCaption,
  extractSongFromCaption,
  getCachedSongBySlug,
  type SongTrack,
} from '../services/musicService';

/* ======================== /post/:postId ======================== */
export const PostPermalinkPage: React.FC<{ postId: string }> = ({ postId }) => {
  const {
    db,
    currentUser,
    getUser,
    addComment,
    toggleLikeComment,
    deleteComment,
    allHashtags,
  } = useInstagram();
  const { navigate } = useRouter();
  const { settings, isReplyPendingApproval, approveReply, ignoreReply } = useSettings();
  const [replyText, setReplyText] = useState('');

  const post = db.posts.find((p) => p.id === postId);

  if (!post) {
    return (
      <div className="rb-page-col">
        <PageHeader title="Thread" backTo="/" />
        <div className="hy-empty">
          <p className="hy-empty-title">Post not found</p>
          <p className="hy-empty-sub">This thread may have been deleted or removed.</p>
          <button type="button" className="rb-primary-btn" onClick={() => navigate('/')}>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const isOwner = post.userId === currentUser.id;
  const sendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    addComment(post.id, replyText.trim());
    setReplyText('');
  };

  return (
    <div className="rb-page-col">
      <PageHeader
        title="Thread"
        backTo="/"
        right={
          isOwner ? (
            <button
              type="button"
              className="rb-icon-btn"
              aria-label="Post insights"
              onClick={() => navigate(`/insights/${post.id}`)}
            >
              <ChartIcon size={18} />
            </button>
          ) : null
        }
      />

      <PostCard post={post} showThreadLine={post.comments.length > 0} />

      <div style={{ padding: '10px 16px', fontSize: 12.5, fontWeight: 700, color: 'var(--rb-ink-2)', borderBottom: '1px solid var(--rb-line)' }}>
        Replies ({post.comments.length})
        {settings.replyApprovalMode !== 'off' && isOwner && ' · Approvals active'}
      </div>

      {post.comments.length === 0 ? (
        <div className="hy-empty" style={{ padding: '36px 20px' }}>
          <p className="hy-empty-title">No replies yet</p>
          <p className="hy-empty-sub">Start the conversation below.</p>
        </div>
      ) : (
        <div>
          {post.comments.map((c) => {
            const commenter = getUser(c.userId);
            if (!commenter) return null;
            const liked = c.likedByIds.includes(currentUser.id);
            const pending = isReplyPendingApproval(c.id, c.userId, post.userId);
            return (
              <div key={c.id} className="rb-reply-row">
                <img
                  src={commenter.avatar}
                  alt={commenter.username}
                  className="rb-reply-avatar"
                  onClick={() => navigate(`/@${commenter.username}`)}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13.5 }}>
                    <strong
                      style={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/@${commenter.username}`)}
                    >
                      {commenter.username}
                    </strong>
                    {commenter.verified && <VerifiedBadge size={12} />}
                    <span style={{ color: 'var(--rb-ink-2)', fontSize: 12 }}>{c.createdAt}</span>
                    {pending && (
                      <span className="tr-pending-pill" style={{ marginTop: 0 }}>Pending</span>
                    )}
                  </div>
                  <div style={{ fontSize: 14.5, lineHeight: 1.45, marginTop: 3, whiteSpace: 'pre-wrap' }}>
                    <RichText text={c.text} />
                  </div>
                  {c.likedByIds.length > 0 && !settings.hideLikeCounts && (
                    <div style={{ fontSize: 12, color: 'var(--rb-ink-2)', marginTop: 4 }}>
                      {c.likedByIds.length} {c.likedByIds.length === 1 ? 'like' : 'likes'}
                    </div>
                  )}
                  {pending && (
                    <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                      <button type="button" className="rb-primary-btn" style={{ height: 28, fontSize: 12 }} onClick={() => approveReply(c.id)}>
                        Approve
                      </button>
                      <button type="button" className="rb-ghost-btn" style={{ height: 28, fontSize: 12 }} onClick={() => ignoreReply(c.id)}>
                        Hide
                      </button>
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button
                    type="button"
                    className="rb-icon-btn"
                    style={{ width: 30, height: 30 }}
                    aria-label={liked ? 'Unlike reply' : 'Like reply'}
                    onClick={() => toggleLikeComment(post.id, c.id)}
                  >
                    <HeartIcon active={liked} size={14} color={liked ? 'var(--rb-danger)' : 'currentColor'} />
                  </button>
                  {c.userId === currentUser.id && (
                    <button
                      type="button"
                      className="rb-icon-btn"
                      style={{ width: 30, height: 30, color: 'var(--rb-ink-2)' }}
                      aria-label="Delete reply"
                      onClick={() => void deleteComment(c.id)}
                    >
                      <TrashIcon size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!post.commentsDisabled && (
        <form className="rb-reply-bar" onSubmit={sendReply} style={{ position: 'sticky' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <SmartAutocomplete
              value={replyText}
              onSelect={setReplyText}
              users={db.users}
              hashtags={allHashtags}
              position="above"
            />
            <input
              type="text"
              className="rb-reply-input"
              style={{ width: '100%' }}
              maxLength={500}
              placeholder={`Reply to @${getUser(post.userId)?.username ?? 'thread'}…`}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
            />
          </div>
          <button type="submit" className="rb-primary-btn" disabled={!replyText.trim()}>
            Reply
          </button>
        </form>
      )}
    </div>
  );
};

/* ======================== /insights & /insights/:postId ======================== */
export const InsightsPage: React.FC<{ postId?: string }> = ({ postId }) => {
  const { db, currentUser } = useInstagram();
  const { navigate } = useRouter();
  const { todaySeconds } = useSettings();

  const myPosts = useMemo(
    () => db.posts.filter((p) => p.userId === currentUser.id),
    [db.posts, currentUser.id]
  );

  const data = useMemo(() => {
    const focusPost = postId ? db.posts.find((p) => p.id === postId) : undefined;
    const scope = focusPost ? [focusPost] : myPosts;
    const likes = scope.reduce((s, p) => s + p.likedByIds.length, 0);
    const replies = scope.reduce((s, p) => s + p.comments.length, 0);
    const reposts = scope.reduce((s, p) => s + p.repostedByIds.length, 0);
    const saves = scope.reduce((s, p) => s + p.savedByUserIds.length, 0);
    const total = likes + replies + reposts + saves;
    const engRate =
      currentUser.followersCount > 0 && scope.length > 0
        ? Math.round((total / scope.length / currentUser.followersCount) * 100)
        : 0;

    const days: { label: string; value: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const start = d.getTime();
      const end = start + 86_400_000;
      const dayPosts = scope.filter((p) => p.timestampMs >= start && p.timestampMs < end);
      days.push({
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
        value: dayPosts.reduce(
          (s, p) => s + 1 + p.likedByIds.length + p.comments.length + p.repostedByIds.length,
          0
        ),
      });
    }
    const maxVal = Math.max(1, ...days.map((d) => d.value));
    const ranked = [...myPosts].sort(
      (a, b) =>
        b.likedByIds.length + b.comments.length * 2 + b.repostedByIds.length * 2 -
        (a.likedByIds.length + a.comments.length * 2 + a.repostedByIds.length * 2)
    );
    return { focusPost, likes, replies, reposts, saves, engRate, days, maxVal, ranked };
  }, [db.posts, myPosts, postId, currentUser.followersCount]);

  return (
    <div className="rb-page-col">
      <PageHeader title={data.focusPost ? 'Post insights' : 'Insights'} backTo={`/@${currentUser.username}`} />
      <div className="rb-pad">
        {data.focusPost && (
          <div className="tr-list-card" onClick={() => navigate(`/post/${data.focusPost!.id}`)} style={{ cursor: 'pointer' }}>
            <div className="tr-list-card-meta">
              <strong>{data.focusPost.caption || 'Media post'}</strong>
              <small>{data.focusPost.createdAt} · Tap to open thread</small>
            </div>
          </div>
        )}

        <div className="tr-kpi-grid">
          <div className="tr-kpi-card"><strong>{formatCompactNumber(data.likes)}</strong><span>Likes</span></div>
          <div className="tr-kpi-card"><strong>{formatCompactNumber(data.replies)}</strong><span>Replies</span></div>
          <div className="tr-kpi-card"><strong>{formatCompactNumber(data.reposts)}</strong><span>Reposts</span></div>
          <div className="tr-kpi-card"><strong>{formatCompactNumber(data.saves)}</strong><span>Bookmarks</span></div>
          <div className="tr-kpi-card"><strong>{data.engRate}%</strong><span>Eng. rate</span></div>
          <div className="tr-kpi-card"><strong>{Math.floor(todaySeconds / 60)}m</strong><span>Active today</span></div>
        </div>

        <div>
          <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 8 }}>7-day activity</strong>
          <div className="tr-bar-chart" style={{ height: 140 }}>
            {data.days.map((d) => (
              <div key={d.label} className="tr-bar-col">
                <div className="tr-bar-fill" style={{ height: `${Math.max(5, Math.round((d.value / data.maxVal) * 82))}%` }} />
                <span>{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        {!data.focusPost && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong style={{ fontSize: 14 }}>Top posts ({data.ranked.length})</strong>
            {data.ranked.length === 0 ? (
              <small style={{ color: 'var(--rb-ink-2)' }}>Publish posts to see performance rankings here.</small>
            ) : (
              data.ranked.slice(0, 12).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="tr-list-card"
                  style={{ cursor: 'pointer', textAlign: 'left', width: '100%' }}
                  onClick={() => navigate(`/insights/${p.id}`)}
                >
                  <div className="tr-list-card-meta">
                    <strong>{p.caption || 'Media post'}</strong>
                    <small>
                      {p.likedByIds.length} likes · {p.comments.length} replies · {p.repostedByIds.length} reposts · {p.createdAt}
                    </small>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/* ======================== /drafts ======================== */
export const DraftsPage: React.FC = () => {
  const { navigate } = useRouter();
  const { settings, deleteDraft, requestLoadDraft } = useSettings();
  const [query, setQuery] = useState('');

  const filtered = settings.drafts.filter(
    (d) =>
      !query.trim() ||
      d.caption.toLowerCase().includes(query.toLowerCase()) ||
      d.topic.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="rb-page-col">
      <PageHeader
        title={`Drafts (${settings.drafts.length})`}
        backTo="/"
        right={
          <button type="button" className="rb-primary-btn" style={{ height: 32, fontSize: 12.5 }} onClick={() => navigate('/create')}>
            New
          </button>
        }
      />
      <div className="rb-pad">
        <input
          type="search"
          className="ig-input-field"
          placeholder="Search drafts…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {filtered.length === 0 ? (
          <div className="hy-empty">
            <DraftsIcon size={28} />
            <p className="hy-empty-title">No drafts saved</p>
            <p className="hy-empty-sub">Unfinished posts and Ghost thoughts live here.</p>
          </div>
        ) : (
          filtered.map((d) => (
            <div key={d.id} className="tr-list-card">
              <div className="tr-list-card-meta">
                <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {d.isGhost && <GhostIcon size={13} />}
                  <span>{d.caption || '(Poll / empty draft)'}</span>
                </strong>
                <small>
                  {d.topic ? `${d.topic} · ` : ''}
                  {new Date(d.updatedAtMs).toLocaleString()}
                </small>
              </div>
              <div className="tr-list-actions">
                <button
                  type="button"
                  className="rb-primary-btn"
                  style={{ height: 32, fontSize: 12.5 }}
                  onClick={() => {
                    requestLoadDraft(d);
                    navigate('/create');
                  }}
                >
                  Resume
                </button>
                <button type="button" className="rb-icon-btn" aria-label="Delete draft" onClick={() => deleteDraft(d.id)}>
                  <TrashIcon size={15} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* ======================== /saved ======================== */
export const SavedPage: React.FC = () => {
  const { db, currentUser, createCollection } = useInstagram();
  const [selectedId, setSelectedId] = useState('all');
  const [newName, setNewName] = useState('');

  const posts = useMemo(() => {
    const all = db.posts.filter((p) => p.savedByUserIds.includes(currentUser.id));
    if (selectedId === 'all') return all;
    const col = db.collections.find((c) => c.id === selectedId);
    return col ? all.filter((p) => col.postIds.includes(p.id)) : all;
  }, [db.posts, db.collections, currentUser.id, selectedId]);

  return (
    <div className="rb-page-col">
      <PageHeader title="Saved" backTo={`/@${currentUser.username}`} />
      <div className="hy-pill-strip no-scrollbar hy-collections-strip" style={{ padding: '10px 14px', borderBottom: '1px solid var(--rb-line)' }}>
        <button type="button" className={`hy-filter-pill ${selectedId === 'all' ? 'is-active' : ''}`} onClick={() => setSelectedId('all')}>
          All saved
        </button>
        {db.collections.map((c) => (
          <button key={c.id} type="button" className={`hy-filter-pill ${selectedId === c.id ? 'is-active' : ''}`} onClick={() => setSelectedId(c.id)}>
            {c.name} ({c.postIds.length})
          </button>
        ))}
        <form
          className="hy-new-collection"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newName.trim()) return;
            createCollection(newName.trim());
            setNewName('');
          }}
        >
          <input type="text" placeholder="+ New collection" value={newName} onChange={(e) => setNewName(e.target.value)} />
        </form>
      </div>
      {posts.length === 0 ? (
        <div className="hy-empty">
          <BookmarkIcon size={28} />
          <p className="hy-empty-title">No saved posts</p>
          <p className="hy-empty-sub">Bookmark posts to organize them into collections.</p>
        </div>
      ) : (
        posts.map((p, i) => <PostCard key={p.id} post={p} index={i} />)
      )}
    </div>
  );
};

/* ======================== /likes ======================== */
export const LikesPage: React.FC = () => {
  const { db, currentUser } = useInstagram();
  const { settings } = useSettings();
  const posts = useMemo(
    () =>
      db.posts
        .filter((p) => p.likedByIds.includes(currentUser.id))
        .sort((a, b) => b.timestampMs - a.timestampMs),
    [db.posts, currentUser.id]
  );

  return (
    <div className="rb-page-col">
      <PageHeader title="Your likes" backTo={`/@${currentUser.username}`} />
      {settings.privateLikes && (
        <div className="tr-feed-subbar">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <LockShieldIcon size={13} /> Private likes enabled — visible only to you
          </span>
        </div>
      )}
      {posts.length === 0 ? (
        <div className="hy-empty">
          <HeartIcon size={28} color="currentColor" />
          <p className="hy-empty-title">No liked posts yet</p>
          <p className="hy-empty-sub">Tap the heart on any post to save it here.</p>
        </div>
      ) : (
        posts.map((p, i) => <PostCard key={p.id} post={p} index={i} />)
      )}
    </div>
  );
};

/* ======================== /close-friends ======================== */
export const CloseFriendsPage: React.FC = () => {
  const { db, currentUser, closeFriendIds, toggleCloseFriend } = useInstagram();
  const [search, setSearch] = useState('');

  const list = db.users
    .filter((u) => u.id !== currentUser.id)
    .filter(
      (u) =>
        !search.trim() ||
        u.username.toLowerCase().includes(search.toLowerCase()) ||
        u.fullName.toLowerCase().includes(search.toLowerCase())
    );

  return (
    <div className="rb-page-col">
      <PageHeader title={`Close Friends (${closeFriendIds.length})`} backTo={`/@${currentUser.username}`} />
      <div className="rb-pad">
        <input
          type="search"
          className="ig-input-field"
          placeholder="Search people…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {list.length === 0 ? (
          <small style={{ color: 'var(--rb-ink-2)' }}>No matching accounts.</small>
        ) : (
          list.map((u) => {
            const active = closeFriendIds.includes(u.id);
            return (
              <div key={u.id} className="tr-list-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <img src={u.avatar} alt={u.username} style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover' }} />
                  <div className="tr-list-card-meta">
                    <strong>{u.fullName}</strong>
                    <small>@{u.username}</small>
                  </div>
                </div>
                <button
                  type="button"
                  className={active ? 'rb-primary-btn' : 'rb-ghost-btn'}
                  style={{ height: 32, fontSize: 12.5 }}
                  onClick={() => toggleCloseFriend(u.id)}
                >
                  <StarIcon size={12} filled={active} />
                  {active ? 'Added' : 'Add'}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

/* ======================== /create & /compose/story ======================== */
export const CreatePage: React.FC<{
  initialMode: 'post' | 'story';
  quotedPostId?: string;
  initialSongSlug?: string;
  initialLocation?: string;
}> = ({
  initialMode,
  quotedPostId,
  initialSongSlug,
  initialLocation,
}) => {
  const { db, currentUser, createPost, createStory, setModal, showToast, allHashtags } = useInstagram();
  const { navigate } = useRouter();
  const { pendingDraftToLoad, consumePendingDraft, saveDraft, deleteDraft } = useSettings();

  const [mode, setMode] = useState<'post' | 'story'>(initialMode);
  const [caption, setCaption] = useState(() => pendingDraftToLoad?.caption ?? '');
  const [topic, setTopic] = useState(() => pendingDraftToLoad?.topic ?? '');
  const [location, setLocation] = useState(() => initialLocation ?? '');
  const [showLocationInput, setShowLocationInput] = useState(() => Boolean(initialLocation));
  const [locating, setLocating] = useState(false);
  const [isGhost, setIsGhost] = useState(() => pendingDraftToLoad?.isGhost ?? false);
  const [isCloseFriends, setIsCloseFriends] = useState(false);
  const [stickerText, setStickerText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [showPoll, setShowPoll] = useState(() => Boolean(pendingDraftToLoad && pendingDraftToLoad.pollOptions.length >= 2));
  const [pollOptions, setPollOptions] = useState<string[]>(() =>
    pendingDraftToLoad && pendingDraftToLoad.pollOptions.length >= 2 ? pendingDraftToLoad.pollOptions : ['', '']
  );
  const [draftId, setDraftId] = useState<string | undefined>(() => pendingDraftToLoad?.id);
  const [selectedSong, setSelectedSong] = useState<SongTrack | null>(() =>
    initialSongSlug ? getCachedSongBySlug(initialSongSlug) : null
  );
  const [musicOpen, setMusicOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (pendingDraftToLoad) consumePendingDraft();
  }, [pendingDraftToLoad, consumePendingDraft]);

  const quotedPost = quotedPostId ? db.posts.find((p) => p.id === quotedPostId) : undefined;

  const handleDetectLocation = async () => {
    if (locating) return;
    setShowLocationInput(true);
    setLocating(true);
    try {
      const geo = await detectCurrentLocationName();
      setLocation(geo.displayName);
      showToast(`Location set: ${geo.displayName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not detect location.');
    } finally {
      setLocating(false);
    }
  };

  const MAX_POST_PHOTOS = 7;

  const pickFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const remaining = mode === 'story' ? 1 : Math.max(0, MAX_POST_PHOTOS - photos.length);
    const files = Array.from(e.target.files ?? []).slice(0, remaining);
    e.target.value = '';
    if (files.length === 0) return;
    setUploading(true);
    try {
      const purpose = mode === 'story' ? 'story' : files.length + photos.length > 1 ? 'carousel' : 'post';
      const uploaded = await Promise.all(files.map((f) => uploadMediaFile(f, purpose)));
      setPhotos((prev) =>
        mode === 'story'
          ? [uploaded[0].url]
          : [...prev, ...uploaded.map((u) => u.url)].slice(0, MAX_POST_PHOTOS)
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not attach image.');
    } finally {
      setUploading(false);
    }
  };

  const canPublish =
    !posting &&
    !uploading &&
    (mode === 'story'
      ? photos.length > 0
      : caption.trim().length > 0 ||
        photos.length > 0 ||
        Boolean(selectedSong) ||
        Boolean(quotedPost) ||
        (showPoll && pollOptions.filter((o) => o.trim()).length >= 2));

  const publish = async () => {
    if (!canPublish) return;
    setPosting(true);
    try {
      if (mode === 'story') {
        const cleanLoc = location.trim();
        await createStory({
          mediaSrc: photos[0],
          caption: attachSongToCaption(caption.trim(), selectedSong, 300),
          stickerText: cleanLoc ? `📍 ${cleanLoc.slice(0, 76)}` : stickerText.trim(),
          filter: 'normal',
          isCloseFriends,
        });
        navigate('/');
      } else {
        const finalTopic = isGhost ? 'Ghost' : topic.trim();
        await createPost({
          kind: photos.length > 1 ? 'carousel' : photos.length === 0 ? 'thread' : 'post',
          images: photos,
          aspect: '4/5',
          filter: 'normal',
          brightness: 1,
          contrast: 1,
          saturate: 1,
          caption: attachSongToCaption(caption, selectedSong, 2200),
          topic: finalTopic,
          location: location.trim(),
          category: finalTopic || 'General',
          quotedPostId: quotedPost?.id,
          pollOptions: showPoll ? pollOptions.filter((o) => o.trim()) : undefined,
          commentsDisabled: false,
        });
        if (draftId) deleteDraft(draftId);
        navigate(isGhost ? '/ghost' : '/');
      }
    } catch {
      // handled with toast
    } finally {
      setPosting(false);
    }
  };

  const maxChars = mode === 'story' ? 300 : 2200;
  const charsLeft = maxChars - caption.length;
  const charPct = Math.min(100, (caption.length / maxChars) * 100);

  return (
    <div className="rb-page-col rb-compose-page tr-studio-page">
      <PageHeader
        title={mode === 'story' ? 'New story' : isGhost ? 'New Ghost post' : 'Studio'}
        backTo="/"
        right={
          <button
            type="button"
            className="tr-studio-cam-pill"
            onClick={() => setModal({ type: 'create', initialMode: mode, quotedPostId })}
          >
            <CameraIcon size={15} />
            <span>Camera</span>
          </button>
        }
      />

      {/* Clean segmented Post / Story switch */}
      <div className="tr-studio-tabs-wrap">
        <div className="tr-studio-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'post'}
            className={`tr-studio-tab ${mode === 'post' ? 'is-active' : ''}`}
            onClick={() => setMode('post')}
          >
            Post
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'story'}
            className={`tr-studio-tab ${mode === 'story' ? 'is-active' : ''}`}
            onClick={() => setMode('story')}
          >
            Story
          </button>
        </div>
      </div>

      <div className="tr-studio-body">
        {mode === 'story' && photos[0] && (
          <div className="tr-studio-story-preview">
            <img src={photos[0]} alt="Story preview" />
            <div className="tr-studio-story-preview-top">
              <img src={currentUser.avatar} alt="" />
              <div>
                <strong>{currentUser.username}</strong>
                {selectedSong && (
                  <small>♫ {selectedSong.artist} · {selectedSong.title}</small>
                )}
              </div>
              <button
                type="button"
                aria-label="Remove story media"
                onClick={() => setPhotos([])}
              >
                <CloseIcon size={14} />
              </button>
            </div>
            {(location.trim() || stickerText.trim()) && (
              <span className="tr-studio-story-sticker">
                {location.trim() ? `📍 ${location.trim()}` : stickerText.trim()}
              </span>
            )}
            {caption.trim() && (
              <p className="tr-studio-story-cap">{caption.trim()}</p>
            )}
          </div>
        )}

        <div className="tr-studio-card">
          <img src={currentUser.avatar} alt={currentUser.username} className="tr-studio-avatar" />
          <div className="tr-studio-main">
            <div className="tr-studio-author-row">
              <strong>{currentUser.username}</strong>
              {mode === 'post' && (
                <input
                  type="text"
                  className="tr-studio-topic-input"
                  placeholder="› Add topic"
                  value={isGhost ? 'Ghost' : topic}
                  disabled={isGhost}
                  maxLength={32}
                  onChange={(e) => setTopic(e.target.value)}
                />
              )}
              {mode === 'post' && photos.length > 0 && (
                <span className="tr-studio-photo-count">
                  {photos.length} / {MAX_POST_PHOTOS}
                </span>
              )}
            </div>

            <SmartAutocomplete value={caption} onSelect={setCaption} users={db.users} hashtags={allHashtags} position="below" />
            <textarea
              className="rb-compose-textarea tr-studio-textarea"
              maxLength={maxChars}
              placeholder={mode === 'story' ? 'Add a caption to your story…' : isGhost ? 'Share a 24h disappearing thought…' : "What's new?"}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              autoFocus
            />

            {selectedSong && (
              <SongPill song={selectedSong} onRemove={() => setSelectedSong(null)} />
            )}

            {location && (
              <div className="tr-loc-draft-pill">
                <MapPinIcon size={13} />
                <span>{location}</span>
                <button
                  type="button"
                  aria-label="Remove location"
                  onClick={() => setLocation('')}
                >
                  ×
                </button>
              </div>
            )}

            {mode === 'post' && photos.length > 0 && (
              <div className="tr-studio-media-strip">
                {photos.map((src, idx) => (
                  <div key={`${idx}-${src.slice(-10)}`} className="tr-studio-media-card">
                    <img src={src} alt={`Attachment ${idx + 1}`} />
                    <span className="tr-studio-media-idx">{idx + 1}</span>
                    <button
                      type="button"
                      aria-label="Remove"
                      onClick={() => setPhotos((p) => p.filter((_, i) => i !== idx))}
                    >
                      <CloseIcon size={12} />
                    </button>
                  </div>
                ))}
                {photos.length < MAX_POST_PHOTOS && (
                  <button
                    type="button"
                    className="tr-studio-media-add"
                    aria-label="Add another photo"
                    onClick={() => fileRef.current?.click()}
                  >
                    <span>+</span>
                    <small>{MAX_POST_PHOTOS - photos.length} left</small>
                  </button>
                )}
              </div>
            )}

            {mode === 'story' && photos.length === 0 && (
              <button
                type="button"
                className="tr-studio-story-drop"
                onClick={() => fileRef.current?.click()}
              >
                <GalleryIcon size={24} />
                <strong>{uploading ? 'Uploading…' : 'Choose a photo or GIF for your story'}</strong>
                <small>Or tap Camera above to snap live</small>
              </button>
            )}

            {(showLocationInput || mode === 'post') && (
              <div className="tr-loc-input-row">
                <input
                  type="text"
                  className="tr-studio-field"
                  placeholder={locating ? 'Detecting location…' : 'Location (optional)'}
                  maxLength={76}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
                <button
                  type="button"
                  className="tr-studio-detect-btn"
                  disabled={locating}
                  onClick={() => void handleDetectLocation()}
                >
                  <MapPinIcon size={14} /> {locating ? 'Finding…' : 'Detect'}
                </button>
              </div>
            )}

            {mode === 'story' && (
              <div className="tr-studio-story-opts">
                <input
                  type="text"
                  className="tr-studio-field"
                  placeholder={location.trim() ? 'Location badge will appear on story' : 'Optional sticker text (e.g. Weekend vibes)'}
                  value={stickerText}
                  disabled={Boolean(location.trim())}
                  maxLength={60}
                  onChange={(e) => setStickerText(e.target.value)}
                />
                <label className="tr-studio-cf-toggle">
                  <input type="checkbox" checked={isCloseFriends} onChange={(e) => setIsCloseFriends(e.target.checked)} />
                  <StarIcon size={14} filled={isCloseFriends} />
                  <span>Close Friends only</span>
                </label>
              </div>
            )}

            {mode === 'post' && showPoll && (
              <div className="hy-composer-poll">
                {pollOptions.map((opt, idx) => (
                  <input
                    key={idx}
                    type="text"
                    className="tr-studio-field"
                    maxLength={60}
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) => setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                  />
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                  {pollOptions.length < 4 ? (
                    <button type="button" className="hy-link-btn" onClick={() => setPollOptions((p) => [...p, ''])}>+ Add option</button>
                  ) : <span />}
                  <button type="button" className="hy-muted-btn" onClick={() => { setShowPoll(false); setPollOptions(['', '']); }}>
                    Remove poll
                  </button>
                </div>
              </div>
            )}

            {quotedPost && (
              <div className="hy-quote-card">
                <small style={{ color: 'var(--rb-ink-2)' }}>Quoting {isGhostPost(quotedPost) ? `Ghost (${formatGhostRemaining(quotedPost.timestampMs)})` : 'post'}</small>
                <p className="hy-quote-text">{extractSongFromCaption(quotedPost.caption).text.slice(0, 180)}</p>
              </div>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple={mode === 'post'}
              style={{ display: 'none' }}
              onChange={(e) => void pickFiles(e)}
            />

            <div className="tr-studio-toolbar">
              <button
                type="button"
                className="tr-studio-tool-btn"
                aria-label={uploading ? 'Uploading photo' : 'Attach photos (up to 7)'}
                title="Photos (max 7)"
                disabled={mode === 'post' && photos.length >= MAX_POST_PHOTOS}
                onClick={() => fileRef.current?.click()}
              >
                <GalleryIcon size={19} />
              </button>
              <button
                type="button"
                className="tr-studio-tool-btn"
                aria-label="Open camera"
                title="Camera"
                onClick={() => setModal({ type: 'create', initialMode: mode, quotedPostId })}
              >
                <CameraIcon size={19} />
              </button>
              <button
                type="button"
                className="tr-studio-tool-btn"
                aria-label="Add GIF"
                title="GIF"
                disabled={mode === 'post' && photos.length >= MAX_POST_PHOTOS}
                onClick={() => setGifOpen(true)}
              >
                <GifBadgeIcon size={20} />
              </button>
              <button
                type="button"
                className={`tr-studio-tool-btn ${selectedSong ? 'is-active' : ''}`}
                aria-label="Add song"
                title="Add song"
                onClick={() => setMusicOpen(true)}
              >
                <MusicNoteIcon size={19} />
              </button>
              <button
                type="button"
                className={`tr-studio-tool-btn ${location || locating ? 'is-active' : ''}`}
                aria-label="Detect current location"
                title="Location"
                onClick={() => void handleDetectLocation()}
              >
                <MapPinIcon size={19} />
              </button>
              {mode === 'post' && (
                <>
                  <button
                    type="button"
                    className={`tr-studio-tool-btn ${showPoll ? 'is-active' : ''}`}
                    aria-label="Create poll"
                    title="Poll"
                    onClick={() => setShowPoll((v) => !v)}
                  >
                    <PollIcon size={19} />
                  </button>
                  <button
                    type="button"
                    className={`tr-studio-tool-btn ${isGhost ? 'is-active' : ''}`}
                    aria-label="Toggle 24h Ghost post"
                    title="Ghost 24h"
                    onClick={() => setIsGhost((v) => !v)}
                  >
                    <GhostIcon size={18} />
                  </button>
                  <button
                    type="button"
                    className="tr-composer-chip"
                    onClick={() => setCaption((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}||spoiler||`)}
                  >
                    || Spoiler
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="tr-studio-foot">
        <div className="tr-studio-foot-left">
          {mode === 'post' && (
            <button
              type="button"
              className="tr-studio-draft-btn"
              disabled={!caption.trim() && pollOptions.every((o) => !o.trim())}
              onClick={() => {
                const saved = saveDraft({ caption, topic, isGhost, pollOptions: showPoll ? pollOptions : [] }, draftId);
                setDraftId(saved.id);
                navigate('/drafts');
              }}
            >
              <DraftsIcon size={14} /> Draft
            </button>
          )}
          <span
            className={`tr-studio-char-ring ${charsLeft < 40 ? 'is-low' : ''}`}
            style={{ background: `conic-gradient(currentColor ${charPct}%, rgba(128,128,128,0.22) 0)` }}
            title={`${charsLeft} characters left`}
          >
            <span>{charsLeft < 100 ? charsLeft : ''}</span>
          </span>
        </div>
        <button type="button" className="tr-studio-publish-btn" disabled={!canPublish} onClick={() => void publish()}>
          {posting ? 'Publishing…' : mode === 'story' ? 'Share story' : isGhost ? 'Post Ghost' : 'Post'}
        </button>
      </div>

      <MusicPickerModal
        open={musicOpen}
        onClose={() => setMusicOpen(false)}
        onSelect={setSelectedSong}
      />
      <GifPickerModal
        open={gifOpen}
        onClose={() => setGifOpen(false)}
        onSelect={(gifUrl) => {
          setPhotos((prev) =>
            mode === 'story' ? [gifUrl] : [...prev, gifUrl].slice(0, MAX_POST_PHOTOS)
          );
        }}
      />
    </div>
  );
};

/* ======================== /@:username/edit ======================== */
export const EditProfilePage: React.FC = () => {
  const { currentUser, updateProfile, showToast } = useInstagram();
  const { navigate } = useRouter();
  const { settings, updateSettings } = useSettings();

  const [fullName, setFullName] = useState(currentUser.fullName);
  const [username, setUsername] = useState(currentUser.username);
  const [bio, setBio] = useState(currentUser.bio);
  const [category, setCategory] = useState(currentUser.category ?? '');
  const [website, setWebsite] = useState(currentUser.website ?? '');
  const [featuredLabel, setFeaturedLabel] = useState(settings.featuredLinkLabel);
  const [featuredUrl, setFeaturedUrl] = useState(settings.featuredLinkUrl);
  const [interestDraft, setInterestDraft] = useState('');
  const [showInterestsEditor, setShowInterestsEditor] = useState(false);
  const [showFeaturedEditor, setShowFeaturedEditor] = useState(false);
  const [avatar, setAvatar] = useState(currentUser.avatar);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadMediaFile(file, 'avatar');
      setAvatar(res.url);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update photo.');
    } finally {
      setUploading(false);
    }
  };

  const addInterest = () => {
    const clean = interestDraft.trim().slice(0, 24);
    if (!clean) return;
    if (!settings.profileInterests.includes(clean)) {
      updateSettings({
        profileInterests: [...settings.profileInterests, clean].slice(0, 8),
      });
    }
    setInterestDraft('');
  };

  const removeInterest = (item: string) => {
    updateSettings({
      profileInterests: settings.profileInterests.filter((v) => v !== item),
    });
  };

  const handleSave = async () => {
    if (saving || uploading) return;
    setSaving(true);
    try {
      updateSettings({
        featuredLinkLabel: featuredLabel.trim().slice(0, 40),
        featuredLinkUrl: featuredUrl.trim().slice(0, 160),
      });
      await updateProfile({ fullName, username, bio, category, website, avatar });
      navigate(`/@${username.trim().toLowerCase() || currentUser.username}`);
    } catch {
      // toast handles errors
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rb-page-col tr-edit-page">
      <header className="tr-edit-head">
        <button
          type="button"
          className="rb-icon-btn"
          aria-label="Close"
          onClick={() => navigate(`/@${currentUser.username}`)}
        >
          <CloseIcon size={21} />
        </button>
        <h1>Edit profile</h1>
        <button
          type="button"
          className="tr-edit-done"
          disabled={saving || uploading}
          onClick={() => void handleSave()}
        >
          {saving ? 'Saving…' : 'Done'}
        </button>
      </header>

      <div className="tr-edit-wrap">
        <div className="tr-edit-card">
          {/* Name + Avatar Row */}
          <div className="tr-edit-row tr-edit-row--name">
            <div className="tr-edit-field">
              <label htmlFor="edit-name">Name</label>
              <input
                id="edit-name"
                type="text"
                value={fullName}
                maxLength={80}
                placeholder="Your name"
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => void pickAvatar(e)} />
            <button
              type="button"
              className="tr-edit-avatar-btn"
              aria-label="Change profile photo"
              title="Tap to change photo"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
            >
              <img src={avatar} alt={username} />
              {uploading && <span className="tr-edit-avatar-busy">…</span>}
            </button>
          </div>

          {/* Username Row */}
          <div className="tr-edit-row">
            <div className="tr-edit-field">
              <label htmlFor="edit-username">Username</label>
              <input
                id="edit-username"
                type="text"
                value={username}
                maxLength={30}
                placeholder="username"
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))}
              />
            </div>
          </div>

          {/* Bio Row */}
          <div className="tr-edit-row">
            <div className="tr-edit-field">
              <label htmlFor="edit-bio">Bio</label>
              <textarea
                id="edit-bio"
                rows={2}
                value={bio}
                maxLength={300}
                placeholder="+ Write bio"
                onChange={(e) => setBio(e.target.value)}
              />
            </div>
          </div>

          {/* Interests Row */}
          <div className="tr-edit-row">
            <div className="tr-edit-field" style={{ width: '100%' }}>
              <label>Interests</label>
              {settings.profileInterests.length > 0 && (
                <div className="tr-chip-row" style={{ marginBottom: showInterestsEditor ? 8 : 2 }}>
                  {settings.profileInterests.map((item) => (
                    <span key={item} className="tr-chip">
                      {item}
                      <button type="button" aria-label={`Remove ${item}`} onClick={() => removeInterest(item)}>
                        <CloseIcon size={10} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {showInterestsEditor ? (
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <input
                    type="text"
                    value={interestDraft}
                    maxLength={24}
                    placeholder="e.g. Design, Music, Tech"
                    onChange={(e) => setInterestDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addInterest();
                      }
                    }}
                    autoFocus
                  />
                  <button type="button" className="tr-seg-btn" onClick={addInterest}>
                    Add
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="tr-edit-link-trigger"
                  onClick={() => setShowInterestsEditor(true)}
                >
                  + Add interests
                </button>
              )}
            </div>
          </div>

          {/* Links Row */}
          <button
            type="button"
            className="tr-edit-row tr-edit-row--nav"
            onClick={() => navigate('/settings/links')}
          >
            <div className="tr-edit-field">
              <label>Links</label>
              <span className="tr-edit-nav-val">
                {website ? website.replace(/^https?:\/\//i, '') : settings.profileLinks.length > 0 ? `${settings.profileLinks.length} links` : 'Add links'}
              </span>
            </div>
            <span className="tr-edit-chevron">
              {settings.profileLinks.length} &rsaquo;
            </span>
          </button>

          {/* Featured / Category Row */}
          <div className="tr-edit-row">
            <div className="tr-edit-field" style={{ width: '100%' }}>
              <label>Featured</label>
              {showFeaturedEditor ? (
                <div style={{ display: 'grid', gap: 6, marginTop: 4 }}>
                  <input
                    type="text"
                    value={category}
                    maxLength={50}
                    placeholder="Role or badge (e.g. Creator, Developer)"
                    onChange={(e) => setCategory(e.target.value)}
                  />
                  <input
                    type="text"
                    value={featuredLabel}
                    maxLength={40}
                    placeholder="Newsletter / podcast label (optional)"
                    onChange={(e) => setFeaturedLabel(e.target.value)}
                  />
                  <input
                    type="text"
                    value={featuredUrl}
                    maxLength={160}
                    placeholder="https://featured-link…"
                    onChange={(e) => setFeaturedUrl(e.target.value)}
                  />
                  <input
                    type="text"
                    value={website}
                    maxLength={120}
                    placeholder="Primary website (https://…)"
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  className="tr-edit-link-trigger"
                  onClick={() => setShowFeaturedEditor(true)}
                >
                  {featuredLabel || category ? `${category || featuredLabel} · Edit` : '+ Link your podcast, newsletter or role'}
                </button>
              )}
            </div>
          </div>

          {/* Show Feed badge Toggle */}
          <div className="tr-edit-row tr-edit-row--toggle">
            <div className="tr-edit-field">
              <strong className="tr-edit-strong">Show Feed badge</strong>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showFeedBadge}
              aria-label="Show Feed badge"
              className="tr-switch"
              onClick={() => updateSettings({ showFeedBadge: !settings.showFeedBadge })}
            />
          </div>

          {/* Show recent views Toggle */}
          <div className="tr-edit-row tr-edit-row--toggle">
            <div className="tr-edit-field">
              <strong className="tr-edit-strong">Show recent views</strong>
              <small>Visible on your profile when you reach 1K+ recent views.</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.showRecentViews}
              aria-label="Show recent views"
              className="tr-switch"
              onClick={() => updateSettings({ showRecentViews: !settings.showRecentViews })}
            />
          </div>

          {/* Profile Privacy Row */}
          <button
            type="button"
            className="tr-edit-row tr-edit-row--nav"
            onClick={() => navigate('/settings/privacy')}
          >
            <div className="tr-edit-field">
              <strong className="tr-edit-strong">Profile privacy</strong>
              <small>
                If you switch to private, only approved followers can see your threads and replies.
              </small>
            </div>
            <span className="tr-edit-chevron">
              {settings.privateProfile ? 'Private' : 'Public'} &rsaquo;
            </span>
          </button>
        </div>

        <button
          type="button"
          className="tr-list-card"
          style={{ width: '100%', cursor: 'pointer', textAlign: 'left', marginTop: 12 }}
          onClick={() => navigate('/settings/links')}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600 }}>
            <LinkChainIcon size={15} /> Manage bio links ({settings.profileLinks.length}/4)
          </span>
          <small style={{ color: 'var(--rb-ink-2)' }}>&rsaquo;</small>
        </button>
      </div>
    </div>
  );
};

import React, { useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { useSettings } from '../context/SettingsContext';
import { formatCompactNumber } from '../services/instagramApi';
import { uploadMediaFile } from '../services/mediaStorage';
import {
  BookmarkIcon,
  ChartIcon,
  CloseIcon,
  DraftsIcon,
  GhostIcon,
  HeartIcon,
  LinkChainIcon,
  LockShieldIcon,
  StarIcon,
  TrashIcon,
  VerifiedBadge,
} from './Icons';
import { NewFeedComposer } from './NewFeedComposer';
import { StoryComposePage } from './StoryComposePage';
import { PageHeader } from './NavigationShell';
import { PostCard } from './PostCard';
import { RichText } from './RichText';
import { SmartAutocomplete } from './SmartAutocomplete';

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
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13.5, flexWrap: 'wrap' }}>
                    <strong
                      style={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/@${commenter.username}`)}
                    >
                      {commenter.fullName}
                    </strong>
                    {commenter.verified && <VerifiedBadge size={12} />}
                    <span style={{ color: 'var(--rb-ink-2)', fontSize: 12 }}>@{commenter.username}</span>
                    <span style={{ color: 'var(--rb-ink-2)', fontSize: 12 }}>· {c.createdAt}</span>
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

/* ======================== /create (New Feed ONLY) & /compose/story (Profile Story) ======================== */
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
  if (initialMode === 'story') {
    return (
      <StoryComposePage
        initialSongSlug={initialSongSlug}
        initialLocation={initialLocation}
      />
    );
  }
  return (
    <NewFeedComposer
      quotedPostId={quotedPostId}
      initialSongSlug={initialSongSlug}
      initialLocation={initialLocation}
    />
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

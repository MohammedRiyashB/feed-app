import React, { useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { uploadMediaFile } from '../services/mediaStorage';
import {
  CloseIcon,
  GalleryIcon,
  PollIcon,
  SearchIcon,
  VerifiedBadge,
} from './Icons';
import { PostCard } from './PostCard';
import { StoriesTray } from './StoriesTray';

type FeedTab = 'for_you' | 'following';

export const HomeFeed: React.FC = () => {
  const {
    db,
    currentUser,
    isFollowing,
    toggleFollow,
    openProfile,
    openExploreTag,
    createPost,
    setRoute,
    setModal,
    showToast,
  } = useInstagram();

  const [tab, setTab] = useState<FeedTab>('for_you');

  // Inline X / Threads "What's new?" Quick Composer
  const [composerText, setComposerText] = useState('');
  const [composerTopic, setComposerTopic] = useState('');
  const [showTopicInput, setShowTopicInput] = useState(false);
  const [composerPhotos, setComposerPhotos] = useState<string[]>([]);
  const [showPoll, setShowPoll] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [posting, setPosting] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [railSearch, setRailSearch] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Merge user posts + reposts into a clean chronological hybrid stream
  const feedItems = useMemo(() => {
    const items: { key: string; post: (typeof db.posts)[number]; repostedByName?: string; sortMs: number }[] = [];
    for (const p of db.posts) {
      if (tab === 'following') {
        const isAuthorFollowed = p.userId === currentUser.id || currentUser.followingIds.includes(p.userId);
        const reposter = p.repostedByIds.find(
          (id) => id === currentUser.id || currentUser.followingIds.includes(id)
        );
        if (!isAuthorFollowed && !reposter) continue;
        const reposterUser =
          reposter && reposter !== p.userId
            ? db.users.find((u) => u.id === reposter)
            : undefined;
        items.push({
          key: p.id,
          post: p,
          repostedByName:
            reposterUser && !isAuthorFollowed
              ? reposterUser.id === currentUser.id
                ? 'You'
                : reposterUser.fullName
              : undefined,
          sortMs: p.timestampMs,
        });
      } else {
        items.push({ key: p.id, post: p, sortMs: p.timestampMs });
      }
    }
    return items.sort((a, b) => b.sortMs - a.sortMs);
  }, [db.posts, db.users, currentUser, tab]);

  // Real trending topics & hashtags derived strictly from live Firestore posts
  const trendingTopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of db.posts) {
      if (p.topic) {
        const key = p.topic.trim();
        if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      const tags = p.caption.match(/#[a-zA-Z0-9_]+/g) ?? [];
      for (const t of tags) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, count]) => ({ label, count }));
  }, [db.posts]);

  const whoToFollow = useMemo(
    () =>
      db.users
        .filter((u) => u.id !== currentUser.id)
        .sort((a, b) => Number(isFollowing(a.id)) - Number(isFollowing(b.id)))
        .slice(0, 4),
    [db.users, currentUser.id, isFollowing]
  );

  const handleQuickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 4 - composerPhotos.length);
    e.target.value = '';
    if (files.length === 0) return;
    setUploadingImg(true);
    try {
      const purpose = files.length + composerPhotos.length > 1 ? 'carousel' : 'post';
      const uploaded = await Promise.all(files.map((f) => uploadMediaFile(f, purpose)));
      setComposerPhotos((prev) => [...prev, ...uploaded.map((u) => u.url)].slice(0, 4));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not attach photo.');
    } finally {
      setUploadingImg(false);
    }
  };

  const canPost =
    !posting &&
    !uploadingImg &&
    (composerText.trim().length > 0 ||
      composerPhotos.length > 0 ||
      (showPoll && pollOptions.filter((o) => o.trim()).length >= 2));

  const handleQuickPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPost) return;
    setPosting(true);
    try {
      await createPost({
        kind: composerPhotos.length > 1 ? 'carousel' : composerPhotos.length === 0 ? 'thread' : 'post',
        images: composerPhotos,
        aspect: '4/5',
        filter: 'normal',
        brightness: 1,
        contrast: 1,
        saturate: 1,
        caption: composerText,
        topic: composerTopic,
        location: '',
        category: composerTopic || 'General',
        pollOptions: showPoll ? pollOptions.filter((o) => o.trim()) : undefined,
        commentsDisabled: false,
      });
      setComposerText('');
      setComposerTopic('');
      setShowTopicInput(false);
      setComposerPhotos([]);
      setShowPoll(false);
      setPollOptions(['', '']);
    } catch {
      // toast shown by createPost
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="hy-home-grid">
      <div className="hy-feed-column">
        <h1 className="sr-only">Feed Home</h1>

        {/* Sticky X-style Tabs: For you | Following */}
        <div className="hy-feed-tabs" role="tablist" aria-label="Home timeline">
          <button
            id="feed-tab-for-you"
            type="button"
            role="tab"
            aria-selected={tab === 'for_you'}
            className={`hy-feed-tab ${tab === 'for_you' ? 'is-active' : ''}`}
            onClick={() => setTab('for_you')}
          >
            <span>For you</span>
          </button>
          <button
            id="feed-tab-following"
            type="button"
            role="tab"
            aria-selected={tab === 'following'}
            className={`hy-feed-tab ${tab === 'following' ? 'is-active' : ''}`}
            onClick={() => setTab('following')}
          >
            <span>Following</span>
          </button>
        </div>

        {/* Instagram 24h Stories Ring Tray */}
        <StoriesTray />

        {/* Inline Threads/X "What's new?" Quick Composer */}
        <form className="hy-inline-composer" onSubmit={(e) => void handleQuickPost(e)}>
          <button
            type="button"
            className="hy-composer-avatar"
            onClick={() => openProfile(currentUser.id)}
          >
            <img src={currentUser.avatar} alt={currentUser.username} />
          </button>

          <div className="hy-composer-main">
            <div className="hy-composer-head">
              <strong>{currentUser.username}</strong>
              {showTopicInput ? (
                <input
                  type="text"
                  maxLength={32}
                  className="hy-topic-input"
                  placeholder="Add topic (e.g. Tech)"
                  value={composerTopic}
                  onChange={(e) => setComposerTopic(e.target.value)}
                />
              ) : (
                <button
                  type="button"
                  className="hy-topic-add-btn"
                  onClick={() => setShowTopicInput(true)}
                >
                  › Add topic
                </button>
              )}
            </div>

            <textarea
              id="inline-composer-input"
              rows={composerText.length > 90 ? 3 : 1}
              maxLength={2200}
              className="hy-composer-textarea"
              placeholder="What's new?"
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
            />

            {composerPhotos.length > 0 && (
              <div className="hy-composer-media-row">
                {composerPhotos.map((src, i) => (
                  <div key={`${i}-${src.slice(-10)}`} className="hy-composer-media-chip">
                    <img src={src} alt={`Attachment ${i + 1}`} />
                    <button
                      type="button"
                      aria-label="Remove attachment"
                      onClick={() => setComposerPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      <CloseIcon size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showPoll && (
              <div className="hy-composer-poll">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="hy-composer-poll-row">
                    <input
                      type="text"
                      maxLength={60}
                      placeholder={`Option ${idx + 1}`}
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) =>
                          prev.map((v, i) => (i === idx ? e.target.value : v))
                        )
                      }
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        aria-label="Remove option"
                        onClick={() =>
                          setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <CloseIcon size={14} />
                      </button>
                    )}
                  </div>
                ))}
                <div className="hy-composer-poll-foot">
                  {pollOptions.length < 4 && (
                    <button
                      type="button"
                      className="ig-link-blue"
                      style={{ fontSize: 12 }}
                      onClick={() => setPollOptions((prev) => [...prev, ''])}
                    >
                      + Add option
                    </button>
                  )}
                  <button
                    type="button"
                    style={{ fontSize: 12, color: 'var(--ig-text-secondary)' }}
                    onClick={() => {
                      setShowPoll(false);
                      setPollOptions(['', '']);
                    }}
                  >
                    Remove poll
                  </button>
                </div>
              </div>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => void handleQuickPhoto(e)}
              style={{ display: 'none' }}
            />

            <div className="hy-composer-toolbar">
              <div className="hy-composer-icons">
                <button
                  type="button"
                  className="hy-tool-icon"
                  aria-label="Attach photos"
                  disabled={uploadingImg || composerPhotos.length >= 4}
                  onClick={() => fileRef.current?.click()}
                >
                  <GalleryIcon size={19} />
                </button>
                <button
                  type="button"
                  className={`hy-tool-icon ${showPoll ? 'is-active' : ''}`}
                  aria-label="Create poll"
                  onClick={() => setShowPoll((v) => !v)}
                >
                  <PollIcon size={19} />
                </button>
                <button
                  type="button"
                  className="hy-tool-text"
                  onClick={() => setModal({ type: 'create', initialMode: 'post' })}
                >
                  Studio
                </button>
              </div>

              <button
                id="inline-composer-submit"
                type="submit"
                className="hy-post-btn"
                disabled={!canPost}
              >
                {posting ? 'Posting...' : uploadingImg ? 'Loading...' : 'Post'}
              </button>
            </div>
          </div>
        </form>

        {/* Hybrid Timeline Stream */}
        <div className="hy-stream">
          {feedItems.length === 0 ? (
            <div className="hy-empty-inline">
              <p className="hy-empty-title">
                {tab === 'for_you' ? 'Start the conversation' : 'No posts from Following yet'}
              </p>
              <p className="hy-empty-sub">
                {tab === 'for_you'
                  ? 'Share a thought, poll, photo, or story above — live posts from everyone on Feed appear here.'
                  : 'Follow people on Feed or switch back to For you.'}
              </p>
              <button
                type="button"
                className="hy-follow-pill"
                onClick={() =>
                  tab === 'for_you'
                    ? document.getElementById('inline-composer-input')?.focus()
                    : setTab('for_you')
                }
              >
                {tab === 'for_you' ? 'Write first post' : 'View For you'}
              </button>
            </div>
          ) : (
            feedItems.map((item) => (
              <PostCard
                key={item.key}
                post={item.post}
                repostedByName={item.repostedByName}
              />
            ))
          )}
        </div>
      </div>

      {/* Desktop X-style Right Rail: Search, Trending, Who to follow */}
      <aside className="hy-right-rail" aria-label="Search and suggestions">
        <form
          className="hy-rail-search"
          onSubmit={(e) => {
            e.preventDefault();
            if (railSearch.trim()) openExploreTag(railSearch.trim());
            else setRoute('explore');
          }}
        >
          <SearchIcon size={16} />
          <input
            type="text"
            placeholder="Search Feed"
            value={railSearch}
            onChange={(e) => setRailSearch(e.target.value)}
          />
        </form>

        <section className="hy-rail-card">
          <h3>What’s happening</h3>
          {trendingTopics.length === 0 ? (
            <p className="hy-rail-empty">Topics and #hashtags from live posts will trend here.</p>
          ) : (
            trendingTopics.map((t) => (
              <button
                key={t.label}
                type="button"
                className="hy-trend-row"
                onClick={() => openExploreTag(t.label)}
              >
                <span className="hy-trend-meta">Trending on Feed</span>
                <strong>{t.label}</strong>
                <span className="hy-trend-meta">
                  {t.count} {t.count === 1 ? 'post' : 'posts'}
                </span>
              </button>
            ))
          )}
        </section>

        <section className="hy-rail-card">
          <div className="hy-rail-card-head">
            <h3>Who to follow</h3>
            {whoToFollow.length > 0 && (
              <button type="button" className="ig-link-blue" onClick={() => setModal({ type: 'suggestions' })}>
                See all
              </button>
            )}
          </div>
          {whoToFollow.length === 0 ? (
            <p className="hy-rail-empty">Invite friends to feedmedia.web.app to connect live.</p>
          ) : (
            whoToFollow.map((u) => {
              const following = isFollowing(u.id);
              return (
                <div key={u.id} className="hy-who-row">
                  <button type="button" className="hy-who-user" onClick={() => openProfile(u.id)}>
                    <img src={u.avatar} alt={u.username} />
                    <div>
                      <div className="hy-who-name">
                        <span>{u.fullName}</span>
                        {u.verified && <VerifiedBadge size={12} />}
                      </div>
                      <small>@{u.username}</small>
                    </div>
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
            })
          )}
        </section>

        <footer className="hy-rail-footer">
          About · Help · Privacy · Terms
          <div>© 2026 Feed</div>
        </footer>
      </aside>
    </div>
  );
};

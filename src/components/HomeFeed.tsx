import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FEED_REFRESH_DONE_EVENT,
  FEED_REFRESH_EVENT,
  FeedAnimatedMark,
  getPageScrollTop,
  triggerFeedRefresh,
} from './FeedBrandMotion';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import {
  isGhostExpired,
  isGhostPost,
  matchesCustomFeed,
  useSettings,
} from '../context/SettingsContext';
import { uploadMediaFile } from '../services/mediaStorage';
import {
  ChartIcon,
  CloseIcon,
  DraftsIcon,
  GalleryIcon,
  GhostIcon,
  MusicNoteIcon,
  PlusIcon,
  PollIcon,
  SearchIcon,
  SettingsGearIcon,
  VerifiedBadge,
} from './Icons';
import { MusicPickerModal } from './MusicPickerModal';
import { PostCard } from './PostCard';
import { SongPill } from './SongPill';
import { attachSongToCaption, type SongTrack } from '../services/musicService';
import { StoriesTray } from './StoriesTray';

export const HomeFeed: React.FC = () => {
  const {
    db,
    currentUser,
    getUser,
    isFollowing,
    toggleFollow,
    openProfile,
    openExploreTag,
    createPost,
    setRoute,
    setModal,
    showToast,
  } = useInstagram();
  const { parsed, navigate } = useRouter();
  const {
    settings,
    updateSettings,
    setThreadsModal,
    pendingDraftToLoad,
    consumePendingDraft,
    saveDraft,
    deleteDraft,
    isPostHiddenForMe,
    todaySeconds,
  } = useSettings();

  const urlTab = parsed.page === 'home' ? parsed.tab : settings.defaultFeed || 'for_you';
  const [feedTab, setFeedTabState] = useState<string>(() => urlTab);
  const setFeedTab = (tab: string) => {
    setFeedTabState(tab);
    if (tab === 'for_you') navigate('/');
    else if (tab === 'following') navigate('/following');
    else if (tab === 'ghost') navigate('/ghost');
    else navigate(`/feed/${tab}`);
  };
  useEffect(() => {
    if (parsed.page === 'home' && parsed.tab !== feedTab) {
      setFeedTabState(parsed.tab);
    }
  }, [parsed, feedTab]);

  // Expandable Threads / X inline "What's new?" composer
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [composerText, setComposerText] = useState('');
  const [composerTopic, setComposerTopic] = useState('');
  const [composerIsGhost, setComposerIsGhost] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | undefined>(undefined);
  const [showTopicInput, setShowTopicInput] = useState(false);
  const [composerPhotos, setComposerPhotos] = useState<string[]>([]);
  const [composerSong, setComposerSong] = useState<SongTrack | null>(null);
  const [musicOpen, setMusicOpen] = useState(false);
  const [showPoll, setShowPoll] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [posting, setPosting] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [railSearch, setRailSearch] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Pull-to-refresh & synchronized Feed reload settle
  const [pullDist, setPullDist] = useState(0);
  const [isDraggingPtr, setIsDraggingPtr] = useState(false);
  const [feedRefreshing, setFeedRefreshing] = useState(false);
  const [feedRefreshedKey, setFeedRefreshedKey] = useState(0);
  const [feedJustRefreshed, setFeedJustRefreshed] = useState(false);
  const feedColRef = useRef<HTMLDivElement | null>(null);
  const feedRefreshingRef = useRef(false);
  const pullDistRef = useRef(0);

  // Load any draft sent from Settings or DraftsModal into the inline composer
  useEffect(() => {
    if (!pendingDraftToLoad) return;
    setComposerExpanded(true);
    setComposerText(pendingDraftToLoad.caption);
    setComposerTopic(pendingDraftToLoad.topic);
    setComposerIsGhost(pendingDraftToLoad.isGhost);
    setShowTopicInput(Boolean(pendingDraftToLoad.topic));
    if (pendingDraftToLoad.pollOptions.length >= 2) {
      setShowPoll(true);
      setPollOptions(pendingDraftToLoad.pollOptions);
    }
    setEditingDraftId(pendingDraftToLoad.id);
    consumePendingDraft();
  }, [pendingDraftToLoad, consumePendingDraft]);

  useEffect(() => {
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const onStart = () => {
      feedRefreshingRef.current = true;
      setFeedRefreshing(true);
      setFeedJustRefreshed(false);
    };
    const onDone = () => {
      feedRefreshingRef.current = false;
      pullDistRef.current = 0;
      setFeedRefreshing(false);
      setPullDist(0);
      setFeedJustRefreshed(true);
      setFeedRefreshedKey((k) => k + 1);
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => setFeedJustRefreshed(false), 550);
    };
    window.addEventListener(FEED_REFRESH_EVENT, onStart);
    window.addEventListener(FEED_REFRESH_DONE_EVENT, onDone);
    return () => {
      window.removeEventListener(FEED_REFRESH_EVENT, onStart);
      window.removeEventListener(FEED_REFRESH_DONE_EVENT, onDone);
      clearTimeout(settleTimer);
    };
  }, []);

  // Native non-passive touch listener blocks Chrome full-page pull-to-refresh
  // and routes top-of-page pull gestures exclusively to our internal Feed refresh.
  useEffect(() => {
    const col = feedColRef.current;
    if (!col) return;
    let startX: number | null = null;
    let startY: number | null = null;
    let dragging = false;

    const isBlockedTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      return Boolean(el.closest('input, textarea, .ig-stories-tray, .ig-modal-backdrop, .ig-studio-backdrop'));
    };

    const onStart = (e: TouchEvent) => {
      if (getPageScrollTop() <= 1 && e.touches.length === 1 && !feedRefreshingRef.current && !isBlockedTarget(e.target)) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        dragging = false;
      } else {
        startX = null;
        startY = null;
      }
    };

    const onMove = (e: TouchEvent) => {
      if (startY === null || startX === null || feedRefreshingRef.current) return;
      const dy = e.touches[0].clientY - startY;
      const dx = Math.abs(e.touches[0].clientX - startX);
      // Immediately release gesture for normal downward/horizontal scrolling
      if (!dragging && (dy < -4 || (dx > 8 && dx >= dy) || getPageScrollTop() > 1)) {
        startX = null;
        startY = null;
        return;
      }
      if (dy > 12 && dy > dx * 1.35 && getPageScrollTop() <= 1) {
        if (e.cancelable) e.preventDefault(); // Prevents Chrome native pull-to-refresh reload
        const damped = Math.min(82, Math.pow(dy - 12, 0.82) * 1.45);
        dragging = true;
        pullDistRef.current = damped;
        setIsDraggingPtr(true);
        setPullDist(damped);
      } else if (dy <= 0 && dragging) {
        dragging = false;
        pullDistRef.current = 0;
        setIsDraggingPtr(false);
        setPullDist(0);
        startX = null;
        startY = null;
      }
    };

    const onEnd = () => {
      const dist = pullDistRef.current;
      startX = null;
      startY = null;
      dragging = false;
      setIsDraggingPtr(false);
      if (dist >= 52 && !feedRefreshingRef.current) {
        pullDistRef.current = 58;
        setPullDist(58);
        triggerFeedRefresh();
      } else if (!feedRefreshingRef.current) {
        pullDistRef.current = 0;
        setPullDist(0);
      }
    };

    col.addEventListener('touchstart', onStart, { passive: true });
    col.addEventListener('touchmove', onMove, { passive: false });
    col.addEventListener('touchend', onEnd, { passive: true });
    col.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      col.removeEventListener('touchstart', onStart);
      col.removeEventListener('touchmove', onMove);
      col.removeEventListener('touchend', onEnd);
      col.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  const pinnedCustomFeeds = useMemo(
    () => settings.customFeeds.filter((f) => f.pinned),
    [settings.customFeeds]
  );

  const activeCustomFeed = useMemo(
    () => settings.customFeeds.find((f) => f.id === feedTab),
    [settings.customFeeds, feedTab]
  );

  const effectiveTab =
    feedTab === 'for_you' || feedTab === 'following' || feedTab === 'ghost' || activeCustomFeed
      ? feedTab
      : 'for_you';

  const feedItems = useMemo(() => {
    const visible = db.posts.filter((post) => {
      const author = getUser(post.userId);
      if (isPostHiddenForMe(post, author)) return false;
      if (isGhostExpired(post)) return false;
      if (effectiveTab === 'following') {
        return post.userId === currentUser.id || isFollowing(post.userId);
      }
      if (effectiveTab === 'ghost') {
        return isGhostPost(post);
      }
      if (activeCustomFeed) {
        return matchesCustomFeed(activeCustomFeed, post, author);
      }
      return true;
    });

    const mapped = visible.map((post) => ({
      key: post.id,
      post,
      sortMs: post.timestampMs,
      score: post.likedByIds.length + post.comments.length * 2 + post.repostedByIds.length * 2,
    }));

    if (effectiveTab === 'following' && settings.followingSort === 'top') {
      return mapped.sort((a, b) => b.score - a.score || b.sortMs - a.sortMs);
    }
    return mapped.sort((a, b) => b.sortMs - a.sortMs);
  }, [
    db.posts,
    getUser,
    isPostHiddenForMe,
    effectiveTab,
    currentUser.id,
    isFollowing,
    activeCustomFeed,
    settings.followingSort,
  ]);

  const trendingTopics = useMemo(() => {
    const counts = new Map<string, { label: string; count: number; userIds: Set<string> }>();
    for (const p of db.posts) {
      const keys = new Set<string>();
      if (p.topic?.trim()) keys.add(p.topic.trim());
      (p.caption.match(/#[a-zA-Z0-9_]+/g) ?? []).forEach((tag) => keys.add(tag));
      for (const k of keys) {
        const entry = counts.get(k) ?? { label: k, count: 0, userIds: new Set<string>() };
        entry.count += 1;
        entry.userIds.add(p.userId);
        counts.set(k, entry);
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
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
    setComposerExpanded(true);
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
      Boolean(composerSong) ||
      (showPoll && pollOptions.filter((o) => o.trim()).length >= 2));

  const submitPost = async () => {
    if (!canPost) return;
    setPosting(true);
    try {
      const resolvedTopic = composerIsGhost ? 'Ghost' : composerTopic;
      await createPost({
        kind: composerPhotos.length > 1 ? 'carousel' : composerPhotos.length === 0 ? 'thread' : 'post',
        images: composerPhotos,
        aspect: '4/5',
        filter: 'normal',
        brightness: 1,
        contrast: 1,
        saturate: 1,
        caption: attachSongToCaption(composerText, composerSong, 2200),
        topic: resolvedTopic,
        location: '',
        category: resolvedTopic || 'General',
        pollOptions: showPoll ? pollOptions.filter((o) => o.trim()) : undefined,
        commentsDisabled: false,
      });
      if (editingDraftId) deleteDraft(editingDraftId);
      setEditingDraftId(undefined);
      setComposerText('');
      setComposerTopic('');
      setComposerIsGhost(false);
      setShowTopicInput(false);
      setComposerPhotos([]);
      setComposerSong(null);
      setShowPoll(false);
      setPollOptions(['', '']);
      setComposerExpanded(false);
    } catch {
      // toast handled by createPost
    } finally {
      setPosting(false);
    }
  };

  const handleQuickPost = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitPost();
  };

  const showExpandedControls =
    composerExpanded ||
    composerText.length > 0 ||
    composerPhotos.length > 0 ||
    Boolean(composerSong) ||
    showPoll ||
    showTopicInput;

  const hasLiveStories = db.stories.length > 0;

  return (
    <div className="hy-home-grid hy-view-enter">
      <div ref={feedColRef} className="hy-feed-column hy-feed-column--home">
        <h1 className="sr-only">Feed Home</h1>

        {/* Sticky Threads-style Feed Switcher: For you / Following / Ghost / Custom Feeds */}
        <div className="tr-feed-tabs-bar" role="navigation" aria-label="Home feed tabs">
          <div className="tr-feed-tabs-scroll">
            <button
              type="button"
              className={`tr-feed-tab ${effectiveTab === 'for_you' ? 'is-active' : ''}`}
              onClick={() => setFeedTab('for_you')}
            >
              For you
            </button>
            <button
              type="button"
              className={`tr-feed-tab ${effectiveTab === 'following' ? 'is-active' : ''}`}
              onClick={() => setFeedTab('following')}
            >
              Following
            </button>
            <button
              type="button"
              className={`tr-feed-tab ${effectiveTab === 'ghost' ? 'is-active' : ''}`}
              onClick={() => setFeedTab('ghost')}
            >
              <GhostIcon size={14} />
              <span>Ghost</span>
            </button>
            {pinnedCustomFeeds.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`tr-feed-tab ${effectiveTab === f.id ? 'is-active' : ''}`}
                onClick={() => setFeedTab(f.id)}
              >
                {f.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="tr-feed-add-btn"
            aria-label="Create custom feed"
            title="Create custom feed"
            onClick={() => setThreadsModal({ type: 'customFeed' })}
          >
            <PlusIcon size={15} />
          </button>
        </div>

        {effectiveTab === 'following' && (
          <div className="tr-feed-subbar">
            <span>Posts from accounts you follow</span>
            <div className="tr-sort-group" role="group" aria-label="Sort Following feed">
              <button
                type="button"
                className={`tr-sort-btn ${settings.followingSort === 'recent' ? 'is-active' : ''}`}
                onClick={() => updateSettings({ followingSort: 'recent' })}
              >
                Recent
              </button>
              <button
                type="button"
                className={`tr-sort-btn ${settings.followingSort === 'top' ? 'is-active' : ''}`}
                onClick={() => updateSettings({ followingSort: 'top' })}
              >
                Top
              </button>
            </div>
          </div>
        )}

        {effectiveTab === 'ghost' && (
          <div className="tr-feed-subbar">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <GhostIcon size={13} /> Disappearing posts auto-hide after 24 hours
            </span>
            <button
              type="button"
              className="hy-link-btn"
              onClick={() => {
                setComposerIsGhost(true);
                setComposerExpanded(true);
                setTimeout(() => document.getElementById('inline-composer-input')?.focus(), 40);
              }}
            >
              + Post Ghost
            </button>
          </div>
        )}

        {activeCustomFeed && (
          <div className="tr-feed-subbar">
            <span>
              Custom feed: <strong>{activeCustomFeed.name}</strong>
            </span>
            <button
              type="button"
              className="hy-link-btn"
              onClick={() => setThreadsModal({ type: 'customFeed', feedId: activeCustomFeed.id })}
            >
              Edit feed
            </button>
          </div>
        )}

        {/* Pull-to-refresh Elastic Official Feed Icon Indicator */}
        <div
          className={`fm-ptr ${isDraggingPtr ? 'is-dragging' : ''}`}
          style={{
            height: feedRefreshing ? 52 : pullDist,
            opacity: feedRefreshing ? 1 : Math.min(1, pullDist / 28),
          }}
          aria-hidden={!feedRefreshing && pullDist < 10}
        >
          <div className="fm-ptr__inner">
            <FeedAnimatedMark
              size={22}
              isRefreshing={feedRefreshing}
              pullProgress={feedRefreshing ? undefined : pullDist / 52}
            />
            <span>
              {feedRefreshing
                ? 'Refreshing Feed…'
                : pullDist >= 52
                ? 'Release to refresh'
                : 'Pull to refresh'}
            </span>
          </div>
        </div>

        {/* Live 24h Stories Strip — respects Show Stories on Home setting */}
        {hasLiveStories && settings.showStoriesOnHome && (
          <div className="hy-stories-strip">
            <StoriesTray />
          </div>
        )}

        {/* Compact Threads-exact Inline "What's new?" Prompt Row */}
        <form
          className={`hy-composer hy-composer--compact ${showExpandedControls ? 'is-expanded' : ''}`}
          onSubmit={(e) => void handleQuickPost(e)}
        >
          <button
            type="button"
            className="hy-composer-avatar"
            aria-label={hasLiveStories ? 'Open your profile' : 'Add story'}
            onClick={() =>
              hasLiveStories
                ? openProfile(currentUser.id)
                : setModal({ type: 'create', initialMode: 'story' })
            }
          >
            <img src={currentUser.avatar} alt={currentUser.username} />
          </button>

          <div className="hy-composer-body">
            <div className="hy-composer-head">
              <strong className="hy-composer-user">{currentUser.username}</strong>
              {showExpandedControls &&
                (showTopicInput ? (
                  <div className="hy-topic-chip">
                    <span className="hy-muted">›</span>
                    <input
                      type="text"
                      maxLength={32}
                      placeholder="Topic (e.g. Tech)"
                      value={composerTopic}
                      onChange={(e) => setComposerTopic(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="button"
                      aria-label="Clear topic"
                      onClick={() => {
                        setComposerTopic('');
                        setShowTopicInput(false);
                      }}
                    >
                      <CloseIcon size={11} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="hy-topic-add"
                    onClick={() => setShowTopicInput(true)}
                  >
                    › Add topic
                  </button>
                ))}
            </div>

            <div className="hy-composer-input-row">
              <textarea
                id="inline-composer-input"
                rows={showExpandedControls ? Math.min(6, Math.max(2, composerText.split('\n').length)) : 1}
                maxLength={2200}
                className="hy-composer-textarea"
                placeholder="What's new?"
                value={composerText}
                onFocus={() => setComposerExpanded(true)}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canPost) {
                    e.preventDefault();
                    void submitPost();
                  }
                }}
              />
            </div>

            {composerPhotos.length > 0 && (
              <div className="hy-composer-media hy-reveal">
                {composerPhotos.map((src, i) => (
                  <div key={`${i}-${src.slice(-10)}`} className="hy-composer-media-item">
                    <img src={src} alt={`Attachment ${i + 1}`} />
                    <button
                      type="button"
                      aria-label="Remove attachment"
                      onClick={() => setComposerPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      <CloseIcon size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {composerSong && (
              <SongPill song={composerSong} onRemove={() => setComposerSong(null)} />
            )}

            {showPoll && (
              <div className="hy-composer-poll hy-reveal">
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
                          setPollOptions((prev) => prev.filter((_, i) => idx !== i))
                        }
                      >
                        <CloseIcon size={14} />
                      </button>
                    )}
                  </div>
                ))}
                <div className="hy-composer-poll-foot">
                  {pollOptions.length < 4 ? (
                    <button
                      type="button"
                      className="hy-link-btn"
                      onClick={() => setPollOptions((prev) => [...prev, ''])}
                    >
                      + Add option
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    className="hy-muted-btn"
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

            {showExpandedControls && (
              <div className="hy-composer-toolbar hy-reveal">
                <div className="hy-composer-tools">
                  <button
                    type="button"
                    className="hy-icon-halo hy-halo-blue"
                    aria-label="Attach photos"
                    title="Attach photos"
                    disabled={uploadingImg || composerPhotos.length >= 4}
                    onClick={() => fileRef.current?.click()}
                  >
                    <GalleryIcon size={18} />
                  </button>
                  <button
                    type="button"
                    className={`hy-icon-halo hy-halo-blue ${showPoll ? 'is-active' : ''}`}
                    aria-label="Create poll"
                    title="Create poll"
                    onClick={() => setShowPoll((v) => !v)}
                  >
                    <PollIcon size={18} />
                  </button>
                  <button
                    type="button"
                    className={`tr-composer-chip ${composerSong ? 'is-active' : ''}`}
                    aria-label="Add song"
                    title="Attach a 30s song preview"
                    onClick={() => setMusicOpen(true)}
                  >
                    <MusicNoteIcon size={13} />
                    <span>{composerSong ? 'Song' : 'Music'}</span>
                  </button>
                  <button
                    type="button"
                    className={`tr-composer-chip ${composerIsGhost ? 'is-active' : ''}`}
                    aria-label="Toggle 24h Ghost post"
                    title="Auto-hides after 24 hours"
                    onClick={() => setComposerIsGhost((v) => !v)}
                  >
                    <GhostIcon size={13} />
                    <span>{composerIsGhost ? 'Ghost 24h' : 'Ghost'}</span>
                  </button>
                  <button
                    type="button"
                    className="tr-composer-chip"
                    aria-label="Insert spoiler tags"
                    title="Wrap hidden text with ||spoiler||"
                    onClick={() => {
                      setComposerText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}||spoiler||`);
                      document.getElementById('inline-composer-input')?.focus();
                    }}
                  >
                    <span>|| Spoiler</span>
                  </button>
                  <button
                    type="button"
                    className="tr-composer-chip"
                    aria-label="Save draft"
                    disabled={!composerText.trim() && pollOptions.every((o) => !o.trim())}
                    onClick={() => {
                      saveDraft(
                        {
                          caption: composerText,
                          topic: composerTopic,
                          isGhost: composerIsGhost,
                          pollOptions: showPoll ? pollOptions : [],
                        },
                        editingDraftId
                      );
                      setEditingDraftId(undefined);
                      setComposerText('');
                      setComposerTopic('');
                      setComposerIsGhost(false);
                      setShowTopicInput(false);
                      setShowPoll(false);
                      setPollOptions(['', '']);
                      setComposerExpanded(false);
                    }}
                  >
                    <DraftsIcon size={13} />
                    <span>Save draft</span>
                  </button>
                  {settings.drafts.length > 0 && (
                    <button
                      type="button"
                      className="hy-tool-chip"
                      onClick={() => setThreadsModal({ type: 'drafts' })}
                    >
                      Drafts ({settings.drafts.length})
                    </button>
                  )}
                  <button
                    type="button"
                    className="hy-tool-chip"
                    onClick={() => setModal({ type: 'create', initialMode: 'post' })}
                  >
                    Studio
                  </button>
                  {composerText.length > 0 && (
                    <span className="hy-char-count">{2200 - composerText.length}</span>
                  )}
                </div>

                <button
                  id="inline-composer-submit"
                  type="submit"
                  className="hy-post-pill"
                  disabled={!canPost}
                >
                  {posting ? 'Posting…' : uploadingImg ? 'Uploading…' : composerIsGhost ? 'Post Ghost' : 'Post'}
                </button>
              </div>
            )}
          </div>
        </form>

        <MusicPickerModal
          open={musicOpen}
          onClose={() => setMusicOpen(false)}
          onSelect={setComposerSong}
        />

        {/* Unified Live Feed Stream */}
        <div className={`hy-stream ${feedJustRefreshed ? 'is-refreshed' : ''}`} key={feedRefreshedKey}>
          {feedItems.length === 0 ? (
            <div className="hy-empty">
              <p className="hy-empty-title">
                {effectiveTab === 'following'
                  ? 'Your Following feed is quiet'
                  : effectiveTab === 'ghost'
                  ? 'No live Ghost posts'
                  : activeCustomFeed
                  ? `No posts match "${activeCustomFeed.name}" yet`
                  : 'Start the conversation'}
              </p>
              <p className="hy-empty-sub">
                {effectiveTab === 'following'
                  ? 'Follow people on Feed to see their latest posts here, or switch to For you.'
                  : effectiveTab === 'ghost'
                  ? 'Post a 24h disappearing Ghost thought that auto-hides after one day.'
                  : activeCustomFeed
                  ? 'Edit this custom feed’s keywords or @accounts to broaden matches.'
                  : 'Share a thought, poll, photo, or story above — live posts from everyone on Feed appear here.'}
              </p>
              <button
                type="button"
                className="hy-pill-solid"
                onClick={() => {
                  if (effectiveTab === 'following') {
                    setFeedTab('for_you');
                  } else if (activeCustomFeed) {
                    setThreadsModal({ type: 'customFeed', feedId: activeCustomFeed.id });
                  } else {
                    if (effectiveTab === 'ghost') setComposerIsGhost(true);
                    setComposerExpanded(true);
                    setTimeout(() => document.getElementById('inline-composer-input')?.focus(), 40);
                  }
                }}
              >
                {effectiveTab === 'following'
                  ? 'Switch to For you'
                  : activeCustomFeed
                  ? 'Edit custom feed'
                  : effectiveTab === 'ghost'
                  ? 'Post a Ghost'
                  : 'Write first post'}
              </button>
            </div>
          ) : (
            feedItems.map((item, idx) => (
              <PostCard
                key={item.key}
                post={item.post}
                index={idx}
              />
            ))
          )}
        </div>
      </div>

      {/* Desktop X-style Right Rail */}
      <aside className="hy-right-rail" aria-label="Search and suggestions">
        <form
          className="hy-search-pill"
          onSubmit={(e) => {
            e.preventDefault();
            if (railSearch.trim()) openExploreTag(railSearch.trim());
            else setRoute('explore');
          }}
        >
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder="Search Feed"
            aria-label="Search Feed"
            value={railSearch}
            onChange={(e) => setRailSearch(e.target.value)}
          />
          {railSearch && (
            <button
              type="button"
              className="hy-search-clear"
              aria-label="Clear search"
              onClick={() => setRailSearch('')}
            >
              ×
            </button>
          )}
        </form>

        <section className="hy-rail-card">
          <div className="hy-rail-card-head">
            <h3>Your Workspace</h3>
            <span style={{ fontSize: 11.5, color: 'var(--ig-text-secondary)', fontWeight: 600 }}>
              {Math.floor(todaySeconds / 60)}m today
            </span>
          </div>
          <div className="tr-rail-pills">
            <button
              type="button"
              className="tr-rail-pill-btn"
              onClick={() => setThreadsModal({ type: 'customFeed' })}
            >
              <PlusIcon size={13} /> Custom feed
            </button>
            <button
              type="button"
              className="tr-rail-pill-btn"
              onClick={() => navigate('/drafts')}
            >
              <DraftsIcon size={13} /> Drafts{settings.drafts.length > 0 ? ` (${settings.drafts.length})` : ''}
            </button>
            <button
              type="button"
              className="tr-rail-pill-btn"
              onClick={() => navigate('/insights')}
            >
              <ChartIcon size={13} /> Insights
            </button>
            <button
              type="button"
              className="tr-rail-pill-btn"
              onClick={() => navigate('/settings')}
            >
              <SettingsGearIcon size={13} /> Settings
            </button>
          </div>
        </section>

        <section className="hy-rail-card">
          <div className="hy-rail-card-head">
            <h3>What’s happening</h3>
          </div>
          {trendingTopics.length === 0 ? (
            <p className="hy-rail-empty">Topics and #hashtags from live posts will trend here.</p>
          ) : (
            trendingTopics.map((t) => {
              const avatars = Array.from(t.userIds)
                .map((uid) => db.users.find((u) => u.id === uid))
                .filter(Boolean)
                .slice(0, 3);
              return (
                <button
                  key={t.label}
                  type="button"
                  className="hy-trend-row"
                  onClick={() => openExploreTag(t.label)}
                >
                  <span className="hy-trend-kicker">Trending on Feed</span>
                  <strong>{t.label}</strong>
                  <span className="hy-trend-meta">
                    {avatars.length > 0 && (
                      <span className="hy-avatar-stack">
                        {avatars.map((u) => (
                          <img key={u!.id} src={u!.avatar} alt="" />
                        ))}
                      </span>
                    )}
                    <span>
                      {t.count} {t.count === 1 ? 'post' : 'posts'}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </section>

        <section className="hy-rail-card">
          <div className="hy-rail-card-head">
            <h3>Who to follow</h3>
            {whoToFollow.length > 0 && (
              <button type="button" className="hy-link-btn" onClick={() => setModal({ type: 'suggestions' })}>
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
                    <span>
                      <span className="hy-who-name">
                        <span>{u.fullName}</span>
                        {u.verified && <VerifiedBadge size={13} />}
                      </span>
                      <small>@{u.username}</small>
                    </span>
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
            })
          )}
        </section>

        <footer className="hy-rail-footer">
          <span>About · Help · Privacy · Terms</span>
          <div>© 2026 Feed</div>
        </footer>
      </aside>
    </div>
  );
};

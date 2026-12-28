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
import {
  ChartIcon,
  DraftsIcon,
  GalleryIcon,
  GhostIcon,
  PlusIcon,
  SearchIcon,
  SettingsGearIcon,
  VerifiedBadge,
} from './Icons';
import { extractSongFromCaption, playSongForSource } from '../services/musicService';
import {
  getAlgorithmSeed,
  rankPeopleSuggestions,
  rankPostsInstagramStyle,
  rankTrendingTopics,
  reshuffleAlgorithmSeed,
  subscribeAlgorithmSeed,
} from '../services/feedAlgorithm';
import { PostCard } from './PostCard';
import { StoriesTray } from './StoriesTray';
import { NotesTray } from './NotesTray';
import { NoteComposerModal } from './NoteComposerModal';
import { NoteViewerModal } from './NoteViewerModal';
import {
  deleteUserNote,
  publishUserNote,
  reactToUserNote,
  subscribeNotes,
  type UserNote,
} from '../services/notesService';

export const HomeFeed: React.FC = () => {
  const {
    db,
    currentUser,
    getUser,
    isFollowing,
    toggleFollow,
    openProfile,
    openExploreTag,
    setRoute,
    setModal,
    closeFriendIds,
    showToast,
    startOrOpenThread,
    sendMessage,
  } = useInstagram();
  const { parsed, navigate } = useRouter();
  const {
    settings,
    updateSettings,
    setThreadsModal,
    isPostHiddenForMe,
    todaySeconds,
  } = useSettings();

  const urlTab = parsed.page === 'home' ? parsed.tab : settings.defaultFeed || 'for_you';
  const [feedTab, setFeedTabState] = useState<string>(() => urlTab);
  const [algoSeed, setAlgoSeed] = useState<number>(() => getAlgorithmSeed());
  const [notes, setNotes] = useState<UserNote[]>([]);
  const [noteComposerOpen, setNoteComposerOpen] = useState(false);
  const [activeNote, setActiveNote] = useState<UserNote | null>(null);
  useEffect(() => subscribeAlgorithmSeed(setAlgoSeed), []);
  useEffect(() => subscribeNotes(setNotes), []);

  useEffect(() => {
    if (parsed.page === 'home' && parsed.tab !== feedTab) {
      setFeedTabState(parsed.tab);
    }
  }, [parsed, feedTab]);

  const [railSearch, setRailSearch] = useState('');

  // Pull-to-refresh & synchronized Feed reload settle
  const [pullDist, setPullDist] = useState(0);
  const [isDraggingPtr, setIsDraggingPtr] = useState(false);
  const [feedRefreshing, setFeedRefreshing] = useState(false);
  const [feedRefreshedKey, setFeedRefreshedKey] = useState(0);
  const [feedJustRefreshed, setFeedJustRefreshed] = useState(false);
  const feedColRef = useRef<HTMLDivElement | null>(null);
  const feedRefreshingRef = useRef(false);
  const pullDistRef = useRef(0);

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
      reshuffleAlgorithmSeed();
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

    if (effectiveTab === 'following' && settings.followingSort === 'recent') {
      return visible
        .sort((a, b) => b.timestampMs - a.timestampMs)
        .map((post) => ({ key: post.id, post }));
    }

    const mode =
      effectiveTab === 'following'
        ? 'following'
        : effectiveTab === 'ghost'
        ? 'ghost'
        : 'for_you';
    return rankPostsInstagramStyle(visible, {
      seed: algoSeed,
      currentUserId: currentUser.id,
      isFollowing,
      mode,
    }).map((post) => ({ key: post.id, post }));
  }, [
    db.posts,
    getUser,
    isPostHiddenForMe,
    effectiveTab,
    currentUser.id,
    isFollowing,
    activeCustomFeed,
    settings.followingSort,
    algoSeed,
  ]);

  const trendingTopics = useMemo(() => {
    const counts = new Map<
      string,
      { label: string; count: number; userIds: Set<string>; latestMs: number; engagement: number }
    >();
    for (const p of db.posts) {
      const keys = new Set<string>();
      if (p.topic?.trim()) keys.add(p.topic.trim());
      (p.caption.match(/#[a-zA-Z0-9_]+/g) ?? []).forEach((tag) => keys.add(tag));
      const eng = p.likedByIds.length + p.comments.length * 2 + p.repostedByIds.length * 2;
      for (const k of keys) {
        const entry = counts.get(k) ?? {
          label: k,
          count: 0,
          userIds: new Set<string>(),
          latestMs: p.timestampMs,
          engagement: 0,
        };
        entry.count += 1;
        entry.userIds.add(p.userId);
        entry.engagement += eng;
        if (p.timestampMs > entry.latestMs) entry.latestMs = p.timestampMs;
        counts.set(k, entry);
      }
    }
    return rankTrendingTopics(Array.from(counts.values()), algoSeed).slice(0, 5);
  }, [db.posts, algoSeed]);

  const whoToFollow = useMemo(
    () =>
      rankPeopleSuggestions(
        db.users.filter((u) => u.id !== currentUser.id),
        { seed: algoSeed, isFollowing }
      ).slice(0, 4),
    [db.users, currentUser.id, isFollowing, algoSeed]
  );

  const hasLiveStories = db.stories.length > 0;

  return (
    <div className="hy-home-grid hy-view-enter">
      <div ref={feedColRef} className="hy-feed-column hy-feed-column--home">
        <h1 className="sr-only">Feed Home</h1>

        {/* Minimal non-default feed indicator (upper For you / Following / Ghost bar moved into Menu) */}
        {effectiveTab !== 'for_you' && (
          <div className="tr-feed-subbar">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {effectiveTab === 'ghost' && <GhostIcon size={13} />}
              <strong>
                {effectiveTab === 'following'
                  ? 'Following'
                  : effectiveTab === 'ghost'
                  ? 'Ghost 24h'
                  : activeCustomFeed?.name ?? 'Feed'}
              </strong>
              {effectiveTab === 'following' && (
                <span className="tr-sort-group" style={{ marginLeft: 6 }}>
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
                </span>
              )}
            </span>
            <button type="button" className="hy-link-btn" onClick={() => navigate('/')}>
              All posts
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

        <NotesTray
          currentUser={currentUser}
          users={db.users}
          notes={notes}
          closeFriendIds={closeFriendIds}
          onOpenComposer={() => setNoteComposerOpen(true)}
          onOpenMyNote={setActiveNote}
          onOpenNote={setActiveNote}
        />

        {/* Permanent Real-Time Story Section — always visible when Show Stories is enabled */}
        {settings.showStoriesOnHome && (
          <div className="hy-stories-strip">
            <StoriesTray />
          </div>
        )}

        {/* Minimal Threads-style "What's new?" prompt — opens dedicated /create composer */}
        <div
          className="hy-composer hy-composer--compact hy-composer--launch"
          role="button"
          tabIndex={0}
          aria-label="Create new post"
          onClick={() => navigate('/create')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate('/create');
            }
          }}
        >
          <button
            type="button"
            className="hy-composer-avatar"
            aria-label={hasLiveStories ? 'Open your profile' : 'Add story'}
            onClick={(e) => {
              e.stopPropagation();
              const myFirst = db.stories.find((s) => s.userId === currentUser.id);
              if (myFirst) {
                const { song } = extractSongFromCaption(myFirst.caption);
                if (song) playSongForSource(song, `story:${myFirst.id}`, true);
                setModal({ type: 'story', userId: currentUser.id });
              } else {
                navigate('/compose/story');
              }
            }}
          >
            <img src={currentUser.avatar} alt={currentUser.username} />
          </button>

          <div className="hy-composer-body">
            <strong className="hy-composer-user">{currentUser.fullName}</strong>
            <span className="hy-composer-placeholder">What&apos;s new?</span>
          </div>

          <span className="hy-composer-launch-icon" aria-hidden="true">
            <GalleryIcon size={18} />
          </span>
        </div>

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
                    navigate('/');
                  } else if (activeCustomFeed) {
                    setThreadsModal({ type: 'customFeed', feedId: activeCustomFeed.id });
                  } else {
                    navigate('/create');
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

      <NoteComposerModal
        open={noteComposerOpen}
        currentUser={currentUser}
        existingNote={notes.find((note) => note.userId === currentUser.id)}
        closeFriendsCount={closeFriendIds.length}
        onClose={() => setNoteComposerOpen(false)}
        onToast={showToast}
        onSave={async (note) => {
          const result = await publishUserNote(note);
          setNotes((previous) => [note, ...previous.filter((item) => item.userId !== note.userId)]);
          showToast(result.synced ? 'Note shared with friends.' : result.error || 'Note saved on this device; sync could not complete.');
        }}
        onDelete={async () => {
          await deleteUserNote(currentUser.id);
          setNotes((previous) => previous.filter((item) => item.userId !== currentUser.id));
          showToast('Your note was deleted.');
        }}
      />

      <NoteViewerModal
        note={activeNote}
        author={activeNote ? getUser(activeNote.userId) : undefined}
        currentUserId={currentUser.id}
        onClose={() => setActiveNote(null)}
        onLeaveNewNote={() => {
          setActiveNote(null);
          setNoteComposerOpen(true);
        }}
        onDeleteMyNote={async () => {
          await deleteUserNote(currentUser.id);
          setNotes((previous) => previous.filter((item) => item.userId !== currentUser.id));
          setActiveNote(null);
          showToast('Your note was deleted.');
        }}
        onReact={async (note, emoji) => {
          await reactToUserNote(note.userId, currentUser.id, emoji);
          const reactions = { ...(note.reactions ?? {}) };
          if (emoji) reactions[currentUser.id] = emoji;
          else delete reactions[currentUser.id];
          const updated = { ...note, reactions };
          setNotes((previous) => previous.map((item) => item.userId === note.userId ? updated : item));
          setActiveNote(updated);
        }}
        onReplyToDm={async (note, replyText) => {
          const threadId = startOrOpenThread(note.userId);
          const sent = await sendMessage(threadId, { text: replyText, recipientId: note.userId });
          showToast(sent ? 'Reply sent.' : 'Could not send your reply.');
        }}
      />
    </div>
  );
};

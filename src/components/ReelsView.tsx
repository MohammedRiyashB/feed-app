import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  addReelComment,
  deleteReelViaBackend,
  fetchReelComments,
  fetchReelsPage,
  getUserLikedReelIds,
  recordReelShare,
  recordReelView,
  toggleReelLike,
  verifyReelPinViaBackend,
} from '../services/ipfsClient';
import { getSongSlug } from '../services/musicService';
import type { Reel, ReelComment } from '../types/reel';
import {
  BookmarkIcon,
  CloseIcon,
  CommentIcon,
  HeartIcon,
  LinkChainIcon,
  MoreDotsIcon,
  MusicNoteIcon,
  PlusIcon,
  ReelsIcon,
  SearchIcon,
  ShareArrowIcon,
  TrashIcon,
  VerifiedBadge,
} from './Icons';
import { IpfsVideoPlayer } from './IpfsVideoPlayer';

const SPEEDS = [0.75, 1, 1.5, 2];

export const ReelsView: React.FC<{ initialReelId?: string }> = ({ initialReelId }) => {
  const { db, currentUser, isFollowing, toggleFollow, startOrOpenThread, sendMessage, showToast } =
    useInstagram();
  const { navigate } = useRouter();

  const [tab, setTab] = useState<'all' | 'friends'>('all');
  const [reels, setReels] = useState<Reel[]>([]);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(() => {
    try {
      const raw = window.localStorage.getItem('feed_saved_reels_v1');
      return new Set(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      return new Set();
    }
  });

  // Bottom sheets
  const [commentsReel, setCommentsReel] = useState<Reel | null>(null);
  const [commentsList, setCommentsList] = useState<ReelComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [optionsReel, setOptionsReel] = useState<Reel | null>(null);
  const [shareReel, setShareReel] = useState<Reel | null>(null);
  const [shareQuery, setShareQuery] = useState('');
  const [deleting, setDeleting] = useState(false);

  const viewedRef = useRef<Set<string>>(new Set());
  const feedRef = useRef<HTMLDivElement>(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const [page, likes] = await Promise.all([
        fetchReelsPage({ pageSize: 12 }),
        getUserLikedReelIds(currentUser.id).catch(() => new Set<string>()),
      ]);
      setReels(page.reels);
      setCursor(page.nextCursor);
      setLikedIds(likes);
      if (initialReelId) {
        const idx = page.reels.findIndex((r) => r.reelId === initialReelId);
        if (idx > 0) setActiveIndex(idx);
      }
    } catch {
      setReels([]);
    } finally {
      setLoading(false);
    }
  }, [currentUser.id, initialReelId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const loadMore = useCallback(async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchReelsPage({ pageSize: 12, cursor });
      setReels((prev) => {
        const seen = new Set(prev.map((r) => r.reelId));
        return [...prev, ...page.reels.filter((r) => !seen.has(r.reelId))];
      });
      setCursor(page.nextCursor);
    } finally {
      setLoadingMore(false);
    }
  }, [cursor, loadingMore]);

  const visibleReels = useMemo(() => {
    if (tab === 'all') return reels;
    return reels.filter(
      (r) => r.userId === currentUser.id || currentUser.followingIds.includes(r.userId)
    );
  }, [reels, tab, currentUser.id, currentUser.followingIds]);

  const handleScroll = () => {
    const el = feedRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < visibleReels.length) {
      setActiveIndex(idx);
      const activeReel = visibleReels[idx];
      if (activeReel && !viewedRef.current.has(activeReel.reelId)) {
        viewedRef.current.add(activeReel.reelId);
        void recordReelView(activeReel.reelId);
      }
    }
    if (idx >= visibleReels.length - 3) {
      void loadMore();
    }
  };

  const handleToggleLike = async (reel: Reel) => {
    const already = likedIds.has(reel.reelId);
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (already) next.delete(reel.reelId);
      else next.add(reel.reelId);
      return next;
    });
    setReels((prev) =>
      prev.map((r) =>
        r.reelId === reel.reelId
          ? { ...r, likesCount: Math.max(0, r.likesCount + (already ? -1 : 1)) }
          : r
      )
    );
    try {
      await toggleReelLike(reel.reelId, currentUser.id);
    } catch {
      showToast('Could not update like right now.');
    }
  };

  const handleToggleSave = (reelId: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(reelId)) next.delete(reelId);
      else next.add(reelId);
      try {
        window.localStorage.setItem('feed_saved_reels_v1', JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
    showToast(savedIds.has(reelId) ? 'Removed from saved Reels' : 'Reel saved');
  };

  const openComments = async (reel: Reel) => {
    setCommentsReel(reel);
    setCommentsLoading(true);
    setCommentDraft('');
    try {
      const list = await fetchReelComments(reel.reelId);
      setCommentsList(list);
    } catch {
      setCommentsList([]);
    } finally {
      setCommentsLoading(false);
    }
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentsReel || !commentDraft.trim()) return;
    const text = commentDraft.trim();
    setCommentDraft('');
    try {
      const created = await addReelComment(commentsReel.reelId, currentUser, text);
      setCommentsList((prev) => [...prev, created]);
      setReels((prev) =>
        prev.map((r) =>
          r.reelId === commentsReel.reelId ? { ...r, commentsCount: r.commentsCount + 1 } : r
        )
      );
    } catch {
      setCommentDraft(text);
      showToast('Could not post comment.');
    }
  };

  const handleDeleteReel = async (reel: Reel) => {
    if (deleting) return;
    setDeleting(true);
    try {
      const res = await deleteReelViaBackend(reel.reelId);
      setReels((prev) => prev.filter((r) => r.reelId !== reel.reelId));
      setOptionsReel(null);
      showToast(res.ok ? 'Reel deleted & unpin requested' : 'Deletion queued — retry if needed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete Reel.');
    } finally {
      setDeleting(false);
    }
  };

  const shareFriends = useMemo(() => {
    const q = shareQuery.trim().toLowerCase();
    return db.users
      .filter((u) => u.id !== currentUser.id)
      .filter((u) => !q || u.username.toLowerCase().includes(q) || u.fullName.toLowerCase().includes(q))
      .slice(0, 12);
  }, [db.users, currentUser.id, shareQuery]);

  const reelShareUrl = (reel: Reel) => `${window.location.origin}/reels/${encodeURIComponent(reel.reelId)}`;

  return (
    <div className="tr-reels-root">
      {/* Top Overlay Header (NO Watch on TV / Cast icon) */}
      <header className="tr-reels-top">
        <button
          id="reels-create-btn"
          type="button"
          className="tr-reels-top-btn"
          aria-label="Upload new Reel"
          onClick={() => navigate('/reels/upload')}
        >
          <PlusIcon size={24} />
        </button>

        <div className="tr-reels-tabs">
          <button
            type="button"
            className={tab === 'all' ? 'is-active' : ''}
            onClick={() => {
              setTab('all');
              setActiveIndex(0);
            }}
          >
            Reels
          </button>
          <button
            type="button"
            className={tab === 'friends' ? 'is-active' : ''}
            onClick={() => {
              setTab('friends');
              setActiveIndex(0);
            }}
          >
            Friends
          </button>
        </div>

        <span style={{ width: 38 }} />
      </header>

      {/* Main Snap-Scrolling Feed */}
      {loading ? (
        <div className="tr-reels-empty">
          <div className="tr-reel-spinner" />
          <p>Loading Reels…</p>
        </div>
      ) : visibleReels.length === 0 ? (
        <div className="tr-reels-empty">
          <ReelsIcon size={44} />
          <h2>No Reels yet</h2>
          <p>
            {tab === 'friends'
              ? 'Follow creators to see their Reels here, or switch to Reels.'
              : 'Be the first to upload a public Reel backed by IPFS.'}
          </p>
          <button
            type="button"
            className="tr-reels-cta-btn"
            onClick={() => navigate('/reels/upload')}
          >
            Upload Reel
          </button>
        </div>
      ) : (
        <div ref={feedRef} className="tr-reels-snap" onScroll={handleScroll}>
          {visibleReels.map((reel, idx) => {
            const isLiked = likedIds.has(reel.reelId);
            const isSaved = savedIds.has(reel.reelId);
            const isOwner = reel.userId === currentUser.id;
            const following = isFollowing(reel.userId);
            return (
              <section key={reel.reelId} className="tr-reel-slide">
                <IpfsVideoPlayer
                  cid={reel.videoCid}
                  primaryUrl={reel.videoUrl}
                  poster={reel.thumbnailUrl}
                  active={idx === activeIndex && !commentsReel && !optionsReel && !shareReel}
                  muted={muted}
                  onToggleMute={() => setMuted((m) => !m)}
                  audioTrack={reel.audioTrack}
                  originalAudioMuted={reel.originalAudioMuted}
                  playbackRate={speed}
                />

                <div className="tr-reel-scrim" aria-hidden="true" />

                {/* Right Vertical Action Stack */}
                <div className="tr-reel-actions">
                  <button
                    type="button"
                    className={`tr-reel-act ${isLiked ? 'is-liked' : ''}`}
                    aria-label="Like Reel"
                    onClick={() => void handleToggleLike(reel)}
                  >
                    <HeartIcon active={isLiked} size={27} color={isLiked ? '#ff3040' : '#ffffff'} />
                    <span>{formatCompactNumber(reel.likesCount)}</span>
                  </button>

                  <button
                    type="button"
                    className="tr-reel-act"
                    aria-label="Comments"
                    onClick={() => void openComments(reel)}
                  >
                    <CommentIcon size={26} />
                    <span>{formatCompactNumber(reel.commentsCount)}</span>
                  </button>

                  <button
                    type="button"
                    className="tr-reel-act"
                    aria-label="Share Reel"
                    onClick={() => {
                      setShareQuery('');
                      setShareReel(reel);
                    }}
                  >
                    <ShareArrowIcon size={24} />
                    {reel.sharesCount > 0 && <span>{formatCompactNumber(reel.sharesCount)}</span>}
                  </button>

                  <button
                    type="button"
                    className="tr-reel-act"
                    aria-label={isSaved ? 'Remove saved Reel' : 'Save Reel'}
                    onClick={() => handleToggleSave(reel.reelId)}
                  >
                    <BookmarkIcon active={isSaved} size={24} />
                  </button>

                  <button
                    type="button"
                    className="tr-reel-act"
                    aria-label="More options"
                    onClick={() => setOptionsReel(reel)}
                  >
                    <MoreDotsIcon size={22} />
                  </button>
                </div>

                {/* Bottom Creator Info & Caption */}
                <div className="tr-reel-meta">
                  <div className="tr-reel-creator">
                    <button
                      type="button"
                      className="tr-reel-creator-btn"
                      onClick={() => navigate(`/@${reel.username}`)}
                    >
                      <img src={reel.userAvatar || currentUser.avatar} alt={reel.username} />
                      <strong>{reel.username}</strong>
                      <VerifiedBadge size={13} />
                    </button>
                    {!isOwner && (
                      <button
                        type="button"
                        className={`tr-reel-follow-btn ${following ? 'is-following' : ''}`}
                        onClick={() => toggleFollow(reel.userId)}
                      >
                        {following ? 'Following' : 'Follow'}
                      </button>
                    )}
                  </div>

                  {reel.caption && (
                    <button
                      type="button"
                      className="tr-reel-caption"
                      onClick={() => void openComments(reel)}
                    >
                      {reel.caption.length > 96 ? `${reel.caption.slice(0, 96)}… more` : reel.caption}
                    </button>
                  )}

                  <div className="tr-reel-audio-row">
                    <button
                      type="button"
                      className="tr-reel-audio-pill"
                      onClick={() => {
                        if (reel.audioTrack) {
                          navigate(`/audio/${getSongSlug(reel.audioTrack)}`);
                        }
                      }}
                    >
                      <MusicNoteIcon size={12} />
                      <span>
                        {reel.audioTrack
                          ? `${reel.audioTrack.artist} · ${reel.audioTrack.title}`
                          : reel.audioName || 'Original Audio'}
                      </span>
                    </button>
                    {reel.pinStatus !== 'pinned' && (
                      <span className="tr-reel-pin-warn">
                        {reel.pinStatus === 'pinning' ? 'Pinning…' : 'Pin check needed'}
                      </span>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Comments & Caption Sheet */}
      {commentsReel && createPortal(
        <div className="rb-sheet-backdrop" role="dialog" aria-modal="true" onClick={() => setCommentsReel(null)}>
          <div className="rb-sheet tr-reel-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="rb-sheet-handle" />
            <div className="tr-reel-sheet-head">
              <strong>Comments</strong>
              <button type="button" className="tr-icon-btn" onClick={() => setCommentsReel(null)}>
                <CloseIcon size={18} />
              </button>
            </div>
            {commentsReel.caption && (
              <div className="tr-reel-sheet-cap">
                <strong>@{commentsReel.username}</strong> {commentsReel.caption}
              </div>
            )}
            <div className="tr-reel-comments-list">
              {commentsLoading ? (
                <p className="tr-reel-comments-empty">Loading comments…</p>
              ) : commentsList.length === 0 ? (
                <p className="tr-reel-comments-empty">No comments yet. Start the conversation!</p>
              ) : (
                commentsList.map((c) => (
                  <div key={c.id} className="tr-reel-comment-row">
                    <img src={c.authorAvatar || currentUser.avatar} alt={c.authorUsername} />
                    <div>
                      <strong>@{c.authorUsername}</strong>
                      <p>{c.text}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <form className="tr-reel-comment-form" onSubmit={(e) => void submitComment(e)}>
              <input
                type="text"
                placeholder="What do you think of this?"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
              />
              <button type="submit" disabled={!commentDraft.trim()}>Post</button>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Options Bottom Sheet (No Meta AI box) */}
      {optionsReel && createPortal(
        <div className="rb-sheet-backdrop" role="dialog" aria-modal="true" onClick={() => setOptionsReel(null)}>
          <div className="rb-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="rb-sheet-handle" />
            <h3 className="tr-sheet-title">About this reel</h3>
            <div className="tr-action-sheet">
              <div className="tr-action-group">
                <div className="tr-action-row" style={{ cursor: 'default' }}>
                  <span>
                    <strong style={{ display: 'block', fontSize: 13.5 }}>IPFS Pin Status</strong>
                    <small style={{ color: 'var(--rb-ink-2)' }}>
                      {optionsReel.pinStatus} · CID {optionsReel.videoCid.slice(0, 12)}…
                    </small>
                  </span>
                  <button
                    type="button"
                    className="tr-seg-btn"
                    onClick={() => {
                      void verifyReelPinViaBackend(optionsReel.reelId)
                        .then((r) => showToast(`Pin status: ${r.status}`))
                        .catch(() => showToast('Pin check requires configured backend'));
                    }}
                  >
                    Verify
                  </button>
                </div>
                {optionsReel.audioTrack && (
                  <button
                    type="button"
                    className="tr-action-row"
                    onClick={() => {
                      const slug = getSongSlug(optionsReel.audioTrack!);
                      setOptionsReel(null);
                      navigate(`/audio/${slug}`);
                    }}
                  >
                    <span>Audio · {optionsReel.audioTrack.title}</span>
                    <MusicNoteIcon size={17} />
                  </button>
                )}
                <button
                  type="button"
                  className="tr-action-row"
                  onClick={() => {
                    const nextIdx = (SPEEDS.indexOf(speed) + 1) % SPEEDS.length;
                    setSpeed(SPEEDS[nextIdx]);
                    showToast(`Playback speed: ${SPEEDS[nextIdx]}x`);
                  }}
                >
                  <span>Playback speed</span>
                  <span style={{ fontWeight: 700 }}>{speed}x</span>
                </button>
                <button
                  type="button"
                  className="tr-action-row"
                  onClick={() => {
                    navigator.clipboard?.writeText(reelShareUrl(optionsReel)).catch(() => {});
                    showToast('Reel link copied');
                    setOptionsReel(null);
                  }}
                >
                  <span>Copy link</span>
                  <LinkChainIcon size={17} />
                </button>
              </div>
              {optionsReel.userId === currentUser.id && (
                <div className="tr-action-group">
                  <button
                    type="button"
                    className="tr-action-row is-danger"
                    disabled={deleting}
                    onClick={() => void handleDeleteReel(optionsReel)}
                  >
                    <span>{deleting ? 'Removing & unpinning…' : 'Delete Reel & request unpin'}</span>
                    <TrashIcon size={17} />
                  </button>
                  <p style={{ margin: '6px 14px 10px', fontSize: 11.5, color: 'var(--rb-ink-2)', lineHeight: 1.35 }}>
                    Unpinning removes the Reel from our provider. Copies cached on other IPFS nodes or gateways may persist temporarily.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Share Sheet (NO Watch on TV / Cast, NO Meta AI) */}
      {shareReel && createPortal(
        <div className="rb-sheet-backdrop" role="dialog" aria-modal="true" onClick={() => setShareReel(null)}>
          <div className="rb-sheet tr-reel-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="rb-sheet-handle" />
            <div className="tr-settings-search-row" style={{ margin: '0 0 12px' }}>
              <SearchIcon size={15} />
              <input
                type="search"
                placeholder="Search friends to send…"
                value={shareQuery}
                onChange={(e) => setShareQuery(e.target.value)}
              />
            </div>
            <div className="tr-reel-share-grid">
              {shareFriends.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className="tr-reel-share-user"
                  onClick={() => {
                    const tid = startOrOpenThread(u.id);
                    void sendMessage(tid, {
                      recipientId: u.id,
                      text: `🎬 Reel by @${shareReel.username}: ${reelShareUrl(shareReel)}`,
                    });
                    void recordReelShare(shareReel.reelId);
                    setShareReel(null);
                    showToast(`Sent to @${u.username}`);
                  }}
                >
                  <img src={u.avatar} alt={u.username} />
                  <span>{u.username}</span>
                </button>
              ))}
            </div>
            <div className="tr-reel-share-bar">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(reelShareUrl(shareReel)).catch(() => {});
                  void recordReelShare(shareReel.reelId);
                  showToast('Reel link copied');
                  setShareReel(null);
                }}
              >
                <span className="tr-reel-share-circle"><LinkChainIcon size={19} /></span>
                <small>Copy link</small>
              </button>
              <button
                type="button"
                onClick={() => {
                  const url = reelShareUrl(shareReel);
                  void recordReelShare(shareReel.reelId);
                  if (navigator.share) {
                    void navigator.share({ title: `Reel by @${shareReel.username}`, url }).catch(() => {});
                  } else {
                    navigator.clipboard?.writeText(url).catch(() => {});
                    showToast('Reel link copied');
                  }
                  setShareReel(null);
                }}
              >
                <span className="tr-reel-share-circle"><ShareArrowIcon size={19} /></span>
                <small>Share</small>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

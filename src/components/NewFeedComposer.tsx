import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { useSettings } from '../context/SettingsContext';
import { uploadMediaFile } from '../services/mediaStorage';
import {
  attachSongToCaption,
  extractSongFromCaption,
  getCachedSongBySlug,
  type SongTrack,
} from '../services/musicService';
import { detectCurrentLocationName } from '../services/locationService';
import {
  CameraIcon,
  CloseIcon,
  DraftsIcon,
  GalleryIcon,
  GifBadgeIcon,
  MapPinIcon,
  MoreDotsIcon,
  MusicNoteIcon,
  PollIcon,
  QuoteIcon,
  SlidersIcon,
  StarIcon,
} from './Icons';
import { MusicPickerModal } from './MusicPickerModal';
import { GifPickerModal } from './GifPickerModal';
import { SongPill } from './SongPill';
import { SmartAutocomplete } from './SmartAutocomplete';

interface ThreadDraftItem {
  id: string;
  caption: string;
  photos: string[];
  song: SongTrack | null;
  snippet?: string;
}

type ReplyControl = 'anyone' | 'followers' | 'following' | 'mentioned';
type PostAudience = 'anyone' | 'feed_friends';

const MAX_THREADS = 3;
const MAX_POST_PHOTOS = 7;
const COMMUNITY_SUGGESTIONS = ['General', 'Tech', 'Design', 'Music', 'Travel', 'Movies', 'Gaming'];

export const NewFeedComposer: React.FC<{
  quotedPostId?: string;
  initialSongSlug?: string;
  initialLocation?: string;
}> = ({ quotedPostId, initialSongSlug, initialLocation }) => {
  const { db, currentUser, createPost, addComment, showToast, allHashtags } = useInstagram();
  const { navigate, goBack } = useRouter();
  const { pendingDraftToLoad, consumePendingDraft, saveDraft, deleteDraft } = useSettings();

  const [items, setItems] = useState<ThreadDraftItem[]>(() => [
    {
      id: 't1',
      caption: pendingDraftToLoad?.caption ?? '',
      photos: [],
      song: initialSongSlug ? getCachedSongBySlug(initialSongSlug) : null,
    },
  ]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [topic, setTopic] = useState(() => pendingDraftToLoad?.topic ?? '');
  const [showTopicPicker, setShowTopicPicker] = useState(false);
  const [location, setLocation] = useState(() => initialLocation ?? '');
  const [locating, setLocating] = useState(false);
  const [isGhost, setIsGhost] = useState(() => pendingDraftToLoad?.isGhost ?? false);
  const [draftId, setDraftId] = useState<string | undefined>(() => pendingDraftToLoad?.id);
  const [showPoll, setShowPoll] = useState(() =>
    Boolean(pendingDraftToLoad && pendingDraftToLoad.pollOptions.length >= 2)
  );
  const [pollOptions, setPollOptions] = useState<string[]>(() =>
    pendingDraftToLoad && pendingDraftToLoad.pollOptions.length >= 2
      ? pendingDraftToLoad.pollOptions
      : ['', '']
  );

  // Top-right & inline dropdown menus (Screenshots 3 & 4)
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const [attachMenuIdx, setAttachMenuIdx] = useState<number | null>(null);
  const [optionsSheetOpen, setOptionsSheetOpen] = useState(false);

  // Post options state (Screenshot 2 + requested options)
  const [replyControl, setReplyControl] = useState<ReplyControl>('anyone');
  const [reviewAndApprove, setReviewAndApprove] = useState(false);
  const [placesEnabled, setPlacesEnabled] = useState(Boolean(initialLocation));
  const [showOnYourProfile, setShowOnYourProfile] = useState(true);
  const [profileFollowEnabled, setProfileFollowEnabled] = useState(true);
  const [audience, setAudience] = useState<PostAudience>('anyone');
  const [aiLabel, setAiLabel] = useState(false);
  const [paidPartnership, setPaidPartnership] = useState(false);
  const [scheduleLabel, setScheduleLabel] = useState('');

  // Pickers
  const [musicOpen, setMusicOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pendingDraftToLoad) consumePendingDraft();
  }, [pendingDraftToLoad, consumePendingDraft]);

  useEffect(() => {
    const closeMenus = (e: MouseEvent) => {
      if (!(e.target as Element)?.closest('.nf-menu-anchor')) {
        setTopMenuOpen(false);
        setAttachMenuIdx(null);
      }
    };
    document.addEventListener('mousedown', closeMenus);
    return () => document.removeEventListener('mousedown', closeMenus);
  }, []);

  const quotedPost = quotedPostId ? db.posts.find((p) => p.id === quotedPostId) : undefined;

  const updateItem = (idx: number, patch: Partial<ThreadDraftItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addThreadItem = () => {
    if (items.length >= MAX_THREADS) {
      showToast('Up to 3 threads per post.');
      return;
    }
    const nextIdx = items.length;
    setItems((prev) => [...prev, { id: `t-${Date.now()}`, caption: '', photos: [], song: null }]);
    setActiveIdx(nextIdx);
  };

  const removeThreadItem = (idx: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
    setActiveIdx((curr) => Math.max(0, curr >= idx ? curr - 1 : curr));
  };

  const handleDetectLocation = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const geo = await detectCurrentLocationName();
      setLocation(geo.displayName);
      setPlacesEnabled(true);
      showToast(`Location set: ${geo.displayName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not detect location.');
    } finally {
      setLocating(false);
    }
  };

  const pickFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = items[activeIdx];
    if (!target) return;
    const remaining = Math.max(0, MAX_POST_PHOTOS - target.photos.length);
    const files = Array.from(e.target.files ?? []).slice(0, remaining);
    e.target.value = '';
    if (files.length === 0) return;
    setUploading(true);
    try {
      const purpose = files.length + target.photos.length > 1 ? 'carousel' : 'post';
      const uploaded = await Promise.all(files.map((f) => uploadMediaFile(f, purpose)));
      updateItem(activeIdx, {
        photos: [...target.photos, ...uploaded.map((u) => u.url)].slice(0, MAX_POST_PHOTOS),
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not attach image.');
    } finally {
      setUploading(false);
    }
  };

  const first = items[0];
  const hasAnyContent = items.some(
    (it) =>
      it.caption.trim().length > 0 ||
      it.photos.length > 0 ||
      Boolean(it.song) ||
      Boolean(it.snippet?.trim())
  );
  const canPublish =
    !posting &&
    !uploading &&
    (hasAnyContent ||
      Boolean(quotedPost) ||
      (showPoll && pollOptions.filter((o) => o.trim()).length >= 2));

  const buildText = (it: ThreadDraftItem) => {
    let body = it.caption.trim();
    if (it.snippet?.trim()) {
      body = `${body ? `${body}\n\n` : ''}${it.snippet.trim()}`;
    }
    return body;
  };

  const handlePublish = async () => {
    if (!canPublish) return;
    setPosting(true);
    try {
      const flags: string[] = [];
      if (aiLabel) flags.push('#AI');
      if (paidPartnership) flags.push('#PaidPartnership');
      const rawMain = `${buildText(first)}${flags.length ? `\n${flags.join(' ')}` : ''}`.trim();
      const finalTopic = isGhost ? 'Ghost' : topic.trim();

      const newPostId = await createPost({
        kind: first.photos.length > 1 ? 'carousel' : first.photos.length === 0 ? 'thread' : 'post',
        images: first.photos,
        aspect: '4/5',
        filter: 'normal',
        brightness: 1,
        contrast: 1,
        saturate: 1,
        caption: attachSongToCaption(rawMain, first.song, 2200),
        topic: finalTopic,
        location: placesEnabled ? location.trim() : '',
        category: finalTopic || 'General',
        quotedPostId: quotedPost?.id,
        pollOptions: showPoll ? pollOptions.filter((o) => o.trim()) : undefined,
        commentsDisabled: false,
      });

      // Chain threads 2/3 and 3/3 as connected replies directly beneath the main post
      if (newPostId && items.length > 1) {
        for (let i = 1; i < items.length; i += 1) {
          const textPart = buildText(items[i]);
          if (textPart) {
            await addComment(newPostId, textPart.slice(0, 500));
          }
        }
      }

      if (draftId) deleteDraft(draftId);
      if (scheduleLabel) {
        showToast(`Published (schedule note: ${scheduleLabel})`);
      }
      navigate(isGhost ? '/ghost' : '/');
    } catch {
      // handled with toast inside createPost
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="nf-page">
      {/* Top Header matching Screenshot 1: X | New Feed | Drafts | (...) */}
      <header className="nf-head">
        <button
          type="button"
          className="nf-icon-btn"
          aria-label="Close"
          onClick={() => goBack('/')}
        >
          <CloseIcon size={24} />
        </button>
        <h1 className="nf-title">{isGhost ? 'Ghost post' : 'New Feed'}</h1>
        <div className="nf-head-actions">
          <button
            type="button"
            className="nf-icon-btn"
            aria-label="Save draft"
            title="Drafts"
            onClick={() => {
              const saved = saveDraft(
                { caption: first.caption, topic, isGhost, pollOptions: showPoll ? pollOptions : [] },
                draftId
              );
              setDraftId(saved.id);
              showToast('Saved to drafts');
              navigate('/drafts');
            }}
          >
            <DraftsIcon size={20} />
          </button>

          <div className="nf-menu-anchor">
            <button
              type="button"
              className="nf-icon-btn is-ring"
              aria-label="More post options"
              onClick={() => {
                setTopMenuOpen((v) => !v);
                setAttachMenuIdx(null);
              }}
            >
              <MoreDotsIcon size={18} />
            </button>

            {topMenuOpen && (
              <div className="nf-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTopMenuOpen(false);
                    navigate('/close-friends');
                  }}
                >
                  <span>Edit Feed Friends</span>
                  <StarIcon size={17} />
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setAiLabel((v) => !v);
                    setTopMenuOpen(false);
                    showToast(!aiLabel ? 'AI label added' : 'AI label removed');
                  }}
                >
                  <span>{aiLabel ? 'AI label: ON' : 'Add AI label'}</span>
                  {aiLabel && <span className="nf-dot-on" />}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setPaidPartnership((v) => !v);
                    setTopMenuOpen(false);
                    showToast(!paidPartnership ? 'Marked as paid partnership' : 'Removed partnership label');
                  }}
                >
                  <span>{paidPartnership ? 'Paid partnership: ON' : 'Mark as paid partnership'}</span>
                  {paidPartnership && <span className="nf-dot-on" />}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTopMenuOpen(false);
                    const next = scheduleLabel ? '' : 'Today, 9:00 PM';
                    setScheduleLabel(next);
                    showToast(next ? `Reminder set: ${next}` : 'Schedule cleared');
                  }}
                >
                  <span>{scheduleLabel ? `Scheduled: ${scheduleLabel}` : 'Schedule…'}</span>
                  <span className="nf-clock">◔</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Scrollable Multi-Thread Feed Composer Body */}
      <div className="nf-body">
        {items.map((item, idx) => {
          const isActive = activeIdx === idx;
          const isLast = idx === items.length - 1;
          return (
            <div key={item.id} className="nf-thread-row" onClick={() => setActiveIdx(idx)}>
              {/* Left Avatar + Connecting Spine Line */}
              <div className="nf-spine-col">
                <img src={currentUser.avatar} alt={currentUser.username} className="nf-avatar" draggable={false} />
                <span className="nf-spine-line" />
              </div>

              {/* Right Content Column */}
              <div className="nf-content-col">
                <div className="nf-author-row">
                  <strong>{currentUser.username}</strong>
                  {idx === 0 && (
                    <div className="nf-topic-strip no-scrollbar">
                      <span className="nf-chev">›</span>
                      <button
                        type="button"
                        className={`nf-topic-chip ${topic ? 'is-selected' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowTopicPicker((v) => !v);
                        }}
                      >
                        {topic || '+ Tag community'}
                      </button>
                      {COMMUNITY_SUGGESTIONS.slice(0, 3).map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`nf-topic-chip ${topic === c ? 'is-selected' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setTopic(topic === c ? '' : c);
                          }}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                  {items.length > 1 && (
                    <button
                      type="button"
                      className="nf-remove-thread"
                      aria-label={`Remove thread ${idx + 1}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeThreadItem(idx);
                      }}
                    >
                      <CloseIcon size={16} />
                    </button>
                  )}
                </div>

                {idx === 0 && showTopicPicker && (
                  <input
                    type="text"
                    className="nf-topic-input"
                    placeholder="Type community or topic…"
                    maxLength={32}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                  />
                )}

                <div className="nf-text-wrap">
                  <SmartAutocomplete
                    value={item.caption}
                    users={db.users}
                    hashtags={allHashtags}
                    onSelect={(next) => updateItem(idx, { caption: next })}
                    position="below"
                  />
                  <textarea
                    className="nf-textarea"
                    rows={item.caption.includes('\n') ? 3 : 2}
                    maxLength={idx === 0 ? 2200 : 500}
                    placeholder={idx === 0 ? "What's new?" : 'Say more…'}
                    value={item.caption}
                    onChange={(e) => updateItem(idx, { caption: e.target.value })}
                    autoFocus={idx === activeIdx}
                  />
                  {items.length > 1 && (
                    <span className="nf-counter-pill">
                      {idx + 1}/{MAX_THREADS}
                    </span>
                  )}
                </div>

                {item.snippet !== undefined && (
                  <div className="nf-snippet-box">
                    <textarea
                      rows={2}
                      maxLength={320}
                      placeholder="Write a highlighted snippet…"
                      value={item.snippet}
                      onChange={(e) => updateItem(idx, { snippet: e.target.value })}
                    />
                    <button
                      type="button"
                      aria-label="Remove snippet"
                      onClick={() => updateItem(idx, { snippet: undefined })}
                    >
                      <CloseIcon size={12} />
                    </button>
                  </div>
                )}

                {item.song && (
                  <div style={{ margin: '6px 0' }}>
                    <SongPill song={item.song} onRemove={() => updateItem(idx, { song: null })} />
                  </div>
                )}

                {idx === 0 && location && (
                  <div className="nf-loc-chip">
                    <MapPinIcon size={13} />
                    <span>{location}</span>
                    <button type="button" onClick={() => setLocation('')} aria-label="Remove location">
                      <CloseIcon size={11} />
                    </button>
                  </div>
                )}

                {item.photos.length > 0 && (
                  <div className="nf-media-strip no-scrollbar">
                    {item.photos.map((src, pIdx) => (
                      <div key={`${pIdx}-${src.slice(-8)}`} className="nf-media-card">
                        <img src={src} alt={`Attachment ${pIdx + 1}`} draggable={false} />
                        <button
                          type="button"
                          aria-label="Remove photo"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateItem(idx, {
                              photos: item.photos.filter((_, i) => i !== pIdx),
                            });
                          }}
                        >
                          <CloseIcon size={12} />
                        </button>
                      </div>
                    ))}
                    {item.photos.length < MAX_POST_PHOTOS && (
                      <button
                        type="button"
                        className="nf-media-add"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveIdx(idx);
                          fileRef.current?.click();
                        }}
                      >
                        +
                      </button>
                    )}
                  </div>
                )}

                {idx === 0 && showPoll && (
                  <div className="nf-poll-box">
                    {pollOptions.map((opt, pIdx) => (
                      <input
                        key={pIdx}
                        type="text"
                        maxLength={60}
                        placeholder={`Option ${pIdx + 1}`}
                        value={opt}
                        onChange={(e) =>
                          setPollOptions((prev) => prev.map((v, i) => (i === pIdx ? e.target.value : v)))
                        }
                      />
                    ))}
                    <div className="nf-poll-actions">
                      {pollOptions.length < 4 ? (
                        <button type="button" onClick={() => setPollOptions((p) => [...p, ''])}>
                          + Add option
                        </button>
                      ) : <span />}
                      <button
                        type="button"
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

                {idx === 0 && quotedPost && (
                  <div className="hy-quote-card" style={{ margin: '8px 0' }}>
                    <p className="hy-quote-text">
                      {extractSongFromCaption(quotedPost.caption).text.slice(0, 180)}
                    </p>
                  </div>
                )}

                {/* Inline Attachment Toolbar matching Screenshots 1 & 4 */}
                {(isActive || isLast) && (
                  <div className="nf-inline-tools">
                    <button
                      type="button"
                      aria-label="Attach photos (up to 7)"
                      disabled={item.photos.length >= MAX_POST_PHOTOS}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveIdx(idx);
                        fileRef.current?.click();
                      }}
                    >
                      <GalleryIcon size={21} />
                    </button>
                    <button
                      type="button"
                      aria-label="Camera"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveIdx(idx);
                        camRef.current?.click();
                      }}
                    >
                      <CameraIcon size={21} />
                    </button>
                    <button
                      type="button"
                      aria-label="Add GIF"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveIdx(idx);
                        setGifOpen(true);
                      }}
                    >
                      <GifBadgeIcon size={22} />
                    </button>
                    <button
                      type="button"
                      aria-label="Add music"
                      className={item.song ? 'is-active' : ''}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveIdx(idx);
                        setMusicOpen(true);
                      }}
                    >
                      <MusicNoteIcon size={20} />
                    </button>

                    <div className="nf-menu-anchor">
                      <button
                        type="button"
                        aria-label="More attachment options"
                        className="nf-inline-more"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveIdx(idx);
                          setAttachMenuIdx(attachMenuIdx === idx ? null : idx);
                          setTopMenuOpen(false);
                        }}
                      >
                        <MoreDotsIcon size={17} />
                      </button>

                      {attachMenuIdx === idx && (
                        <div className="nf-dropdown is-inline" role="menu">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAttachMenuIdx(null);
                              updateItem(idx, { snippet: item.snippet ?? '' });
                            }}
                          >
                            <span>Snippet</span>
                            <DraftsIcon size={17} />
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAttachMenuIdx(null);
                              showToast('Tip: tap Quote on any feed post to quote it.');
                            }}
                          >
                            <span>Quote</span>
                            <QuoteIcon size={17} />
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAttachMenuIdx(null);
                              setShowPoll((v) => !v);
                            }}
                          >
                            <span>Poll</span>
                            <PollIcon size={17} />
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAttachMenuIdx(null);
                              void handleDetectLocation();
                            }}
                          >
                            <span>Location</span>
                            <MapPinIcon size={17} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Add to Feed Row (Up to 3 threads connected) */}
        <button
          type="button"
          className="nf-add-row"
          disabled={items.length >= MAX_THREADS}
          onClick={addThreadItem}
        >
          <img src={currentUser.avatar} alt="" className="nf-mini-avatar" draggable={false} />
          <span>
            {items.length >= MAX_THREADS
              ? 'Maximum 3 threads reached'
              : `Add to Feed${items.length > 1 ? ` (${items.length}/${MAX_THREADS})` : ''}`}
          </span>
        </button>

        {/* Active Label Pills */}
        {(aiLabel || paidPartnership || isGhost) && (
          <div className="nf-flags-row">
            {isGhost && <span className="nf-flag-pill">Ghost 24h</span>}
            {aiLabel && <span className="nf-flag-pill">AI label</span>}
            {paidPartnership && <span className="nf-flag-pill">Paid partnership</span>}
          </div>
        )}
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => void pickFiles(e)}
      />
      <input
        ref={camRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={(e) => void pickFiles(e)}
      />

      {/* Sticky Bottom Bar matching Screenshot 1 */}
      <footer className="nf-foot">
        <div className="nf-foot-left">
          <button
            type="button"
            className="nf-sliders-btn"
            aria-label="Post options"
            onClick={() => setOptionsSheetOpen(true)}
          >
            <SlidersIcon size={20} />
          </button>
          <button
            type="button"
            className="nf-ghost-toggle"
            aria-label="Toggle Ghost 24h"
            onClick={() => setIsGhost((v) => !v)}
          >
            {isGhost ? '24h' : 'Feed'}
          </button>
        </div>

        <div className="nf-foot-right">
          <button
            type="button"
            className="nf-aud-pill"
            onClick={() => setAudience((a) => (a === 'anyone' ? 'feed_friends' : 'anyone'))}
          >
            <StarIcon size={14} filled={audience === 'feed_friends'} />
            <span>{audience === 'feed_friends' ? 'Feed Friends' : 'Anyone'}</span>
          </button>

          <button
            id="nf-post-submit-btn"
            type="button"
            className={`nf-post-btn ${canPublish ? 'is-ready' : ''}`}
            disabled={!canPublish}
            onClick={() => void handlePublish()}
          >
            {posting ? 'Posting…' : uploading ? '…' : 'Post'}
          </button>
        </div>
      </footer>

      {/* Post Options Bottom Sheet matching Screenshot 2 + requested options */}
      {optionsSheetOpen &&
        createPortal(
          <div
            className="fn-sheet-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Post options"
            onClick={() => setOptionsSheetOpen(false)}
          >
            <div className="nf-opt-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="rb-sheet-handle" />
              <h3>Post options</h3>

              <span className="nf-opt-label">Who can reply and quote</span>
              <div className="nf-opt-card">
                {(
                  [
                    { id: 'anyone', label: 'Anyone' },
                    { id: 'followers', label: 'Your followers' },
                    { id: 'following', label: 'Profiles you follow' },
                    { id: 'mentioned', label: 'Profiles you mention' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="nf-opt-radio-row"
                    onClick={() => setReplyControl(opt.id)}
                  >
                    <span>{opt.label}</span>
                    <span className={`fn-radio ${replyControl === opt.id ? 'is-on' : ''}`} />
                  </button>
                ))}
              </div>

              <div className="nf-opt-card">
                <button
                  type="button"
                  className="nf-opt-toggle-row"
                  onClick={() => setReviewAndApprove((v) => !v)}
                >
                  <span>Review and Approve</span>
                  <span className={`nf-switch ${reviewAndApprove ? 'is-on' : ''}`} />
                </button>
                <button
                  type="button"
                  className="nf-opt-toggle-row"
                  onClick={() => {
                    const next = !placesEnabled;
                    setPlacesEnabled(next);
                    if (next && !location) void handleDetectLocation();
                  }}
                >
                  <span>Places{location ? ` · ${location.split(',')[0]}` : ''}</span>
                  <span className={`nf-switch ${placesEnabled ? 'is-on' : ''}`} />
                </button>
                <button
                  type="button"
                  className="nf-opt-toggle-row"
                  onClick={() => setShowOnYourProfile((v) => !v)}
                >
                  <span>Your Profile</span>
                  <span className={`nf-switch ${showOnYourProfile ? 'is-on' : ''}`} />
                </button>
                <button
                  type="button"
                  className="nf-opt-toggle-row"
                  onClick={() => setProfileFollowEnabled((v) => !v)}
                >
                  <span>Profile Follow</span>
                  <span className={`nf-switch ${profileFollowEnabled ? 'is-on' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                className="nf-done-btn"
                onClick={() => setOptionsSheetOpen(false)}
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}

      <MusicPickerModal
        open={musicOpen}
        onClose={() => setMusicOpen(false)}
        onSelect={(song) => updateItem(activeIdx, { song })}
      />

      <GifPickerModal
        open={gifOpen}
        onClose={() => setGifOpen(false)}
        onSelect={(gifUrl) => {
          const target = items[activeIdx];
          if (!target) return;
          updateItem(activeIdx, { photos: [...target.photos, gifUrl].slice(0, MAX_POST_PHOTOS) });
        }}
      />
    </div>
  );
};

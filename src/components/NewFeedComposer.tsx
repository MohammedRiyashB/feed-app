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
import { subscribeCommunities, type Community } from '../services/communitiesService';
import {
  AtMentionIcon,
  CalendarIcon,
  CameraIcon,
  ChevronIcon,
  CloseIcon,
  DraftsIcon,
  GalleryIcon,
  GifBadgeIcon,
  GlobeIcon,
  LiveBoxIcon,
  MapPinIcon,
  MoreDotsIcon,
  MusicNoteIcon,
  PlusIcon,
  PollIcon,
  SlidersIcon,
  SpacesPlusIcon,
  StarIcon,
  UserCheckIcon,
  UsersIcon,
  VerifiedBadge,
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

type ReplyControl = 'everyone' | 'verified' | 'following' | 'mentioned' | 'mutuals';

const MAX_THREADS = 3;
const MAX_POST_PHOTOS = 7;

const REPLY_OPTIONS: Array<{
  id: ReplyControl;
  label: string;
  shortLabel: string;
}> = [
  { id: 'everyone', label: 'Everyone', shortLabel: 'Everyone can reply' },
  { id: 'verified', label: 'Verified accounts', shortLabel: 'Verified accounts can reply' },
  { id: 'following', label: 'Accounts you follow', shortLabel: 'Accounts you follow can reply' },
  { id: 'mentioned', label: 'Only accounts you mention', shortLabel: 'Mentioned accounts can reply' },
  {
    id: 'mutuals',
    label: 'Accounts you follow and who they follow',
    shortLabel: 'Connected accounts can reply',
  },
];

function renderReplyIcon(id: ReplyControl) {
  switch (id) {
    case 'verified':
      return <VerifiedBadge size={18} />;
    case 'following':
      return <UserCheckIcon size={18} />;
    case 'mentioned':
      return <AtMentionIcon size={18} />;
    case 'mutuals':
      return <UsersIcon size={18} />;
    default:
      return <GlobeIcon size={18} />;
  }
}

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
  const [communities, setCommunities] = useState<Community[]>([]);
  const [audienceChoice, setAudienceChoice] = useState<string>('everyone'); // 'everyone' | 'close_friends' | community.name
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

  // Sheets & Pickers matching X/Twitter reference screenshots
  const [audienceSheetOpen, setAudienceSheetOpen] = useState(false);
  const [replySheetOpen, setReplySheetOpen] = useState(false);
  const [liveSheetOpen, setLiveSheetOpen] = useState(false);
  const [optionsSheetOpen, setOptionsSheetOpen] = useState(false);
  const [topMenuOpen, setTopMenuOpen] = useState(false);

  const [replyControl, setReplyControl] = useState<ReplyControl>('everyone');
  const [pendingReplyControl, setPendingReplyControl] = useState<ReplyControl>('everyone');
  const [reviewAndApprove, setReviewAndApprove] = useState(false);
  const [placesEnabled, setPlacesEnabled] = useState(Boolean(initialLocation));
  const [showOnYourProfile, setShowOnYourProfile] = useState(true);
  const [profileFollowEnabled, setProfileFollowEnabled] = useState(true);
  const [scheduleLabel, setScheduleLabel] = useState('');

  const [musicOpen, setMusicOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [kbInset, setKbInset] = useState(0);

  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const syncKeyboard = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
      setKbInset(inset);
    };
    syncKeyboard();
    vv.addEventListener('resize', syncKeyboard);
    vv.addEventListener('scroll', syncKeyboard);
    window.addEventListener('resize', syncKeyboard);
    return () => {
      vv.removeEventListener('resize', syncKeyboard);
      vv.removeEventListener('scroll', syncKeyboard);
      window.removeEventListener('resize', syncKeyboard);
    };
  }, []);

  useEffect(() => {
    return subscribeCommunities(setCommunities);
  }, []);

  useEffect(() => {
    if (pendingDraftToLoad) consumePendingDraft();
  }, [pendingDraftToLoad, consumePendingDraft]);

  useEffect(() => {
    const closeMenus = (e: MouseEvent) => {
      if (!(e.target as Element)?.closest('.nf-menu-anchor')) {
        setTopMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', closeMenus);
    return () => document.removeEventListener('mousedown', closeMenus);
  }, []);

  const quotedPost = quotedPostId ? db.posts.find((p) => p.id === quotedPostId) : undefined;
  const activeItem = items[activeIdx] ?? items[0];
  const first = items[0];
  const isMulti = items.length > 1;
  const maxChars = activeIdx === 0 ? 2200 : 500;
  const charPct = Math.min(100, Math.round((activeItem.caption.length / maxChars) * 100));
  const hasStartedTyping = items.some((it) => it.caption.trim().length > 0 || it.photos.length > 0 || Boolean(it.song));

  const updateItem = (idx: number, patch: Partial<ThreadDraftItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addThreadItem = () => {
    if (items.length >= MAX_THREADS) {
      showToast('Maximum 3 posts per session');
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

  const audienceDisplayLabel =
    audienceChoice === 'everyone'
      ? 'Everyone'
      : audienceChoice === 'close_friends'
      ? 'Close Friends'
      : audienceChoice;

  const activeReplyMeta =
    REPLY_OPTIONS.find((r) => r.id === replyControl) ?? REPLY_OPTIONS[0];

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
      const finalTopic = isGhost
        ? 'Ghost'
        : audienceChoice !== 'everyone' && audienceChoice !== 'close_friends'
        ? audienceChoice
        : '';

      const newPostId = await createPost({
        kind: first.photos.length > 1 ? 'carousel' : first.photos.length === 0 ? 'thread' : 'post',
        images: first.photos,
        aspect: '4/5',
        filter: 'normal',
        brightness: 1,
        contrast: 1,
        saturate: 1,
        caption: attachSongToCaption(buildText(first), first.song, 2200),
        topic: finalTopic,
        location: placesEnabled ? location.trim() : '',
        category: finalTopic || 'General',
        quotedPostId: quotedPost?.id,
        pollOptions: showPoll ? pollOptions.filter((o) => o.trim()) : undefined,
        commentsDisabled: false,
      });

      // Chain posts 2 & 3 seamlessly underneath the main post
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
        showToast(`Posted with reminder (${scheduleLabel})`);
      }
      navigate(isGhost ? '/ghost' : '/');
    } catch {
      // handled inside createPost
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="xcomp-page" data-no-swipe="true">
      {/* X/Twitter-exact Top Header: X | Drafts/More | Blue Post / Post all pill */}
      <header className="xcomp-head">
        <button
          type="button"
          className="xcomp-icon-btn"
          aria-label="Close"
          onClick={() => goBack('/')}
        >
          <CloseIcon size={24} />
        </button>

        <div className="xcomp-head-right">
          <button
            type="button"
            className="xcomp-icon-btn"
            aria-label="Save draft"
            title="Save draft"
            onClick={() => {
              const saved = saveDraft(
                { caption: first.caption, topic: audienceDisplayLabel, isGhost, pollOptions: showPoll ? pollOptions : [] },
                draftId
              );
              setDraftId(saved.id);
              showToast('Saved to drafts');
              navigate('/drafts');
            }}
          >
            <DraftsIcon size={19} />
          </button>

          <div className="nf-menu-anchor">
            <button
              type="button"
              className="xcomp-icon-btn"
              aria-label="More post tools"
              onClick={() => setTopMenuOpen((v) => !v)}
            >
              <MoreDotsIcon size={20} />
            </button>
            {topMenuOpen && (
              <div className="nf-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTopMenuOpen(false);
                    setMusicOpen(true);
                  }}
                >
                  <span>Add music</span>
                  <MusicNoteIcon size={17} />
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTopMenuOpen(false);
                    void handleDetectLocation();
                  }}
                >
                  <span>Add location</span>
                  <MapPinIcon size={17} />
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTopMenuOpen(false);
                    setShowPoll((v) => !v);
                  }}
                >
                  <span>{showPoll ? 'Remove poll' : 'Add poll'}</span>
                  <PollIcon size={17} />
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTopMenuOpen(false);
                    setIsGhost((v) => !v);
                  }}
                >
                  <span>{isGhost ? 'Ghost 24h: ON' : 'Ghost 24h post'}</span>
                  {isGhost && <span className="nf-dot-on" />}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setTopMenuOpen(false);
                    setOptionsSheetOpen(true);
                  }}
                >
                  <span>Post options</span>
                  <SlidersIcon size={17} />
                </button>
              </div>
            )}
          </div>

          <button
            id="nf-post-submit-btn"
            type="button"
            className={`xcomp-post-pill ${canPublish ? 'is-ready' : ''}`}
            disabled={!canPublish}
            onClick={() => void handlePublish()}
          >
            {posting ? 'Posting…' : uploading ? '…' : isMulti ? 'Post all' : 'Post'}
          </button>
        </div>
      </header>

      {/* Main Scrollable Composer Body (1–3 connected posts) */}
      <div
        className="xcomp-body"
        style={{ paddingBottom: kbInset > 0 ? `${kbInset + 96}px` : '96px' }}
      >
        {items.map((item, idx) => {
          const isActive = activeIdx === idx;
          const isLast = idx === items.length - 1;
          return (
            <div
              key={item.id}
              className={`xcomp-row ${isActive ? 'is-active' : 'is-dim'}`}
              onClick={() => setActiveIdx(idx)}
            >
              <div className="xcomp-gutter">
                <img src={currentUser.avatar} alt={currentUser.username} className="xcomp-avatar" draggable={false} />
                {!isLast && <span className="xcomp-spine" />}
              </div>

              <div className="xcomp-col">
                {idx === 0 && (
                  <div className="xcomp-aud-row">
                    <button
                      type="button"
                      className={`xcomp-aud-pill ${audienceChoice === 'close_friends' ? 'is-green' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setAudienceSheetOpen(true);
                      }}
                    >
                      <span>{audienceDisplayLabel}</span>
                      <ChevronIcon dir="down" size={14} />
                    </button>
                    {isGhost && <span className="nf-flag-pill">Ghost 24h</span>}
                    {scheduleLabel && <span className="nf-flag-pill">{scheduleLabel}</span>}
                  </div>
                )}

                <div className="xcomp-text-wrap">
                  <SmartAutocomplete
                    value={item.caption}
                    users={db.users}
                    hashtags={allHashtags}
                    onSelect={(next) => updateItem(idx, { caption: next })}
                    position="below"
                  />
                  <textarea
                    className="xcomp-textarea"
                    rows={isMulti ? 2 : 4}
                    maxLength={idx === 0 ? 2200 : 500}
                    placeholder={idx === 0 ? "What’s happening?" : 'Add another post'}
                    value={item.caption}
                    onChange={(e) => updateItem(idx, { caption: e.target.value })}
                    autoFocus={idx === activeIdx}
                  />
                  {items.length > 1 && idx > 0 && (
                    <button
                      type="button"
                      className="xcomp-rm-btn"
                      aria-label={`Remove post ${idx + 1}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeThreadItem(idx);
                      }}
                    >
                      <CloseIcon size={18} />
                    </button>
                  )}
                </div>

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
                  <div className="nf-media-strip no-scrollbar" data-no-swipe="true">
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
                        <PlusIcon size={20} />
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
              </div>
            </div>
          );
        })}
      </div>

      {/* Hidden File Inputs */}
      <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={(e) => void pickFiles(e)} />
      <input ref={camRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={(e) => void pickFiles(e)} />

      {/* X/Twitter-exact Compact Dock anchored dynamically flush above mobile keyboard */}
      <footer
        className="xcomp-dock is-compact"
        style={
          kbInset > 0
            ? {
                bottom: `${kbInset}px`,
                paddingBottom: '2px',
              }
            : undefined
        }
      >
        <div className="xcomp-reply-bar">
          <button
            type="button"
            className="xcomp-reply-trigger"
            onClick={() => {
              setPendingReplyControl(replyControl);
              setReplySheetOpen(true);
            }}
          >
            {renderReplyIcon(replyControl)}
            <span>{activeReplyMeta.shortLabel}</span>
          </button>
        </div>

        <div className="xcomp-toolbar">
          <div className="xcomp-tools-left">
            <button
              type="button"
              aria-label="Gallery photos"
              disabled={activeItem.photos.length >= MAX_POST_PHOTOS}
              onClick={() => fileRef.current?.click()}
            >
              <GalleryIcon size={21} />
            </button>
            <button type="button" aria-label="Camera" onClick={() => camRef.current?.click()}>
              <CameraIcon size={21} />
            </button>
            <button
              type="button"
              aria-label="Add music"
              className={activeItem.song ? 'is-active' : ''}
              onClick={() => setMusicOpen(true)}
            >
              <MusicNoteIcon size={20} />
            </button>
            <button
              type="button"
              aria-label="Live Spaces"
              className="xcomp-live-btn"
              onClick={() => setLiveSheetOpen(true)}
            >
              <LiveBoxIcon size={22} />
            </button>
            <button type="button" aria-label="Add GIF" onClick={() => setGifOpen(true)}>
              <GifBadgeIcon size={22} />
            </button>
            <button
              type="button"
              aria-label="Schedule post"
              className={scheduleLabel ? 'is-active' : ''}
              onClick={() => {
                const next = scheduleLabel ? '' : 'Today, 9:00 PM';
                setScheduleLabel(next);
                showToast(next ? `Scheduled reminder: ${next}` : 'Schedule cleared');
              }}
            >
              <CalendarIcon size={19} />
            </button>
          </div>

          <div className="xcomp-tools-right">
            <span
              className={`xcomp-char-ring ${charPct >= 92 ? 'is-warn' : ''}`}
              aria-label={`${charPct}% characters used`}
              style={{
                background: `conic-gradient(${charPct >= 92 ? '#ef4444' : '#1d9bf0'} ${charPct}%, rgba(148,163,184,0.28) ${charPct}%)`,
              }}
            >
              <span />
            </span>

            <button
              id="xcomp-add-post-btn"
              type="button"
              className={`xcomp-plus-btn ${hasStartedTyping && items.length < MAX_THREADS ? 'is-vivid' : ''} ${items.length >= MAX_THREADS ? 'is-max' : ''}`}
              aria-label={`Add another post (${items.length}/${MAX_THREADS})`}
              title={items.length >= MAX_THREADS ? 'Max 3 posts reached' : 'Add another post'}
              disabled={items.length >= MAX_THREADS}
              onClick={addThreadItem}
            >
              <PlusIcon size={17} />
            </button>
          </div>
        </div>
      </footer>

      {/* Choose Audience Bottom Sheet (Everyone / Close Friends / Dynamic Communities) */}
      {audienceSheetOpen &&
        createPortal(
          <div className="rb-sheet-backdrop" role="dialog" aria-modal="true" aria-label="Choose audience" onClick={() => setAudienceSheetOpen(false)}>
            <div className="xcomp-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="xcomp-sheet-head">
                <h3>Choose audience</h3>
                <button type="button" className="xcomp-icon-btn" onClick={() => setAudienceSheetOpen(false)}>
                  <CloseIcon size={20} />
                </button>
              </div>
              <div className="xcomp-sheet-list">
                <button
                  type="button"
                  className="xcomp-sheet-row"
                  onClick={() => {
                    setAudienceChoice('everyone');
                    setAudienceSheetOpen(false);
                  }}
                >
                  <span className="xcomp-sheet-ic is-blue"><GlobeIcon size={20} /></span>
                  <span className="xcomp-sheet-copy">
                    <strong>Everyone</strong>
                    <small>Visible to everyone on Feed</small>
                  </span>
                  <span className={`xcomp-radio ${audienceChoice === 'everyone' ? 'is-on' : ''}`} />
                </button>

                <button
                  type="button"
                  className="xcomp-sheet-row"
                  onClick={() => {
                    setAudienceChoice('close_friends');
                    setAudienceSheetOpen(false);
                  }}
                >
                  <span className="xcomp-sheet-ic is-green"><StarIcon size={19} filled /></span>
                  <span className="xcomp-sheet-copy">
                    <strong>Close Friends</strong>
                    <small>Shared with your inner circle</small>
                  </span>
                  <span className={`xcomp-radio ${audienceChoice === 'close_friends' ? 'is-on' : ''}`} />
                </button>

                <div className="xcomp-sheet-sep">
                  <span>My Communities</span>
                  <button
                    type="button"
                    className="xcomp-link-sm"
                    onClick={() => {
                      setAudienceSheetOpen(false);
                      navigate('/communities');
                    }}
                  >
                    Explore all
                  </button>
                </div>

                {communities.slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="xcomp-sheet-row"
                    onClick={() => {
                      setAudienceChoice(c.name);
                      setAudienceSheetOpen(false);
                    }}
                  >
                    <span className="xcomp-sheet-ic" style={{ background: c.bannerGradient, color: '#fff', fontWeight: 800 }}>
                      {c.name.slice(0, 1)}
                    </span>
                    <span className="xcomp-sheet-copy">
                      <strong>{c.name}</strong>
                      <small>{c.memberIds.length + 1} members</small>
                    </span>
                    <span className={`xcomp-radio ${audienceChoice === c.name ? 'is-on' : ''}`} />
                  </button>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Who can reply? Bottom Sheet (Matches Screenshot 4 exactly) */}
      {replySheetOpen &&
        createPortal(
          <div className="rb-sheet-backdrop" role="dialog" aria-modal="true" aria-label="Who can reply?" onClick={() => setReplySheetOpen(false)}>
            <div className="xcomp-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="xcomp-sheet-head">
                <h3>Who can reply?</h3>
                <button type="button" className="xcomp-icon-btn" onClick={() => setReplySheetOpen(false)}>
                  <CloseIcon size={20} />
                </button>
              </div>
              <div className="xcomp-sheet-list">
                {REPLY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="xcomp-sheet-row"
                    onClick={() => setPendingReplyControl(opt.id)}
                  >
                    <span className="xcomp-sheet-ic is-plain">{renderReplyIcon(opt.id)}</span>
                    <span className="xcomp-sheet-copy">
                      <strong>{opt.label}</strong>
                    </span>
                    <span className={`xcomp-radio ${pendingReplyControl === opt.id ? 'is-on' : ''}`} />
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="xcomp-apply-btn"
                onClick={() => {
                  setReplyControl(pendingReplyControl);
                  setReplySheetOpen(false);
                  showToast(`Updated: ${REPLY_OPTIONS.find((r) => r.id === pendingReplyControl)?.shortLabel}`);
                }}
              >
                Apply
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Live Bottom Sheet (Matches Screenshot 6: Live -> Start a Space) */}
      {liveSheetOpen &&
        createPortal(
          <div className="rb-sheet-backdrop" role="dialog" aria-modal="true" aria-label="Live" onClick={() => setLiveSheetOpen(false)}>
            <div className="xcomp-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="xcomp-sheet-head">
                <h3>Live</h3>
                <button type="button" className="xcomp-icon-btn" onClick={() => setLiveSheetOpen(false)}>
                  <CloseIcon size={20} />
                </button>
              </div>
              <button
                type="button"
                className="xcomp-sheet-row"
                onClick={() => {
                  setLiveSheetOpen(false);
                  navigate('/spaces?create=1');
                }}
              >
                <span className="xcomp-sheet-ic is-purple"><SpacesPlusIcon size={21} /></span>
                <span className="xcomp-sheet-copy">
                  <strong>Start a Space</strong>
                  <small>Host live audio, record, or invite speakers</small>
                </span>
              </button>
              <button
                type="button"
                className="xcomp-sheet-row"
                onClick={() => {
                  setLiveSheetOpen(false);
                  navigate('/spaces');
                }}
              >
                <span className="xcomp-sheet-ic is-plain"><GlobeIcon size={20} /></span>
                <span className="xcomp-sheet-copy">
                  <strong>Explore Live Spaces</strong>
                  <small>Search and listen to active audio rooms</small>
                </span>
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Preserved Post Options Bottom Sheet */}
      {optionsSheetOpen &&
        createPortal(
          <div className="rb-sheet-backdrop" role="dialog" aria-modal="true" aria-label="Post options" onClick={() => setOptionsSheetOpen(false)}>
            <div className="nf-opt-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="rb-sheet-handle" />
              <h3>Post options</h3>
              <div className="nf-opt-card">
                <button type="button" className="nf-opt-toggle-row" onClick={() => setReviewAndApprove((v) => !v)}>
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
                <button type="button" className="nf-opt-toggle-row" onClick={() => setShowOnYourProfile((v) => !v)}>
                  <span>Your Profile</span>
                  <span className={`nf-switch ${showOnYourProfile ? 'is-on' : ''}`} />
                </button>
                <button type="button" className="nf-opt-toggle-row" onClick={() => setProfileFollowEnabled((v) => !v)}>
                  <span>Profile Follow</span>
                  <span className={`nf-switch ${profileFollowEnabled ? 'is-on' : ''}`} />
                </button>
              </div>
              <button type="button" className="nf-done-btn" onClick={() => setOptionsSheetOpen(false)}>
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

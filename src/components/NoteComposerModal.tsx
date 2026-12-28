import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from '../types/instagram';
import {
  playSongForSource,
  stopSongPreview,
  subscribeSongPlayer,
  toggleSongPreview,
  type SongTrack,
} from '../services/musicService';
import { detectCurrentLocationName } from '../services/locationService';
import {
  EMOJI_CATEGORIES,
  NOTE_COLOR_PAGES,
  NOTE_TTL_MS,
  NOTE_VIBE_BADGES,
  getNoteBubbleTheme,
  getNoteVibeBadge,
  getRecentNoteEmojis,
  pushRecentNoteEmoji,
  type NoteAudience,
  type UserNote,
} from '../services/notesService';
import {
  ArrowLeftIcon,
  CloseIcon,
  GifBadgeIcon,
  LocationPinIcon,
  MusicNoteIcon,
  PaletteIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
  StarIcon,
  TrashIcon,
  UsersGroupIcon,
} from './Icons';
import { MusicPickerModal } from './MusicPickerModal';
import { GifPickerModal } from './GifPickerModal';

interface NoteComposerModalProps {
  open: boolean;
  currentUser: User;
  existingNote?: UserNote;
  closeFriendsCount: number;
  onClose: () => void;
  onSave: (note: UserNote) => Promise<void>;
  onDelete: () => Promise<void>;
  onToast: (msg: string) => void;
}

export const NoteComposerModal: React.FC<NoteComposerModalProps> = ({
  open,
  currentUser,
  existingNote,
  closeFriendsCount,
  onClose,
  onSave,
  onDelete,
  onToast,
}) => {
  const [text, setText] = useState('');
  const [themeId, setThemeId] = useState('obsidian');
  const [vibeId, setVibeId] = useState('none');
  const [bubbleEmoji, setBubbleEmoji] = useState('');
  const [song, setSong] = useState<SongTrack | undefined>(undefined);
  const [location, setLocation] = useState('');
  const [gifUrl, setGifUrl] = useState('');
  const [audience, setAudience] = useState<NoteAudience>('friends');
  const [view, setView] = useState<'compose' | 'palette' | 'audience'>('compose');
  const [palettePage, setPalettePage] = useState(0);
  const [emojiSheetOpen, setEmojiSheetOpen] = useState(false);
  const [emojiQuery, setEmojiQuery] = useState('');
  const [emojiCatId, setEmojiCatId] = useState('recent');
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() => getRecentNoteEmojis());
  const [musicOpen, setMusicOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [saving, setSaving] = useState(false);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return subscribeSongPlayer((snap) => {
      setPlayingUrl(snap.playing ? snap.url : null);
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    setText(existingNote?.text || '');
    setThemeId(existingNote?.bubbleThemeId || 'obsidian');
    setVibeId(existingNote?.vibeBadgeId || 'none');
    setBubbleEmoji(existingNote?.bubbleEmoji || '');
    setSong(existingNote?.song);
    setLocation(existingNote?.location || '');
    setGifUrl(existingNote?.gifUrl || '');
    setAudience(existingNote?.audience || 'friends');
    setView('compose');
    setPalettePage(0);
    setEmojiSheetOpen(false);
    setRecentEmojis(getRecentNoteEmojis());
    return () => {
      stopSongPreview();
    };
  }, [open, existingNote]);

  const filteredEmojiCategories = useMemo(() => {
    const q = emojiQuery.trim().toLowerCase();
    if (!q) return EMOJI_CATEGORIES;
    return EMOJI_CATEGORIES.filter((c) => c.label.toLowerCase().includes(q));
  }, [emojiQuery]);

  if (!open) return null;

  const activeTheme = getNoteBubbleTheme(themeId);
  const activeVibe = getNoteVibeBadge(vibeId);
  const displayCornerEmoji = bubbleEmoji || activeVibe?.emoji || '';
  const hasStyleChanges = themeId !== 'obsidian' || vibeId !== 'none' || Boolean(bubbleEmoji);
  const canShare = Boolean(text.trim() || song || location.trim() || gifUrl);
  const isSongPlaying = Boolean(song && playingUrl === song.previewUrl);

  const handleClose = () => {
    stopSongPreview();
    onClose();
  };

  const handlePickLocation = async () => {
    if (detectingLoc) return;
    setDetectingLoc(true);
    try {
      const geo = await detectCurrentLocationName();
      setLocation(geo.displayName);
      onToast(`Location set: ${geo.displayName}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not detect location.');
    } finally {
      setDetectingLoc(false);
    }
  };

  const handlePickSong = (picked: SongTrack) => {
    setSong(picked);
    setGifUrl('');
    playSongForSource(picked, `note:${picked.id}`, true);
  };

  const handlePickEmoji = (emoji: string) => {
    setBubbleEmoji(emoji);
    setVibeId('none');
    pushRecentNoteEmoji(emoji);
    setRecentEmojis(getRecentNoteEmojis());
    setEmojiSheetOpen(false);
  };

  const handleShare = async () => {
    if (!canShare || saving) return;
    setSaving(true);
    const now = Date.now();
    try {
      await onSave({
        userId: currentUser.id,
        username: currentUser.username,
        avatar: currentUser.avatar,
        text: text.trim().slice(0, 60),
        bubbleThemeId: themeId,
        vibeBadgeId: !bubbleEmoji && vibeId !== 'none' ? vibeId : undefined,
        bubbleEmoji: bubbleEmoji || undefined,
        song,
        location: location.trim() || undefined,
        gifUrl: gifUrl || undefined,
        audience,
        reactions: existingNote?.userId === currentUser.id ? existingNote.reactions ?? {} : {},
        createdAtMs: now,
        updatedAtMs: now,
        expiresAtMs: now + NOTE_TTL_MS,
      });
      handleClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onDelete();
      handleClose();
    } finally {
      setSaving(false);
    }
  };

  const scrollToPalettePage = (idx: number) => {
    setPalettePage(idx);
    const el = carouselRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
  };

  const onCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || !el.clientWidth) return;
    const next = Math.round(el.scrollLeft / el.clientWidth);
    if (next !== palettePage) setPalettePage(next);
  };

  const totalPalettePages = 1 + NOTE_COLOR_PAGES.length; // 5 pages

  return createPortal(
    <div className="fn-composer-backdrop" role="dialog" aria-modal="true" aria-label="Note composer">
      {view === 'palette' ? (
        /* ============ Instagram-style Bubble Editor (Paged Carousel + Any-Emoji Sheet) ============ */
        <div className="fn-composer-panel">
          <header className="fn-composer-head">
            <button
              type="button"
              className="fn-icon-btn is-bare"
              aria-label="Back"
              onClick={() => setView('compose')}
            >
              <ArrowLeftIcon size={24} />
            </button>
            <h3>Bubble Editor</h3>
            <span style={{ width: 38 }} />
          </header>

          <div className="fn-composer-stage">
            <div className="fn-preview-stack">
              <div
                className="fn-preview-bubble is-editor-pop"
                style={{
                  background: activeTheme.background,
                  color: activeTheme.color,
                  border: activeTheme.border || 'none',
                }}
              >
                <button
                  type="button"
                  className="fn-emoji-trigger"
                  aria-label="Choose any emoji"
                  onClick={() => setEmojiSheetOpen(true)}
                >
                  {displayCornerEmoji ? (
                    <span className="fn-emoji-trigger-val">{displayCornerEmoji}</span>
                  ) : (
                    <span className="fn-emoji-trigger-icon">☺+</span>
                  )}
                </button>
                <span>{text.trim() || 'Ready for…'}</span>
              </div>
              <img
                src={currentUser.avatar}
                alt={currentUser.username}
                className="fn-preview-avatar"
                draggable={false}
              />
            </div>
          </div>

          <div className="fn-editor-controls">
            {/* Horizontal Snap-Scroll Paged Swatches */}
            <div
              ref={carouselRef}
              className="fn-palette-carousel no-scrollbar"
              onScroll={onCarouselScroll}
            >
              {/* Page 1: Vibe/Mood Presets */}
              <div className="fn-palette-page">
                {NOTE_VIBE_BADGES.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`fn-swatch-tile is-vibe ${themeId === b.id ? 'is-active' : ''}`}
                    style={{ background: b.swatchBg }}
                    aria-label={b.label}
                    onClick={() => {
                      setThemeId(b.id);
                      setVibeId(b.id);
                      setBubbleEmoji('');
                    }}
                  >
                    <span>{b.emoji}</span>
                  </button>
                ))}
              </div>

              {/* Pages 2–5: Solid & Gradient Color Swatches */}
              {NOTE_COLOR_PAGES.map((page, pIdx) => (
                <div key={pIdx} className="fn-palette-page is-colors">
                  {page.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`fn-swatch-tile ${themeId === t.id ? 'is-active' : ''}`}
                      style={{ background: t.background }}
                      aria-label={t.label}
                      onClick={() => setThemeId(t.id)}
                    />
                  ))}
                </div>
              ))}
            </div>

            {/* Paged Dot Indicators */}
            <div className="fn-palette-dots" role="tablist" aria-label="Bubble style pages">
              {Array.from({ length: totalPalettePages }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={`fn-dot ${palettePage === i ? 'is-active' : ''}`}
                  aria-label={`Page ${i + 1}`}
                  onClick={() => scrollToPalettePage(i)}
                />
              ))}
            </div>

            <button
              type="button"
              className={`fn-apply-btn ${hasStyleChanges ? 'is-ready' : ''}`}
              onClick={() => setView('compose')}
            >
              Apply
            </button>
            <button
              type="button"
              className="fn-clear-btn"
              onClick={() => {
                setThemeId('obsidian');
                setVibeId('none');
                setBubbleEmoji('');
              }}
            >
              Clear
            </button>
          </div>
        </div>
      ) : (
        /* ============ Main Note Composer ============ */
        <div className="fn-composer-panel">
          <header className="fn-composer-head">
            <button
              type="button"
              className="fn-icon-btn is-bare"
              aria-label="Close"
              onClick={handleClose}
            >
              <CloseIcon size={24} />
            </button>
            <span />
            {existingNote ? (
              <button
                type="button"
                className="fn-icon-btn is-danger"
                aria-label="Delete note"
                onClick={() => void handleClear()}
                disabled={saving}
              >
                <TrashIcon size={19} />
              </button>
            ) : (
              <span style={{ width: 38 }} />
            )}
          </header>

          <div className="fn-composer-stage">
            <div className="fn-preview-stack">
              {/* Thought Bubble (Song animates inside top of bubble like screenshot 2!) */}
              <div
                className={`fn-preview-bubble is-editable ${song ? 'has-song' : ''}`}
                style={{
                  background: activeTheme.background,
                  color: activeTheme.color,
                  border: activeTheme.border || 'none',
                }}
              >
                {displayCornerEmoji && !song && (
                  <button
                    type="button"
                    className="fn-emoji-trigger is-set"
                    aria-label="Change emoji"
                    onClick={() => setView('palette')}
                  >
                    <span className="fn-emoji-trigger-val">{displayCornerEmoji}</span>
                  </button>
                )}

                {song && (
                  <>
                    <button
                      type="button"
                      className="fn-bubble-x"
                      aria-label="Remove song"
                      onClick={() => {
                        stopSongPreview();
                        setSong(undefined);
                      }}
                    >
                      <CloseIcon size={12} />
                    </button>
                    <div className="fn-bubble-in-song fn-slide-in">
                      <button
                        type="button"
                        className="fn-song-disc-btn"
                        aria-label={isSongPlaying ? 'Pause preview' : 'Play preview'}
                        onClick={() => toggleSongPreview(song.previewUrl, `note:${song.id}`)}
                      >
                        {isSongPlaying ? <PauseIcon size={11} /> : <PlayIcon size={11} />}
                      </button>
                      <div className="fn-bubble-in-song-meta">
                        <strong>{song.title}</strong>
                        <small>{song.artist}</small>
                      </div>
                    </div>
                  </>
                )}

                {gifUrl && (
                  <div className="fn-composer-gif-preview fn-slide-in">
                    <img src={gifUrl} alt="Selected GIF" draggable={false} />
                    <button
                      type="button"
                      className="fn-mini-x"
                      aria-label="Remove GIF"
                      onClick={() => setGifUrl('')}
                    >
                      <CloseIcon size={11} />
                    </button>
                  </div>
                )}

                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value.slice(0, 60))}
                  placeholder={song ? 'Add a thought…' : 'Note…'}
                  rows={2}
                  maxLength={60}
                  style={{ color: activeTheme.color }}
                  autoFocus
                />
              </div>

              <div className="fn-preview-avatar-box">
                <img
                  src={currentUser.avatar}
                  alt={currentUser.username}
                  className="fn-preview-avatar"
                  draggable={false}
                />
                <button
                  type="button"
                  className="fn-palette-fab"
                  aria-label="Customize bubble style"
                  onClick={() => setView('palette')}
                >
                  <PaletteIcon size={17} />
                </button>
              </div>
            </div>

            {/* Selected Location Pill directly below avatar (screenshot 3) */}
            {location && (
              <div className="fn-loc-under fn-slide-in">
                <LocationPinIcon size={15} />
                <span>{location}</span>
                <button type="button" aria-label="Remove location" onClick={() => setLocation('')}>
                  <CloseIcon size={14} />
                </button>
              </div>
            )}

            {/* Quick Tool Buttons (hidden once song or location is attached, matching IG screenshots 2 & 3) */}
            {!song && !location && (
              <div className="fn-tool-row">
                <button
                  type="button"
                  className="fn-tool-btn is-music"
                  onClick={() => setMusicOpen(true)}
                  aria-label="Add music"
                >
                  <MusicNoteIcon size={20} />
                </button>
                <button
                  type="button"
                  className="fn-tool-btn is-loc"
                  onClick={() => void handlePickLocation()}
                  disabled={detectingLoc}
                  aria-label="Add location"
                >
                  <LocationPinIcon size={20} />
                </button>
                <button
                  type="button"
                  className={`fn-tool-btn is-gif ${gifUrl ? 'is-active' : ''}`}
                  onClick={() => setGifOpen(true)}
                  aria-label="Add GIF"
                >
                  <GifBadgeIcon size={21} />
                </button>
              </div>
            )}
          </div>

          {/* Context Footer Hints (Screenshots 2 & 3) */}
          {song && (
            <p className="fn-foot-hint">
              The song you choose might not be available in all countries.
            </p>
          )}
          {!song && location && (
            <p className="fn-foot-hint">
              Your note and location will be visible to mutual friends for 24 hours.
            </p>
          )}

          {/* Bottom Bar */}
          <footer className="fn-composer-foot">
            <button
              type="button"
              className="fn-audience-btn"
              onClick={() => setView('audience')}
            >
              {audience === 'close_friends' ? (
                <>
                  <StarIcon size={15} filled />
                  <span>Close Friends</span>
                </>
              ) : (
                <>
                  <UsersGroupIcon size={16} />
                  <span>Share with friends</span>
                </>
              )}
              <span className="fn-chev">›</span>
            </button>

            <button
              id="feed-note-share-btn"
              type="button"
              className={`fn-share-btn ${canShare ? 'is-ready' : ''}`}
              disabled={!canShare || saving}
              onClick={() => void handleShare()}
            >
              {saving ? 'Sharing…' : 'Share'}
            </button>
          </footer>
        </div>
      )}

      {/* Searchable Categorized Emoji Picker Sheet (Screenshot 7) */}
      {emojiSheetOpen && (
        <div
          className="fn-sheet-backdrop"
          onClick={() => setEmojiSheetOpen(false)}
        >
          <div className="fn-emoji-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="rb-sheet-handle" />
            <div className="fn-emoji-search">
              <SearchIcon size={15} />
              <input
                type="search"
                value={emojiQuery}
                onChange={(e) => setEmojiQuery(e.target.value)}
                placeholder="Search"
              />
            </div>

            <div className="fn-emoji-scroll no-scrollbar">
              {emojiCatId === 'recent' && !emojiQuery.trim() && (
                <div className="fn-emoji-section">
                  <h4>Recent</h4>
                  <div className="fn-emoji-grid">
                    {recentEmojis.map((em, idx) => (
                      <button
                        key={`rec-${idx}`}
                        type="button"
                        onClick={() => handlePickEmoji(em)}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(emojiQuery.trim()
                ? filteredEmojiCategories
                : EMOJI_CATEGORIES.filter((c) => emojiCatId === 'recent' || c.id === emojiCatId)
              ).map((cat) => (
                <div key={cat.id} className="fn-emoji-section">
                  <h4>{cat.label}</h4>
                  <div className="fn-emoji-grid">
                    {cat.emojis.map((em, i) => (
                      <button
                        key={`${cat.id}-${i}`}
                        type="button"
                        onClick={() => handlePickEmoji(em)}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="fn-emoji-tabs">
              <button
                type="button"
                className={emojiCatId === 'recent' ? 'is-active' : ''}
                aria-label="Recent emojis"
                onClick={() => setEmojiCatId('recent')}
              >
                🕒
              </button>
              {EMOJI_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={emojiCatId === c.id ? 'is-active' : ''}
                  aria-label={c.label}
                  onClick={() => setEmojiCatId(c.id)}
                >
                  {c.icon}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Audience Picker Sheet */}
      {view === 'audience' && (
        <div className="fn-sheet-backdrop" onClick={() => setView('compose')}>
          <div className="fn-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="rb-sheet-handle" />
            <div className="fn-sheet-head">
              <button type="button" className="fn-text-btn" onClick={() => setView('compose')}>
                Cancel
              </button>
              <strong>Share with</strong>
              <button
                type="button"
                className="fn-text-btn is-accent"
                onClick={() => setView('compose')}
              >
                Done
              </button>
            </div>
            <button
              type="button"
              className="fn-aud-row"
              onClick={() => {
                setAudience('friends');
                setView('compose');
              }}
            >
              <span className="fn-aud-icon">
                <UsersGroupIcon size={20} />
              </span>
              <span className="fn-aud-copy">
                <strong>Friends</strong>
                <small>Followers you follow back</small>
              </span>
              <span className={`fn-radio ${audience === 'friends' ? 'is-on' : ''}`} />
            </button>
            <button
              type="button"
              className="fn-aud-row"
              onClick={() => {
                setAudience('close_friends');
                setView('compose');
              }}
            >
              <span className="fn-aud-icon is-close">
                <StarIcon size={18} filled />
              </span>
              <span className="fn-aud-copy">
                <strong>Close Friends</strong>
                <small>
                  {closeFriendsCount} {closeFriendsCount === 1 ? 'person' : 'people'}
                </small>
              </span>
              <span className={`fn-radio ${audience === 'close_friends' ? 'is-on' : ''}`} />
            </button>
          </div>
        </div>
      )}

      <MusicPickerModal
        open={musicOpen}
        onClose={() => setMusicOpen(false)}
        onSelect={handlePickSong}
        overlayHeader={
          <div className="fn-picker-top-preview">
            <div
              className="fn-preview-bubble is-compact"
              style={{
                background: activeTheme.background,
                color: activeTheme.color,
              }}
            >
              <span>{text.trim() || 'Just curious…'}</span>
            </div>
            <img src={currentUser.avatar} alt="" className="fn-picker-avatar" draggable={false} />
          </div>
        }
      />

      <GifPickerModal
        open={gifOpen}
        onClose={() => setGifOpen(false)}
        onSelect={(url) => {
          setGifUrl(url);
          setSong(undefined);
        }}
      />
    </div>,
    document.body
  );
};

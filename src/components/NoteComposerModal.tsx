import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from '../types/instagram';
import type { SongTrack } from '../services/musicService';
import { detectCurrentLocationName } from '../services/locationService';
import {
  NOTE_BUBBLE_THEMES,
  NOTE_TTL_MS,
  NOTE_VIBE_BADGES,
  fetchLyricsSnippet,
  getNoteBubbleTheme,
  getNoteVibeBadge,
  type NoteAudience,
  type UserNote,
} from '../services/notesService';
import {
  ArrowLeftIcon,
  CheckIcon,
  CloseIcon,
  GifBadgeIcon,
  LocationPinIcon,
  MusicNoteIcon,
  PaletteIcon,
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
  const [song, setSong] = useState<(SongTrack & { lyrics?: string }) | undefined>(undefined);
  const [location, setLocation] = useState('');
  const [gifUrl, setGifUrl] = useState('');
  const [audience, setAudience] = useState<NoteAudience>('friends');
  const [view, setView] = useState<'compose' | 'palette' | 'audience'>('compose');
  const [musicOpen, setMusicOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [fetchingLyrics, setFetchingLyrics] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setText(existingNote?.text || '');
    setThemeId(existingNote?.bubbleThemeId || 'obsidian');
    setVibeId(existingNote?.vibeBadgeId || 'none');
    setSong(existingNote?.song);
    setLocation(existingNote?.location || '');
    setGifUrl(existingNote?.gifUrl || '');
    setAudience(existingNote?.audience || 'friends');
    setView('compose');
  }, [open, existingNote]);

  if (!open) return null;

  const activeTheme = getNoteBubbleTheme(themeId);
  const activeVibe = getNoteVibeBadge(vibeId);
  const canShare = Boolean(text.trim() || song || location.trim() || gifUrl);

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

  const handlePickSong = async (picked: SongTrack) => {
    setSong(picked);
    setGifUrl('');
    setFetchingLyrics(true);
    const lyrics = await fetchLyricsSnippet(picked.artist, picked.title);
    setFetchingLyrics(false);
    if (lyrics) {
      setSong((prev) => (prev && prev.id === picked.id ? { ...prev, lyrics } : prev));
    }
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
        vibeBadgeId: vibeId !== 'none' ? vibeId : undefined,
        song,
        location: location.trim() || undefined,
        gifUrl: gifUrl || undefined,
        audience,
        reactions: existingNote?.userId === currentUser.id ? existingNote.reactions ?? {} : {},
        createdAtMs: now,
        updatedAtMs: now,
        expiresAtMs: now + NOTE_TTL_MS,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onDelete();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fn-composer-backdrop" role="dialog" aria-modal="true" aria-label="Note composer">
      {/* Bubble Editor Sub-View */}
      {view === 'palette' ? (
        <div className="fn-composer-panel">
          <header className="fn-composer-head">
            <button
              type="button"
              className="fn-icon-btn"
              aria-label="Back"
              onClick={() => setView('compose')}
            >
              <ArrowLeftIcon size={22} />
            </button>
            <h3>Bubble Style</h3>
            <span style={{ width: 38 }} />
          </header>

          <div className="fn-composer-stage">
            <div className="fn-preview-stack">
              <div
                className="fn-preview-bubble"
                style={{
                  background: activeTheme.background,
                  color: activeTheme.color,
                  border: activeTheme.border || 'none',
                }}
              >
                {activeVibe && (
                  <span className="fn-vibe-badge is-lg" aria-hidden="true">
                    {activeVibe.emoji}
                  </span>
                )}
                <span>{text.trim() || 'Just curious…'}</span>
              </div>
              <img src={currentUser.avatar} alt={currentUser.username} className="fn-preview-avatar" />
            </div>
          </div>

          <div className="fn-editor-controls">
            <div className="fn-editor-label">Colors &amp; Gradients</div>
            <div className="fn-swatch-row no-scrollbar">
              {NOTE_BUBBLE_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`fn-swatch ${themeId === t.id ? 'is-active' : ''}`}
                  style={{ background: t.background }}
                  aria-label={t.label}
                  title={t.label}
                  onClick={() => setThemeId(t.id)}
                >
                  {themeId === t.id && (
                    <span style={{ color: t.color, display: 'inline-flex' }}>
                      <CheckIcon size={15} />
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="fn-editor-label" style={{ marginTop: 14 }}>
              Mood Sticker
            </div>
            <div className="fn-swatch-row no-scrollbar">
              {NOTE_VIBE_BADGES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`fn-vibe-pick ${vibeId === b.id ? 'is-active' : ''}`}
                  onClick={() => setVibeId(b.id)}
                  aria-label={b.label}
                  title={b.label}
                >
                  {b.emoji || '∅'}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="fn-apply-btn"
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
              }}
            >
              Clear
            </button>
          </div>
        </div>
      ) : (
        /* Main Note Composer View */
        <div className="fn-composer-panel">
          <header className="fn-composer-head">
            <button type="button" className="fn-icon-btn" aria-label="Close" onClick={onClose}>
              <CloseIcon size={22} />
            </button>
            <h3>New note</h3>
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
              <div
                className="fn-preview-bubble is-editable"
                style={{
                  background: activeTheme.background,
                  color: activeTheme.color,
                  border: activeTheme.border || 'none',
                }}
              >
                {activeVibe && (
                  <span className="fn-vibe-badge is-lg" aria-hidden="true">
                    {activeVibe.emoji}
                  </span>
                )}
                {gifUrl && (
                  <div className="fn-composer-gif-preview">
                    <img src={gifUrl} alt="Selected GIF" />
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
                  placeholder="Share a thought…"
                  rows={2}
                  maxLength={60}
                  style={{ color: activeTheme.color }}
                  autoFocus
                />
              </div>

              <div className="fn-preview-avatar-box">
                <img src={currentUser.avatar} alt={currentUser.username} className="fn-preview-avatar" />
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

            {/* Selected Song Chip + Lyrics Snippet */}
            {song && (
              <div className="fn-attach-card">
                <div className="fn-attach-card-top">
                  {song.artworkUrl ? (
                    <img src={song.artworkUrl} alt="" className="fn-song-art" />
                  ) : (
                    <span className="fn-song-art is-empty"><MusicNoteIcon size={16} /></span>
                  )}
                  <div className="fn-song-copy">
                    <strong>{song.title}</strong>
                    <small>{song.artist}</small>
                  </div>
                  <button
                    type="button"
                    className="fn-mini-x is-inline"
                    aria-label="Remove music"
                    onClick={() => setSong(undefined)}
                  >
                    <CloseIcon size={13} />
                  </button>
                </div>
                <textarea
                  className="fn-lyrics-input"
                  value={song.lyrics || ''}
                  onChange={(e) =>
                    setSong((prev) => (prev ? { ...prev, lyrics: e.target.value.slice(0, 240) } : prev))
                  }
                  placeholder={fetchingLyrics ? 'Fetching lyrics…' : 'Add optional lyrics line…'}
                  rows={2}
                />
              </div>
            )}

            {/* Selected Location Pill */}
            {location && (
              <div className="fn-loc-pill">
                <LocationPinIcon size={14} />
                <span>{location}</span>
                <button type="button" aria-label="Remove location" onClick={() => setLocation('')}>
                  <CloseIcon size={12} />
                </button>
              </div>
            )}

            {/* Quick Tool Buttons: Music | Location | GIF */}
            <div className="fn-tool-row">
              <button
                type="button"
                className={`fn-tool-btn is-music ${song ? 'is-active' : ''}`}
                onClick={() => setMusicOpen(true)}
                aria-label="Add music"
              >
                <MusicNoteIcon size={20} />
              </button>
              <button
                type="button"
                className={`fn-tool-btn is-loc ${location ? 'is-active' : ''}`}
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

            {location && (
              <p className="fn-privacy-note">
                Your note and location are visible to mutual friends only for 24 hours.
              </p>
            )}
          </div>

          {/* Bottom Bar: Audience Selector + Share Button */}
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

      {/* Share With Audience Bottom Sheet */}
      {view === 'audience' && (
        <div
          className="fn-sheet-backdrop"
          onClick={() => setView('compose')}
        >
          <div className="fn-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="rb-sheet-handle" />
            <div className="fn-sheet-head">
              <button type="button" className="fn-text-btn" onClick={() => setView('compose')}>
                Cancel
              </button>
              <strong>Share with</strong>
              <button type="button" className="fn-text-btn is-accent" onClick={() => setView('compose')}>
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
                <small>{closeFriendsCount} {closeFriendsCount === 1 ? 'person' : 'people'}</small>
              </span>
              <span className={`fn-radio ${audience === 'close_friends' ? 'is-on' : ''}`} />
            </button>
          </div>
        </div>
      )}

      <MusicPickerModal
        open={musicOpen}
        onClose={() => setMusicOpen(false)}
        onSelect={(s) => void handlePickSong(s)}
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

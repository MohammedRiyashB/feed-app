import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from '../types/instagram';
import {
  NOTE_QUICK_REACTIONS,
  formatNoteRelativeTime,
  getNoteBubbleTheme,
  getNoteVibeBadge,
  type UserNote,
} from '../services/notesService';
import {
  stopSongPreview,
  subscribeSongPlayer,
  toggleSongPreview,
} from '../services/musicService';
import {
  HeartIcon,
  LocationPinIcon,
  MusicNoteIcon,
  PauseIcon,
  PlayIcon,
  ShareArrowIcon,
} from './Icons';

interface NoteViewerModalProps {
  note: UserNote | null;
  author?: User;
  currentUserId: string;
  onClose: () => void;
  onReact: (note: UserNote, emoji: string | null) => Promise<void>;
  onReplyToDm: (note: UserNote, replyText: string) => Promise<void>;
}

export const NoteViewerModal: React.FC<NoteViewerModalProps> = ({
  note,
  author,
  currentUserId,
  onClose,
  onReact,
  onReplyToDm,
}) => {
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);

  useEffect(() => {
    return subscribeSongPlayer((snap) => {
      setPlayingUrl(snap.playing ? snap.url : null);
    });
  }, []);

  useEffect(() => {
    if (!note) return;
    setReply('');
    return () => {
      stopSongPreview();
    };
  }, [note]);

  if (!note) return null;

  const theme = getNoteBubbleTheme(note.bubbleThemeId);
  const vibe = getNoteVibeBadge(note.vibeBadgeId);
  const avatar = author?.avatar || note.avatar;
  const username = author?.username || note.username;
  const myReaction = note.reactions?.[currentUserId] || '';
  const isPlaying = Boolean(note.song && playingUrl === note.song.previewUrl);

  const handleClose = () => {
    stopSongPreview();
    onClose();
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = reply.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      await onReplyToDm(note, clean);
      setReply('');
      handleClose();
    } finally {
      setSending(false);
    }
  };

  const handleQuickReact = async (emoji: string) => {
    const next = myReaction === emoji ? null : emoji;
    await onReact(note, next);
  };

  return createPortal(
    <div className="fn-sheet-backdrop" role="dialog" aria-modal="true" aria-label={`Note by ${username}`} onClick={handleClose}>
      <div className="fn-viewer-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="rb-sheet-handle" />
        <div className="fn-viewer-meta">
          <strong>{username}</strong>
          <span>· {formatNoteRelativeTime(note.createdAtMs)}</span>
        </div>

        <div className="fn-viewer-card">
          <img src={avatar} alt={username} className="fn-viewer-avatar" />
          <div className="fn-viewer-body">
            {note.song && (
              <div className="fn-viewer-song-row">
                <button
                  type="button"
                  className="fn-song-play-btn"
                  aria-label={isPlaying ? 'Pause song' : 'Play song'}
                  onClick={() => toggleSongPreview(note.song!.previewUrl)}
                >
                  {isPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                </button>
                <div className="fn-viewer-song-info">
                  <strong>{note.song.title}</strong>
                  <small>{note.song.artist}</small>
                </div>
                <MusicNoteIcon size={14} />
              </div>
            )}

            {note.gifUrl && (
              <img src={note.gifUrl} alt="Note GIF" className="fn-viewer-gif" />
            )}

            {note.text && (
              <div
                className="fn-viewer-bubble"
                style={{
                  background: theme.background,
                  color: theme.color,
                  border: theme.border || 'none',
                }}
              >
                {vibe && <span style={{ marginRight: 6 }}>{vibe.emoji}</span>}
                <span>{note.text}</span>
              </div>
            )}

            {note.location && (
              <div className="fn-loc-pill is-compact">
                <LocationPinIcon size={13} />
                <span>{note.location}</span>
              </div>
            )}
          </div>
        </div>

        {/* Song Lyrics Section */}
        {note.song?.lyrics && (
          <div className="fn-viewer-lyrics">
            {note.song.lyrics.split('\n').map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        )}

        {/* Reply + Quick Emoji React + Heart Row */}
        <form className="fn-viewer-reply-row" onSubmit={(e) => void handleReplySubmit(e)}>
          <div className="fn-reply-input-wrap">
            <input
              type="text"
              placeholder={`Reply to ${username}…`}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
            />
            {reply.trim() && (
              <button type="submit" className="fn-reply-send" disabled={sending} aria-label="Send reply">
                <ShareArrowIcon size={15} />
              </button>
            )}
          </div>

          <div className="fn-quick-reacts">
            {NOTE_QUICK_REACTIONS.slice(0, 3).map((em) => (
              <button
                key={em}
                type="button"
                className={`fn-react-btn ${myReaction === em ? 'is-active' : ''}`}
                aria-label={`React ${em}`}
                onClick={() => void handleQuickReact(em)}
              >
                {em}
              </button>
            ))}
            <button
              type="button"
              className={`fn-react-btn is-heart ${myReaction === '❤️' ? 'is-active' : ''}`}
              aria-label="Like note"
              onClick={() => void handleQuickReact('❤️')}
            >
              <HeartIcon active={myReaction === '❤️'} size={20} color={myReaction === '❤️' ? '#ff3040' : 'currentColor'} />
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

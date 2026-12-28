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
  playSongForSource,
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
  onLeaveNewNote?: () => void;
  onDeleteMyNote?: () => Promise<void>;
}

export const NoteViewerModal: React.FC<NoteViewerModalProps> = ({
  note,
  author,
  currentUserId,
  onClose,
  onReact,
  onReplyToDm,
  onLeaveNewNote,
  onDeleteMyNote,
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
  }, [note?.userId]);

  // Reaction changes update the note object, not its audio track position.
  useEffect(() => {
    if (!note?.song?.previewUrl) {
      stopSongPreview();
      return;
    }
    playSongForSource(note.song, `note:${note.userId}`, true);
    return () => {
      stopSongPreview();
    };
  }, [note?.userId, note?.song?.previewUrl]);

  if (!note) return null;

  const isMine = note.userId === currentUserId;
  const theme = getNoteBubbleTheme(note.bubbleThemeId);
  const vibe = getNoteVibeBadge(note.vibeBadgeId);
  const cornerEmoji = note.bubbleEmoji || vibe?.emoji;
  const avatar = author?.avatar || note.avatar;
  const username = author?.username || note.username;
  const myReaction = note.reactions?.[currentUserId] || '';
  const isPlaying = Boolean(note.song && playingUrl === note.song.previewUrl);

  const handleClose = () => {
    stopSongPreview();
    onClose();
  };

  // Screenshot 1: Your Own Note Bottom Sheet ("Leave a new note" + "Delete note")
  if (isMine) {
    return createPortal(
      <div
        className="fn-sheet-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Your note"
        onClick={handleClose}
      >
        <div className="fn-own-sheet" onClick={(e) => e.stopPropagation()}>
          <div className="rb-sheet-handle" />
          <div className="fn-own-avatar-stack">
            <img src={avatar} alt={username} className="fn-own-avatar" draggable={false} />
            {note.song ? (
              <div className="fn-own-song-pill">
                <MusicNoteIcon size={12} />
                <span>{note.song.title}</span>
              </div>
            ) : null}
          </div>

          <p className="fn-own-text">
            {cornerEmoji ? `${cornerEmoji} ` : ''}
            {note.text || note.location || (note.song ? note.song.artist : '•')}
          </p>
          <p className="fn-own-meta">
            {note.audience === 'close_friends' ? 'Shared with Close Friends' : 'Shared with friends'} ·{' '}
            {formatNoteRelativeTime(note.createdAtMs)}
          </p>

          <button
            type="button"
            className="fn-apply-btn is-ready"
            onClick={() => {
              handleClose();
              onLeaveNewNote?.();
            }}
          >
            Leave a new note
          </button>
          <button
            type="button"
            className="fn-clear-btn is-blue"
            onClick={() => {
              void onDeleteMyNote?.().then(() => handleClose());
            }}
          >
            Delete note
          </button>
        </div>
      </div>,
      document.body
    );
  }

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
    <div
      className="fn-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Note by ${username}`}
      onClick={handleClose}
    >
      <div className="fn-viewer-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="rb-sheet-handle" />
        <div className="fn-viewer-meta">
          <strong>{username}</strong>
          <span>· {formatNoteRelativeTime(note.createdAtMs)}</span>
        </div>

        <div className="fn-viewer-card">
          <img src={avatar} alt={username} className="fn-viewer-avatar" draggable={false} />
          <div className="fn-viewer-body">
            {note.song && (
              <div className="fn-viewer-song-row">
                <button
                  type="button"
                  className="fn-song-play-btn"
                  aria-label={isPlaying ? 'Pause song' : 'Play song'}
                  onClick={() => toggleSongPreview(note.song!.previewUrl, `note:${note.userId}`)}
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
              <img src={note.gifUrl} alt="Note GIF" className="fn-viewer-gif" draggable={false} />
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
                {cornerEmoji && <span style={{ marginRight: 6 }}>{cornerEmoji}</span>}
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
              <button
                type="submit"
                className="fn-reply-send"
                disabled={sending}
                aria-label="Send reply"
              >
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
              <HeartIcon
                active={myReaction === '❤️'}
                size={20}
                color={myReaction === '❤️' ? '#ff3040' : 'currentColor'}
              />
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

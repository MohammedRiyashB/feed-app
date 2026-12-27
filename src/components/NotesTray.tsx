import React, { useMemo } from 'react';
import type { User } from '../types/instagram';
import {
  getNoteBubbleTheme,
  getNoteVibeBadge,
  type UserNote,
} from '../services/notesService';
import { LocationPinIcon, MusicNoteIcon } from './Icons';

interface NotesTrayProps {
  currentUser: User;
  users: User[];
  notes: UserNote[];
  closeFriendIds: string[];
  onOpenComposer: () => void;
  onOpenNote: (note: UserNote) => void;
}

export const NotesTray: React.FC<NotesTrayProps> = ({
  currentUser,
  users,
  notes,
  closeFriendIds,
  onOpenComposer,
  onOpenNote,
}) => {
  const myNote = useMemo(
    () => notes.find((n) => n.userId === currentUser.id),
    [notes, currentUser.id]
  );

  // Strict visibility rule: mutual-follow friends only (I follow them AND they follow me)
  const friendNotes = useMemo(() => {
    const myFollowing = new Set(currentUser.followingIds ?? []);
    const closeSet = new Set(closeFriendIds);
    const userMap = new Map(users.map((u) => [u.id, u]));

    return notes.filter((n) => {
      if (n.userId === currentUser.id) return false;
      const author = userMap.get(n.userId);
      if (!author) return false;
      const iFollow = myFollowing.has(author.id);
      const followsMe = Array.isArray(author.followingIds) && author.followingIds.includes(currentUser.id);
      if (!iFollow || !followsMe) return false;
      if (n.audience === 'close_friends' && !closeSet.has(author.id)) {
        // Show close-friends note if author is in user's mutual circle (server-side audience list can tighten further)
        return iFollow && followsMe;
      }
      return true;
    });
  }, [notes, users, currentUser.id, currentUser.followingIds, closeFriendIds]);

  const renderBubble = (note: UserNote | undefined, isMine: boolean) => {
    const theme = getNoteBubbleTheme(note?.bubbleThemeId);
    const vibe = getNoteVibeBadge(note?.vibeBadgeId);

    return (
      <div
        className={`fn-bubble ${isMine && !note ? 'is-empty' : ''} ${note?.gifUrl ? 'has-gif' : ''}`}
        style={
          note
            ? {
                background: theme.background,
                color: theme.color,
                border: theme.border || 'none',
              }
            : undefined
        }
      >
        {vibe && note && (
          <span className="fn-vibe-badge" aria-hidden="true">
            {vibe.emoji}
          </span>
        )}

        {!note ? (
          <span className="fn-bubble-placeholder">Drop a thought…</span>
        ) : note.gifUrl ? (
          <div className="fn-bubble-gif-wrap">
            <img src={note.gifUrl} alt="" className="fn-bubble-gif" />
            {note.text && <span className="fn-bubble-gif-cap">{note.text}</span>}
          </div>
        ) : note.song ? (
          <div className="fn-bubble-song">
            <span className="fn-bubble-song-top">
              <span className="fn-eq" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="fn-bubble-song-title">{note.song.title}</span>
            </span>
            <span className="fn-bubble-song-artist">
              {note.text || note.song.artist}
            </span>
          </div>
        ) : (
          <span className="fn-bubble-text">
            {note.text || (note.location ? note.location : 'New note')}
          </span>
        )}
      </div>
    );
  };

  return (
    <section className="fn-tray-wrap" aria-label="Friends notes">
      <div className="fn-tray no-scrollbar">
        {/* Your Note */}
        <button
          id="feed-your-note-btn"
          type="button"
          className="fn-chip"
          onClick={onOpenComposer}
          aria-label={myNote ? 'Edit your note' : 'Create a note'}
        >
          {renderBubble(myNote, true)}
          <div className="fn-avatar-wrap">
            <img src={currentUser.avatar} alt={currentUser.username} className="fn-avatar" />
            {myNote?.song && (
              <span className="fn-avatar-corner" aria-hidden="true">
                <MusicNoteIcon size={10} />
              </span>
            )}
          </div>
          <span className="fn-name">Your note</span>
          <span className="fn-loc-sub">
            <LocationPinIcon size={10} />
            <span>{myNote?.location ? myNote.location.split(',')[0] : 'Location off'}</span>
          </span>
        </button>

        {/* Mutual Friends' Notes */}
        {friendNotes.map((note) => {
          const author = users.find((u) => u.id === note.userId);
          const avatar = author?.avatar || note.avatar;
          const displayName = author?.username || note.username;
          return (
            <button
              key={note.userId}
              type="button"
              className={`fn-chip ${note.audience === 'close_friends' ? 'is-close' : ''}`}
              onClick={() => onOpenNote(note)}
              aria-label={`View note from ${displayName}`}
            >
              {renderBubble(note, false)}
              <div className="fn-avatar-wrap">
                <img src={avatar} alt={displayName} className="fn-avatar" />
                {note.location && (
                  <span className="fn-avatar-corner is-loc" aria-hidden="true">
                    <LocationPinIcon size={10} />
                  </span>
                )}
              </div>
              <span className="fn-name">{displayName}</span>
              {note.location && (
                <span className="fn-loc-sub is-on">{note.location.split(',')[0]}</span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};

import React, { useEffect, useState } from 'react';
import { subscribeSongPlayer, toggleSongPreview, type SongTrack } from '../services/musicService';
import { MusicNoteIcon, PauseIcon, PlayIcon } from './Icons';

export const SongPill: React.FC<{
  song: SongTrack;
  compact?: boolean;
  onRemove?: () => void;
}> = ({ song, compact = false, onRemove }) => {
  const [active, setActive] = useState(false);

  useEffect(() => {
    return subscribeSongPlayer((snap) => {
      setActive(snap.url === song.previewUrl && snap.playing);
    });
  }, [song.previewUrl]);

  return (
    <div
      className={`tr-song-pill ${active ? 'is-playing' : ''} ${compact ? 'is-compact' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        toggleSongPreview(song.previewUrl);
      }}
      role="button"
      tabIndex={0}
      aria-label={`${active ? 'Pause' : 'Play'} ${song.title} by ${song.artist}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          toggleSongPreview(song.previewUrl);
        }
      }}
    >
      <span className={`tr-song-disc ${active ? 'is-spinning' : ''}`}>
        {song.artworkUrl ? (
          <img src={song.artworkUrl} alt="" />
        ) : (
          <MusicNoteIcon size={12} />
        )}
      </span>
      <span className="tr-song-meta">
        <strong>{song.title}</strong>
        <small>{song.artist}</small>
      </span>
      {active && (
        <span className="tr-song-eq" aria-hidden="true">
          <i /><i /><i />
        </span>
      )}
      <span className="tr-song-btn">
        {active ? <PauseIcon size={12} /> : <PlayIcon size={12} />}
      </span>
      {onRemove && (
        <button
          type="button"
          className="tr-song-rm"
          aria-label="Remove song"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          ×
        </button>
      )}
    </div>
  );
};

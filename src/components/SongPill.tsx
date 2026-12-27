import React, { useEffect, useState } from 'react';
import { useRouter } from '../context/RouterContext';
import {
  getSongSlug,
  subscribeSongPlayer,
  toggleSongPreview,
  type SongTrack,
} from '../services/musicService';
import { MusicNoteIcon, PauseIcon, PlayIcon } from './Icons';

export const SongPill: React.FC<{
  song: SongTrack;
  compact?: boolean;
  onRemove?: () => void;
}> = ({ song, compact = false, onRemove }) => {
  const { navigate } = useRouter();
  const [active, setActive] = useState(false);

  useEffect(() => {
    return subscribeSongPlayer((snap) => {
      setActive(snap.url === song.previewUrl && snap.playing && !snap.muted);
    });
  }, [song.previewUrl]);

  const openAudioPage = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    navigate(`/audio/${getSongSlug(song)}`);
  };

  return (
    <div
      className={`tr-song-pill ${active ? 'is-playing' : ''} ${compact ? 'is-compact' : ''}`}
      onClick={openAudioPage}
      role="button"
      tabIndex={0}
      aria-label={`Open audio ${song.title} by ${song.artist}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openAudioPage(e);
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
      <button
        type="button"
        className="tr-song-btn"
        aria-label={`${active ? 'Pause' : 'Play'} ${song.title}`}
        onClick={(e) => {
          e.stopPropagation();
          toggleSongPreview(song.previewUrl, getSongSlug(song));
        }}
      >
        {active ? <PauseIcon size={12} /> : <PlayIcon size={12} />}
      </button>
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

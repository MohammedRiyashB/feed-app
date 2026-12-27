import React, { useEffect, useState } from 'react';
import {
  DEFAULT_SEARCH_TERMS,
  searchSongs,
  stopSongPreview,
  subscribeSongPlayer,
  toggleSongPreview,
  type SongTrack,
} from '../services/musicService';
import { CloseIcon, MusicNoteIcon, PauseIcon, PlayIcon, SearchIcon } from './Icons';

export const MusicPickerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSelect: (song: SongTrack) => void;
}> = ({ open, onClose, onSelect }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SongTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);

  useEffect(() => {
    return subscribeSongPlayer((snap) => {
      setPlayingUrl(snap.playing ? snap.url : null);
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError('');
      searchSongs(query)
        .then((tracks) => {
          if (active) setResults(tracks);
        })
        .catch(() => {
          if (active) setError('Could not load songs. Check your internet connection.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, query ? 320 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  if (!open) return null;

  const close = () => {
    stopSongPreview();
    onClose();
  };

  return (
    <div className="rb-sheet-backdrop" role="dialog" aria-modal="true" aria-label="Add music" onClick={close}>
      <div className="rb-sheet tr-music-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="rb-sheet-handle" />
        <div className="tr-music-head">
          <h3>Add music</h3>
          <button type="button" className="rb-icon-btn" aria-label="Close" onClick={close}>
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="rb-settings-search" style={{ marginBottom: 10 }}>
          <SearchIcon size={15} />
          <input
            type="search"
            placeholder="Search songs, artists, movies…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>

        <div className="tr-music-chips">
          {DEFAULT_SEARCH_TERMS.map((t) => (
            <button
              key={t}
              type="button"
              className={`tr-seg-btn ${query === t ? 'is-active' : ''}`}
              onClick={() => setQuery(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="tr-music-list">
          {loading && (
            <div style={{ display: 'grid', gap: 10, padding: '8px 0' }}>
              <div className="rb-skeleton" style={{ height: 48, borderRadius: 12 }} />
              <div className="rb-skeleton" style={{ height: 48, borderRadius: 12 }} />
              <div className="rb-skeleton" style={{ height: 48, borderRadius: 12 }} />
            </div>
          )}
          {!loading && error && (
            <p style={{ fontSize: 13, color: 'var(--rb-ink-2)', textAlign: 'center', padding: 18 }}>
              {error}
            </p>
          )}
          {!loading && !error && results.length === 0 && (
            <p style={{ fontSize: 13, color: 'var(--rb-ink-2)', textAlign: 'center', padding: 18 }}>
              No matching songs found.
            </p>
          )}
          {!loading &&
            results.map((song) => {
              const isPlaying = playingUrl === song.previewUrl;
              return (
                <div key={song.id} className="tr-music-row">
                  <button
                    type="button"
                    className="tr-music-row-main"
                    onClick={() => {
                      stopSongPreview();
                      onSelect(song);
                      onClose();
                    }}
                  >
                    <span className="tr-music-art">
                      {song.artworkUrl ? (
                        <img src={song.artworkUrl} alt="" />
                      ) : (
                        <MusicNoteIcon size={16} />
                      )}
                    </span>
                    <span className="tr-song-meta">
                      <strong>{song.title}</strong>
                      <small>{song.artist}</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`tr-music-play ${isPlaying ? 'is-playing' : ''}`}
                    aria-label={isPlaying ? 'Pause preview' : 'Preview song'}
                    onClick={() => toggleSongPreview(song.previewUrl)}
                  >
                    {isPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                  </button>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};

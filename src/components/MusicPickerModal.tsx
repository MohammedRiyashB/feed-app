import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  formatSongDuration,
  getSavedSongs,
  getSongSlug,
  pickRandomMusicTerm,
  searchSongs,
  stopSongPreview,
  subscribeSongPlayer,
  toggleSaveSong,
  toggleSongPreview,
  type SongTrack,
} from '../services/musicService';
import { getAlgorithmSeed, rankSongsRandomized } from '../services/feedAlgorithm';
import {
  BookmarkIcon,
  MusicNoteIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
} from './Icons';

type MusicTab = 'for_you' | 'trending' | 'saved' | 'original';

export const MusicPickerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSelect: (song: SongTrack) => void;
  overlayHeader?: React.ReactNode;
}> = ({ open, onClose, onSelect, overlayHeader }) => {
  const [tab, setTab] = useState<MusicTab>('for_you');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SongTrack[]>([]);
  const [savedSongs, setSavedSongs] = useState<SongTrack[]>(() => getSavedSongs());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [openSeed, setOpenSeed] = useState<number>(() => getAlgorithmSeed());

  useEffect(() => {
    return subscribeSongPlayer((snap) => {
      setPlayingUrl(snap.playing ? snap.url : null);
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    setSavedSongs(getSavedSongs());
    setOpenSeed((Date.now() ^ Math.floor(Math.random() * 0xfffff)) >>> 0);
  }, [open]);

  useEffect(() => {
    if (!open || tab === 'saved' || tab === 'original') return;
    let active = true;
    const defaultTerm = pickRandomMusicTerm(openSeed + (tab === 'trending' ? 5 : 0));
    const term = query.trim() || defaultTerm;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError('');
      searchSongs(term)
        .then((tracks) => {
          if (active) setResults(rankSongsRandomized(tracks, openSeed, `picker:${tab}`));
        })
        .catch(() => {
          if (active) setError('Could not load songs. Check your internet connection.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, query.trim() ? 300 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, query, tab, openSeed]);

  const savedSlugs = useMemo(
    () => new Set(savedSongs.map((s) => getSongSlug(s))),
    [savedSongs]
  );

  const visibleTracks = useMemo(() => {
    if (tab === 'saved') {
      const q = query.trim().toLowerCase();
      return q
        ? savedSongs.filter(
            (s) => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)
          )
        : savedSongs;
    }
    if (tab === 'original') return [];
    return results;
  }, [tab, savedSongs, results, query]);

  if (!open) return null;

  const close = () => {
    stopSongPreview();
    onClose();
  };

  const handleBookmark = (e: React.MouseEvent, song: SongTrack) => {
    e.stopPropagation();
    toggleSaveSong(song);
    setSavedSongs(getSavedSongs());
  };

  return createPortal(
    <div
      className="fn-mp-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Add music"
      onClick={close}
    >
      {overlayHeader && (
        <div className="fn-mp-top-slot" onClick={(e) => e.stopPropagation()}>
          {overlayHeader}
        </div>
      )}

      <div className="fn-mp-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="rb-sheet-handle" />

        <div className="fn-mp-search">
          <SearchIcon size={16} />
          <input
            type="search"
            placeholder="Search…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus={!overlayHeader}
          />
        </div>

        <div className="fn-mp-tabs no-scrollbar" role="tablist">
          {(
            [
              { id: 'for_you', label: 'For you' },
              { id: 'trending', label: 'Trending' },
              { id: 'saved', label: 'Saved' },
              { id: 'original', label: 'Original audio' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`fn-mp-tab ${tab === t.id ? 'is-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="fn-mp-list no-scrollbar">
          {loading && tab !== 'saved' && tab !== 'original' && (
            <div style={{ display: 'grid', gap: 10, padding: '8px 0' }}>
              <div className="rb-skeleton" style={{ height: 52, borderRadius: 12 }} />
              <div className="rb-skeleton" style={{ height: 52, borderRadius: 12 }} />
              <div className="rb-skeleton" style={{ height: 52, borderRadius: 12 }} />
              <div className="rb-skeleton" style={{ height: 52, borderRadius: 12 }} />
            </div>
          )}

          {!loading && error && (
            <p className="fn-mp-empty">{error}</p>
          )}

          {!loading && !error && visibleTracks.length === 0 && (
            <p className="fn-mp-empty">
              {tab === 'saved'
                ? 'Bookmark songs to keep them here.'
                : tab === 'original'
                ? 'No original audio clips saved yet.'
                : 'No matching songs found.'}
            </p>
          )}

          {!loading &&
            visibleTracks.map((song, idx) => {
              const isPlaying = playingUrl === song.previewUrl;
              const isSaved = savedSlugs.has(getSongSlug(song));
              const isTrending = tab === 'trending' || idx % 3 === 1;
              return (
                <div key={song.id} className="fn-mp-row">
                  <button
                    type="button"
                    className="fn-mp-row-main"
                    onClick={() => {
                      onSelect(song);
                      onClose();
                    }}
                  >
                    <span
                      className="fn-mp-art"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSongPreview(song.previewUrl, `note-picker:${song.id}`);
                      }}
                    >
                      {song.artworkUrl ? (
                        <img src={song.artworkUrl} alt="" draggable={false} />
                      ) : (
                        <MusicNoteIcon size={18} />
                      )}
                      <span className={`fn-mp-art-ov ${isPlaying ? 'is-on' : ''}`}>
                        {isPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                      </span>
                    </span>

                    <span className="fn-mp-meta">
                      <strong>{song.title}</strong>
                      <small>
                        {isTrending && <span className="fn-mp-trend">↗ </span>}
                        {song.artist} · {formatSongDuration(song.durationMs)}
                      </small>
                    </span>
                  </button>

                  <button
                    type="button"
                    className={`fn-mp-bookmark ${isSaved ? 'is-active' : ''}`}
                    aria-label={isSaved ? 'Remove bookmark' : 'Save song'}
                    onClick={(e) => handleBookmark(e, song)}
                  >
                    <BookmarkIcon active={isSaved} size={20} />
                  </button>
                </div>
              );
            })}
        </div>
      </div>
    </div>,
    document.body
  );
};

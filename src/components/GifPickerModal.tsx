import React, { useEffect, useState } from 'react';
import {
  BUILTIN_GIFS,
  GIF_CATEGORIES,
  normalizeGifUrl,
  searchGifs,
  type GifItem,
} from '../services/gifService';
import { CloseIcon, SearchIcon } from './Icons';

interface GifPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (gifUrl: string, title?: string) => void;
}

export const GifPickerModal: React.FC<GifPickerModalProps> = ({ open, onClose, onSelect }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | GifItem['category']>('all');
  const [results, setResults] = useState<GifItem[]>(BUILTIN_GIFS);
  const [urlError, setUrlError] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void searchGifs(query, category).then((items) => {
        if (active) setResults(items);
      });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, query, category]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  if (!open) return null;

  const directUrl = normalizeGifUrl(query);

  const handleUseUrl = () => {
    if (!directUrl) {
      setUrlError('Paste a direct HTTPS .gif / Giphy / Tenor URL.');
      return;
    }
    setUrlError('');
    onSelect(directUrl, 'GIF');
    onClose();
  };

  return (
    <div
      className="rb-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Choose a GIF"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="rb-sheet tr-music-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="rb-sheet-handle" />
        <div className="tr-music-head">
          <h3>Add GIF</h3>
          <button type="button" className="tr-icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="tr-settings-search-row" style={{ margin: '0 0 10px' }}>
          <SearchIcon size={15} />
          <input
            type="search"
            placeholder="Search GIFs or paste a .gif link…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (urlError) setUrlError('');
            }}
            autoFocus
          />
          {query && (
            <button type="button" className="tr-settings-clear" onClick={() => setQuery('')}>
              <CloseIcon size={13} />
            </button>
          )}
        </div>

        {directUrl && (
          <button type="button" className="rb-primary-btn" style={{ marginBottom: 10 }} onClick={handleUseUrl}>
            Use pasted GIF URL
          </button>
        )}
        {urlError && <small style={{ color: 'var(--rb-danger)', marginBottom: 8 }}>{urlError}</small>}

        <div className="tr-music-chips">
          {GIF_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`tr-seg-btn ${category === c.id ? 'is-active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="tr-gif-grid">
          {results.map((gif) => (
            <button
              key={gif.id}
              type="button"
              className="tr-gif-tile"
              aria-label={gif.title}
              onClick={() => {
                onSelect(gif.url, gif.title);
                onClose();
              }}
            >
              <img src={gif.url} alt={gif.title} loading="lazy" />
              <span>{gif.title}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BUILTIN_GIFS,
  GIF_CATEGORIES,
  getSavedGiphyKey,
  normalizeGifUrl,
  searchGifs,
  setSavedGiphyKey,
  type GifItem,
} from '../services/gifService';
import { CloseIcon, SearchIcon, SettingsGearIcon } from './Icons';

interface GifPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (gifUrl: string, title?: string) => void;
}

export const GifPickerModal: React.FC<GifPickerModalProps> = ({ open, onClose, onSelect }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | GifItem['category']>('all');
  const [results, setResults] = useState<GifItem[]>(BUILTIN_GIFS);
  const [source, setSource] = useState<'giphy' | 'builtin'>('builtin');
  const [loading, setLoading] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [keyDraft, setKeyDraft] = useState(() => getSavedGiphyKey());

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void searchGifs(query, category).then((res) => {
        if (!active) return;
        setResults(res.items);
        setSource(res.source);
        setLoading(false);
      });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, query, category, showKeyBox]);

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
      setUrlError('Paste a valid Giphy/Tenor link or direct HTTPS .gif URL.');
      return;
    }
    setUrlError('');
    onSelect(directUrl, 'GIF');
    onClose();
  };

  return createPortal(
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h3>GIFs</h3>
            <span className="tr-giphy-badge">
              {source === 'giphy' ? 'GIPHY Live' : 'Animated'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="tr-icon-btn"
              aria-label="Configure Giphy API key"
              title="Giphy API key"
              onClick={() => setShowKeyBox((v) => !v)}
            >
              <SettingsGearIcon size={17} />
            </button>
            <button type="button" className="tr-icon-btn" aria-label="Close" onClick={onClose}>
              <CloseIcon size={18} />
            </button>
          </div>
        </div>

        {showKeyBox && (
          <div className="tr-giphy-key-box">
            <input
              type="password"
              placeholder="Paste free Giphy API key for unlimited GIFs"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
            />
            <button
              type="button"
              className="rb-primary-btn"
              style={{ height: 34, fontSize: 12.5, padding: '0 12px' }}
              onClick={() => {
                setSavedGiphyKey(keyDraft);
                setShowKeyBox(false);
              }}
            >
              Save
            </button>
          </div>
        )}

        <div className="tr-settings-search-row" style={{ margin: '0 0 10px' }}>
          <SearchIcon size={15} />
          <input
            type="search"
            placeholder="Search GIPHY or paste a Giphy / .gif link…"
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
            Use pasted GIF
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

        <div className={`tr-gif-grid ${source === 'giphy' ? 'is-giphy' : ''}`}>
          {loading && results.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 24, color: 'var(--rb-ink-2)', fontSize: 13 }}>
              Searching GIFs…
            </div>
          ) : results.length === 0 ? (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 24, color: 'var(--rb-ink-2)', fontSize: 13 }}>
              No matching GIFs. Paste any Giphy link above!
            </div>
          ) : (
            results.map((gif) => (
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
                {source !== 'giphy' && <span>{gif.title}</span>}
              </button>
            ))
          )}
        </div>
        {source === 'giphy' && (
          <div className="tr-giphy-attr">Powered by GIPHY</div>
        )}
      </div>
    </div>,
    document.body
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  cacheSong,
  extractSongFromCaption,
  formatCleanAltText,
  formatSongDuration,
  getCachedSongBySlug,
  getSavedSongs,
  getSongSlug,
  isSongSaved,
  pickRandomMusicTerm,
  playSongForSource,
  searchSongs,
  setMusicMuted,
  songMatchesSlug,
  stopSongPreview,
  subscribeSongPlayer,
  toggleSaveSong,
  type SongTrack,
} from '../services/musicService';
import {
  getAlgorithmSeed,
  rankSongsRandomized,
  seededShuffle,
  subscribeAlgorithmSeed,
} from '../services/feedAlgorithm';
import {
  ArrowLeftIcon,
  BookmarkIcon,
  MusicNoteIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
  ShareArrowIcon,
} from './Icons';

type SongHubTab = 'for_you' | 'trending' | 'saved' | 'posts';

export const SongPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { db, getUser, showToast } = useInstagram();
  const { navigate, goBack } = useRouter();
  const [algoSeed, setAlgoSeed] = useState<number>(() => getAlgorithmSeed());
  useEffect(() => subscribeAlgorithmSeed(setAlgoSeed), []);

  const matchingPosts = useMemo(() => {
    const matched = db.posts
      .map((p) => ({ post: p, parsed: extractSongFromCaption(p.caption) }))
      .filter((item) => songMatchesSlug(item.parsed.song, slug));
    return seededShuffle(matched, (item) => item.post.id, algoSeed);
  }, [db.posts, slug, algoSeed]);

  const matchingStories = useMemo(() => {
    return db.stories
      .map((s) => ({ story: s, parsed: extractSongFromCaption(s.caption) }))
      .filter((item) => songMatchesSlug(item.parsed.song, slug));
  }, [db.stories, slug]);

  const song: SongTrack | null = useMemo(() => {
    const fromPost =
      matchingPosts.find((m) => m.parsed.song?.artworkUrl)?.parsed.song ??
      matchingPosts[0]?.parsed.song;
    if (fromPost) return fromPost;
    const fromStory = matchingStories[0]?.parsed.song;
    if (fromStory) return fromStory;
    return getCachedSongBySlug(slug);
  }, [matchingPosts, matchingStories, slug]);

  const [tab, setTab] = useState<SongHubTab>('posts');
  const [query, setQuery] = useState('');
  const [related, setRelated] = useState<SongTrack[]>([]);
  const [savedList, setSavedList] = useState<SongTrack[]>(() => getSavedSongs());
  const [player, setPlayer] = useState({ url: null as string | null, playing: false, muted: true });
  const [saved, setSaved] = useState(() => (song ? isSongSaved(song) : false));

  useEffect(
    () =>
      subscribeSongPlayer((snap) => {
        setPlayer({ url: snap.url, playing: snap.playing, muted: snap.muted });
      }),
    []
  );

  useEffect(() => {
    if (song) cacheSong(song);
    return () => {
      stopSongPreview();
    };
  }, [song]);

  useEffect(() => {
    if (tab !== 'for_you' && tab !== 'trending') return;
    let active = true;
    const randomTerm = pickRandomMusicTerm(algoSeed + (tab === 'trending' ? 3 : 0));
    const term =
      query.trim() ||
      (tab === 'trending' ? randomTerm : algoSeed % 2 === 0 ? song?.artist || randomTerm : randomTerm);
    const timer = window.setTimeout(() => {
      void searchSongs(term)
        .then((res) => {
          if (active) setRelated(rankSongsRandomized(res, algoSeed, tab));
        })
        .catch(() => {});
    }, query.trim() ? 300 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [tab, query, song?.artist, algoSeed]);

  const savedSlugs = useMemo(() => new Set(savedList.map((s) => getSongSlug(s))), [savedList]);

  if (!song) {
    return (
      <div className="rb-page-col fn-song-page">
        <header className="tr-hub-head">
          <button type="button" className="rb-icon-btn" aria-label="Back" onClick={() => goBack('/')}>
            <ArrowLeftIcon size={21} />
          </button>
          <h1>Audio</h1>
          <span style={{ width: 36 }} />
        </header>
        <div className="hy-empty">
          <MusicNoteIcon size={28} />
          <p className="hy-empty-title">Song not found</p>
          <p className="hy-empty-sub">This audio preview is not cached yet or has no posts.</p>
          <button type="button" className="rb-primary-btn" onClick={() => navigate('/create')}>
            Pick a song
          </button>
        </div>
      </div>
    );
  }

  const isThisPlaying = player.url === song.previewUrl && player.playing && !player.muted;
  const totalUses = matchingPosts.length + matchingStories.length;
  const isTrending = totalUses >= 2;
  const shareUrl = `${window.location.origin}/audio/${getSongSlug(song)}`;

  const handlePlayToggle = () => {
    if (isThisPlaying) {
      setMusicMuted(true);
    } else {
      playSongForSource(song, `audio-page:${slug}`, true);
    }
  };

  const trackList = tab === 'saved' ? savedList : related;

  return (
    <div className="rb-page-col fn-song-page hy-view-enter">
      {/* Sleek dark audio header */}
      <header className="tr-hub-head">
        <button type="button" className="rb-icon-btn" aria-label="Back" onClick={() => goBack('/')}>
          <ArrowLeftIcon size={21} />
        </button>
        <span className="fn-song-head-title">{isTrending ? '↗ Trending Audio' : 'Audio'}</span>
        <button
          type="button"
          className="rb-icon-btn"
          aria-label="Share song"
          onClick={() => {
            if (navigator.share) {
              void navigator.share({ title: `${song.title} · ${song.artist}`, url: shareUrl }).catch(() => {});
            } else {
              navigator.clipboard?.writeText(shareUrl).catch(() => {});
              showToast('Audio link copied');
            }
          }}
        >
          <ShareArrowIcon size={19} />
        </button>
      </header>

      {/* Hero Track Card */}
      <div className="fn-song-hero">
        <button
          type="button"
          className={`fn-song-cover ${isThisPlaying ? 'is-playing' : ''}`}
          aria-label={isThisPlaying ? 'Pause audio' : 'Play audio'}
          onClick={handlePlayToggle}
        >
          {song.artworkUrl ? (
            <img src={song.artworkUrl} alt={song.title} draggable={false} />
          ) : (
            <MusicNoteIcon size={32} />
          )}
          <span className="fn-song-cover-btn">
            {isThisPlaying ? <PauseIcon size={22} /> : <PlayIcon size={22} />}
          </span>
        </button>

        <div className="fn-song-hero-meta">
          <h1>{song.title}</h1>
          <p>{song.artist} · {formatSongDuration(song.durationMs)}</p>
          <span className="fn-song-hero-count">
            {formatCompactNumber(totalUses)} {totalUses === 1 ? 'post' : 'posts'} using this audio
          </span>
        </div>
      </div>

      {/* Action Pills */}
      <div className="fn-song-actions">
        <button
          type="button"
          className="fn-song-use-pill"
          onClick={() => {
            cacheSong(song);
            navigate(`/create?song=${encodeURIComponent(getSongSlug(song))}`);
          }}
        >
          Use audio
        </button>
        <button
          type="button"
          className={`fn-song-save-btn ${saved ? 'is-active' : ''}`}
          aria-label={saved ? 'Remove saved audio' : 'Save audio'}
          onClick={() => {
            const next = toggleSaveSong(song);
            setSaved(next);
            setSavedList(getSavedSongs());
            showToast(next ? 'Audio saved' : 'Removed from saved');
          }}
        >
          <BookmarkIcon active={saved} size={20} />
        </button>
      </div>

      {/* Search + Pill Tabs matching Screenshots 8 & 9 */}
      <div className="fn-song-search-wrap">
        <div className="fn-mp-search">
          <SearchIcon size={15} />
          <input
            type="search"
            placeholder="Search…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (tab === 'posts') setTab('for_you');
            }}
          />
        </div>
      </div>

      <div className="fn-mp-tabs no-scrollbar" style={{ padding: '0 14px 10px' }}>
        {(
          [
            { id: 'posts', label: 'Posts' },
            { id: 'for_you', label: 'For you' },
            { id: 'trending', label: 'Trending' },
            { id: 'saved', label: 'Saved' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            className={`fn-mp-tab ${tab === t.id ? 'is-active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'posts' ? (
        matchingPosts.length === 0 ? (
          <div className="hy-empty" style={{ padding: '36px 20px' }}>
            <p className="hy-empty-title">Be the first to use this audio</p>
            <p className="hy-empty-sub">Tap &ldquo;Use audio&rdquo; above to add it to a post or story.</p>
          </div>
        ) : (
          <div className="tr-media-grid3">
            {matchingPosts.map(({ post, parsed }) => {
              const author = getUser(post.userId);
              const cover = post.media[0]?.src;
              return (
                <button
                  key={post.id}
                  type="button"
                  className="tr-media-tile"
                  onClick={() => navigate(`/post/${post.id}`)}
                >
                  {cover ? (
                    <img src={cover} alt={formatCleanAltText(parsed.text || post.caption, song.title, 100)} loading="lazy" draggable={false} />
                  ) : (
                    <div className="tr-media-tile-text">
                      <span>{formatCleanAltText(parsed.text, song.title, 72)}</span>
                    </div>
                  )}
                  <span className="tr-media-tile-user">{`@${(author?.username ?? 'user').trim()}`}</span>
                </button>
              );
            })}
          </div>
        )
      ) : (
        <div className="fn-mp-list" style={{ padding: '0 14px 28px' }}>
          {trackList.length === 0 ? (
            <p className="fn-mp-empty">
              {tab === 'saved' ? 'Bookmark songs to keep them here.' : 'No matching songs found.'}
            </p>
          ) : (
            trackList.map((item, idx) => {
              const itemPlaying = player.url === item.previewUrl && player.playing && !player.muted;
              const isItemSaved = savedSlugs.has(getSongSlug(item));
              return (
                <div key={item.id} className="fn-mp-row">
                  <button
                    type="button"
                    className="fn-mp-row-main"
                    onClick={() => {
                      cacheSong(item);
                      navigate(`/audio/${encodeURIComponent(getSongSlug(item))}`);
                    }}
                  >
                    <span
                      className="fn-mp-art"
                      onClick={(e) => {
                        e.stopPropagation();
                        playSongForSource(item, `audio-page:${slug}`, !itemPlaying);
                        if (itemPlaying) setMusicMuted(true);
                      }}
                    >
                      {item.artworkUrl ? (
                        <img src={item.artworkUrl} alt="" draggable={false} />
                      ) : (
                        <MusicNoteIcon size={18} />
                      )}
                      <span className={`fn-mp-art-ov ${itemPlaying ? 'is-on' : ''}`}>
                        {itemPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                      </span>
                    </span>
                    <span className="fn-mp-meta">
                      <strong>{item.title}</strong>
                      <small>
                        {(tab === 'trending' || idx % 3 === 1) && <span className="fn-mp-trend">↗ </span>}
                        {item.artist} · {formatSongDuration(item.durationMs)}
                      </small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`fn-mp-bookmark ${isItemSaved ? 'is-active' : ''}`}
                    aria-label={isItemSaved ? 'Remove bookmark' : 'Save song'}
                    onClick={() => {
                      toggleSaveSong(item);
                      const nextSaved = getSavedSongs();
                      setSavedList(nextSaved);
                      setSaved(isSongSaved(song));
                    }}
                  >
                    <BookmarkIcon active={isItemSaved} size={20} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { formatCompactNumber } from '../services/instagramApi';
import {
  cacheSong,
  extractSongFromCaption,
  getCachedSongBySlug,
  getSongSlug,
  isSongSaved,
  playSongForSource,
  setMusicMuted,
  songMatchesSlug,
  stopSongPreview,
  subscribeSongPlayer,
  toggleSaveSong,
  type SongTrack,
} from '../services/musicService';
import {
  ArrowLeftIcon,
  BookmarkIcon,
  MoreDotsIcon,
  MusicNoteIcon,
  PauseIcon,
  PlayIcon,
  ShareArrowIcon,
} from './Icons';

export const SongPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { db, getUser, showToast } = useInstagram();
  const { navigate, goBack } = useRouter();

  const matchingPosts = useMemo(() => {
    return db.posts
      .map((p) => ({ post: p, parsed: extractSongFromCaption(p.caption) }))
      .filter((item) => songMatchesSlug(item.parsed.song, slug))
      .sort((a, b) => b.post.timestampMs - a.post.timestampMs);
  }, [db.posts, slug]);

  const matchingStories = useMemo(() => {
    return db.stories
      .map((s) => ({ story: s, parsed: extractSongFromCaption(s.caption) }))
      .filter((item) => songMatchesSlug(item.parsed.song, slug));
  }, [db.stories, slug]);

  const song: SongTrack | null = useMemo(() => {
    const fromPost = matchingPosts.find((m) => m.parsed.song?.artworkUrl)?.parsed.song
      ?? matchingPosts[0]?.parsed.song;
    if (fromPost) return fromPost;
    const fromStory = matchingStories[0]?.parsed.song;
    if (fromStory) return fromStory;
    return getCachedSongBySlug(slug);
  }, [matchingPosts, matchingStories, slug]);

  const [player, setPlayer] = useState({ url: null as string | null, playing: false, muted: true });
  const [saved, setSaved] = useState(() => (song ? isSongSaved(song) : false));

  useEffect(() => subscribeSongPlayer((snap) => {
    setPlayer({ url: snap.url, playing: snap.playing, muted: snap.muted });
  }), []);

  useEffect(() => {
    if (song) {
      cacheSong(song);
    }
    return () => {
      stopSongPreview();
    };
  }, [song]);

  if (!song) {
    return (
      <div className="rb-page-col tr-media-hub">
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

  return (
    <div className="rb-page-col tr-media-hub hy-view-enter">
      <header className="tr-hub-head">
        <button type="button" className="rb-icon-btn" aria-label="Back" onClick={() => goBack('/')}>
          <ArrowLeftIcon size={21} />
        </button>
        <div className="tr-hub-head-right">
          {isTrending && <span className="tr-hub-pill">↗ Trending</span>}
          <button
            type="button"
            className="rb-icon-btn"
            aria-label="Share song"
            onClick={() => {
              navigator.clipboard?.writeText(shareUrl).catch(() => {});
              showToast('Audio link copied');
            }}
          >
            <MoreDotsIcon size={20} />
          </button>
        </div>
      </header>

      <div className="tr-audio-hero">
        <button
          type="button"
          className={`tr-audio-cover ${isThisPlaying ? 'is-playing' : ''}`}
          aria-label={isThisPlaying ? 'Pause audio' : 'Play audio'}
          onClick={handlePlayToggle}
        >
          {song.artworkUrl ? (
            <img src={song.artworkUrl} alt={song.title} />
          ) : (
            <div className="tr-audio-cover-fallback">
              <MusicNoteIcon size={30} />
            </div>
          )}
          <span className="tr-audio-cover-ctrl">
            {isThisPlaying ? <PauseIcon size={22} /> : <PlayIcon size={22} />}
          </span>
        </button>

        <div className="tr-audio-meta">
          <h1>{song.title}</h1>
          <div className="tr-audio-artist">
            <MusicNoteIcon size={13} />
            <span>{song.artist}</span>
          </div>
        </div>
      </div>

      <div className="tr-audio-stats-row">
        <span className="tr-audio-count">
          0:30 · {formatCompactNumber(totalUses)} {totalUses === 1 ? 'post' : 'posts'}
        </span>
        <div className="tr-audio-actions">
          <button
            type="button"
            className={`tr-audio-icon-btn ${saved ? 'is-active' : ''}`}
            aria-label={saved ? 'Remove saved audio' : 'Save audio'}
            onClick={() => {
              const next = toggleSaveSong(song);
              setSaved(next);
              showToast(next ? 'Audio saved' : 'Removed from saved audio');
            }}
          >
            <BookmarkIcon active={saved} size={18} />
          </button>
          <button
            type="button"
            className="tr-audio-icon-btn"
            aria-label="Share audio"
            onClick={() => {
              if (navigator.share) {
                void navigator.share({ title: `${song.title} · ${song.artist}`, url: shareUrl }).catch(() => {});
              } else {
                navigator.clipboard?.writeText(shareUrl).catch(() => {});
                showToast('Audio link copied');
              }
            }}
          >
            <ShareArrowIcon size={18} />
          </button>
        </div>
      </div>

      <div className="tr-audio-cta-wrap">
        <button
          type="button"
          className="tr-audio-use-btn"
          onClick={() => {
            cacheSong(song);
            navigate(`/create?song=${encodeURIComponent(getSongSlug(song))}`);
          }}
        >
          Use audio
        </button>
      </div>

      {/* 3-Column Grid of Posts Using This Song */}
      {matchingPosts.length === 0 ? (
        <div className="hy-empty" style={{ padding: '40px 20px' }}>
          <p className="hy-empty-title">Be the first to use this audio</p>
          <p className="hy-empty-sub">Tap &ldquo;Use audio&rdquo; above to add it to a post or story.</p>
        </div>
      ) : (
        <div className="tr-media-grid3">
          {matchingPosts.map(({ post }) => {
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
                  <img src={cover} alt={post.caption.slice(0, 40)} loading="lazy" />
                ) : (
                  <div className="tr-media-tile-text">
                    <span>{extractSongFromCaption(post.caption).text.slice(0, 72) || song.title}</span>
                  </div>
                )}
                <span className="tr-media-tile-user">@{author?.username ?? 'user'}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

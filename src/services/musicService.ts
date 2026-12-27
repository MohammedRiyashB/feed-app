// Instagram-style Songs / Music search, compact Firestore-safe encoding,
// global mute-respecting audio controller with feed auto-switching,
// saved-audio bookmarks, and /audio/:slug routing helpers.

export interface SongTrack {
  id: string;
  title: string;
  artist: string;
  previewUrl: string;
  artworkUrl?: string;
}

const SONG_TAG_RE = /\n?\[\[song:([^\]]+)\]\]\s*$/;
const SAVED_SONGS_KEY = 'feed_saved_songs_v1';
const SONG_CACHE_KEY = 'feed_song_cache_v1';

export function sanitizeField(v: string, maxLen: number): string {
  return v.replace(/[|\][\n\r]/g, ' ').trim().slice(0, maxLen);
}

export function getSongSlug(song: Pick<SongTrack, 'title' | 'artist'>): string {
  return `${song.title}-${song.artist}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'audio';
}

export function songMatchesSlug(
  song: Pick<SongTrack, 'title' | 'artist'> | null | undefined,
  slug: string
): boolean {
  if (!song || !slug) return false;
  return getSongSlug(song) === slug.toLowerCase();
}

export function cacheSong(song: SongTrack): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(SONG_CACHE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SongTrack>) : {};
    map[getSongSlug(song)] = song;
    const entries = Object.entries(map).slice(-60);
    window.localStorage.setItem(SONG_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage limits
  }
}

export function getCachedSongBySlug(slug: string): SongTrack | null {
  if (typeof window === 'undefined' || !slug) return null;
  try {
    const raw = window.localStorage.getItem(SONG_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, SongTrack>;
    return map[slug.toLowerCase()] ?? null;
  } catch {
    return null;
  }
}

export function getSavedSongs(): SongTrack[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_SONGS_KEY);
    const arr = raw ? (JSON.parse(raw) as SongTrack[]) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function isSongSaved(song: Pick<SongTrack, 'title' | 'artist'>): boolean {
  const slug = getSongSlug(song);
  return getSavedSongs().some((s) => getSongSlug(s) === slug);
}

export function toggleSaveSong(song: SongTrack): boolean {
  if (typeof window === 'undefined') return false;
  const slug = getSongSlug(song);
  const current = getSavedSongs();
  const exists = current.some((s) => getSongSlug(s) === slug);
  const next = exists ? current.filter((s) => getSongSlug(s) !== slug) : [song, ...current].slice(0, 50);
  try {
    window.localStorage.setItem(SAVED_SONGS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return !exists;
}

/**
 * Encodes song metadata into a post (2200 max) or story (300 max) caption
 * so Songs work immediately with zero Firestore rules changes.
 */
export function attachSongToCaption(
  caption: string,
  song: SongTrack | null,
  maxTotalLen = 2200
): string {
  const cleanCaption = caption.replace(SONG_TAG_RE, '').trimEnd();
  if (!song || !song.previewUrl) return cleanCaption.slice(0, maxTotalLen);

  cacheSong(song);

  const title = sanitizeField(song.title, 44);
  const artist = sanitizeField(song.artist, 36);
  const preview = song.previewUrl.trim();
  const artwork = maxTotalLen >= 600 && song.artworkUrl ? song.artworkUrl.trim() : '';

  const fullTag = artwork
    ? `\n[[song:${title}|${artist}|${preview}|${artwork}]]`
    : `\n[[song:${title}|${artist}|${preview}]]`;

  if (fullTag.length <= maxTotalLen) {
    const allowedText = Math.max(0, maxTotalLen - fullTag.length);
    return `${cleanCaption.slice(0, allowedText)}${fullTag}`;
  }
  const shortTag = `\n[[song:${title.slice(0, 24)}|${artist.slice(0, 20)}|${preview}]]`;
  if (shortTag.length <= maxTotalLen) {
    const allowedText = Math.max(0, maxTotalLen - shortTag.length);
    return `${cleanCaption.slice(0, allowedText)}${shortTag}`;
  }
  return cleanCaption.slice(0, maxTotalLen);
}

export function extractSongFromCaption(raw: string | undefined): {
  text: string;
  song: SongTrack | null;
} {
  if (!raw) return { text: '', song: null };
  const match = raw.match(SONG_TAG_RE);
  if (!match) return { text: raw, song: null };
  const parts = match[1].split('|');
  const title = parts[0]?.trim();
  const artist = parts[1]?.trim() || 'Unknown artist';
  const previewUrl = parts[2]?.trim();
  const artworkUrl = parts[3]?.trim() || undefined;
  const text = raw.replace(SONG_TAG_RE, '').trimEnd();
  if (!title || !previewUrl || !/^https?:\/\//i.test(previewUrl)) {
    return { text, song: null };
  }
  return {
    text,
    song: {
      id: `${title}-${artist}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      title,
      artist,
      previewUrl,
      artworkUrl: artworkUrl && /^https?:\/\//i.test(artworkUrl) ? artworkUrl : undefined,
    },
  };
}

interface ItunesResult {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  previewUrl?: string;
  artworkUrl60?: string;
  artworkUrl100?: string;
}

export const DEFAULT_SEARCH_TERMS = [
  'Arijit Singh',
  'Anirudh',
  'A R Rahman',
  'The Weeknd',
  'Trending Tamil',
  'Lo-fi chill',
];

export async function searchSongs(query: string): Promise<SongTrack[]> {
  const term = query.trim() || 'A R Rahman';
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=18&country=IN`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not search songs right now.');
  const json = (await res.json()) as { results?: ItunesResult[] };
  const items = Array.isArray(json.results) ? json.results : [];
  return items
    .filter((it) => it.trackName && it.previewUrl)
    .map((it) => {
      const track: SongTrack = {
        id: String(it.trackId ?? `${it.trackName}-${it.artistName}`),
        title: it.trackName || 'Untitled',
        artist: it.artistName || 'Unknown artist',
        previewUrl: it.previewUrl || '',
        artworkUrl: it.artworkUrl100 || it.artworkUrl60 || undefined,
      };
      cacheSong(track);
      return track;
    });
}

// ---- Global Singleton Preview Audio Controller ----
export interface AudioSnapshot {
  url: string | null;
  sourceKey: string | null;
  playing: boolean;
  muted: boolean;
}

let sharedAudio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let currentSourceKey: string | null = null;
let isPlaying = false;
let globalMuted = true; // Respect browser autoplay & user intent: muted until tapped
const listeners = new Set<(snap: AudioSnapshot) => void>();

function emit() {
  const snap: AudioSnapshot = {
    url: currentUrl,
    sourceKey: currentSourceKey,
    playing: isPlaying && !globalMuted,
    muted: globalMuted,
  };
  listeners.forEach((fn) => fn(snap));
}

function getAudio(): HTMLAudioElement {
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.loop = true;
    sharedAudio.preload = 'none';
    sharedAudio.addEventListener('play', () => {
      isPlaying = true;
      emit();
    });
    sharedAudio.addEventListener('pause', () => {
      isPlaying = false;
      emit();
    });
    sharedAudio.addEventListener('ended', () => {
      isPlaying = false;
      emit();
    });
  }
  return sharedAudio;
}

export function isMusicMuted(): boolean {
  return globalMuted;
}

/**
 * Sets global mute state. When muted, playback stops completely so nothing runs in background.
 */
export function setMusicMuted(muted: boolean, resumeSong?: SongTrack | null, sourceKey?: string): void {
  globalMuted = muted;
  if (muted) {
    if (sharedAudio) {
      sharedAudio.pause();
    }
    isPlaying = false;
    emit();
    return;
  }
  if (resumeSong && resumeSong.previewUrl) {
    playSongForSource(resumeSong, sourceKey ?? `song:${getSongSlug(resumeSong)}`, true);
  } else if (currentUrl && sharedAudio) {
    void sharedAudio.play().catch(() => {
      isPlaying = false;
      emit();
    });
    emit();
  } else {
    emit();
  }
}

export function playSongForSource(
  song: SongTrack,
  sourceKey: string,
  forceUnmute = false
): void {
  if (forceUnmute) {
    globalMuted = false;
  }
  currentSourceKey = sourceKey;
  if (globalMuted) {
    currentUrl = song.previewUrl;
    if (sharedAudio) sharedAudio.pause();
    isPlaying = false;
    emit();
    return;
  }
  const audio = getAudio();
  if (currentUrl !== song.previewUrl) {
    currentUrl = song.previewUrl;
    audio.src = song.previewUrl;
    audio.currentTime = 0;
  }
  if (audio.paused) {
    void audio.play().catch(() => {
      isPlaying = false;
      emit();
    });
  }
  emit();
}

export function pauseSongPlayback(): void {
  if (!sharedAudio) return;
  sharedAudio.pause();
  isPlaying = false;
  emit();
}

export function resumeSongPlayback(): void {
  if (globalMuted || !sharedAudio || !currentUrl) return;
  void sharedAudio.play().catch(() => {
    isPlaying = false;
    emit();
  });
}

export function toggleSongPreview(previewUrl: string, sourceKey?: string): void {
  const audio = getAudio();
  if (currentUrl === previewUrl && isPlaying && !globalMuted) {
    audio.pause();
    return;
  }
  globalMuted = false;
  currentSourceKey = sourceKey ?? previewUrl;
  if (currentUrl !== previewUrl) {
    currentUrl = previewUrl;
    audio.src = previewUrl;
  }
  void audio.play().catch(() => {
    isPlaying = false;
    emit();
  });
  emit();
}

export function stopSongPreview(): void {
  if (sharedAudio) {
    sharedAudio.pause();
    sharedAudio.removeAttribute('src');
  }
  currentUrl = null;
  currentSourceKey = null;
  isPlaying = false;
  emit();
}

export function subscribeSongPlayer(fn: (snap: AudioSnapshot) => void): () => void {
  listeners.add(fn);
  fn({
    url: currentUrl,
    sourceKey: currentSourceKey,
    playing: isPlaying && !globalMuted,
    muted: globalMuted,
  });
  return () => {
    listeners.delete(fn);
  };
}

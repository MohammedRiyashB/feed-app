// Instagram-style Songs / Music search, compact Firestore-safe encoding,
// intelligent single-owner audio arbiter (story > audio-page > lightbox > feed),
// global mute-respecting controller, saved-audio bookmarks, and /audio/:slug helpers.

export interface SongTrack {
  id: string;
  title: string;
  artist: string;
  previewUrl: string;
  artworkUrl?: string;
  durationMs?: number;
}

export type AudioContextMode = 'none' | 'feed' | 'note' | 'story' | 'audio-page' | 'lightbox';

const SONG_TAG_END_RE = /\n?\[\[song:([^\]]*)(?:\]\]|$)\s*$/;
const SONG_TAG_ANY_RE = /\s*\[\[song:[\s\S]*?(?:\]\]|$)/gi;
const SAVED_SONGS_KEY = 'feed_saved_songs_v1';
const SONG_CACHE_KEY = 'feed_song_cache_v1';

export function trimWordBoundary(raw: string, maxLen: number): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return cut.replace(/[,;&·:\-–—\s]+$/, '').trim();
}

/** Strips ALL [[song:...]] metadata tags (including truncated/unclosed tags left by old writes). */
export function stripSongTags(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .replace(SONG_TAG_ANY_RE, '')
    .replace(/\[\[song:?.*$/i, '')
    .trimEnd();
}

/**
 * Produces clean, human-readable image alt text with zero raw [[song:...]] metadata,
 * zero bare URLs, and clean word-boundary trimming (no mid-word cut-offs).
 */
export function formatCleanAltText(
  raw: string | undefined,
  fallback = 'Shared photo',
  maxLen = 140
): string {
  const cleaned = stripSongTags(raw)
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  return trimWordBoundary(cleaned, maxLen) || fallback;
}

function isCompleteArtworkUrl(url: string | undefined): boolean {
  if (!url) return false;
  const u = url.trim();
  if (!/^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+/i.test(u)) return false;
  if (u.endsWith('-') || u.endsWith('/') || u.endsWith('.') || u.endsWith('_')) return false;
  if (/mzstatic\.com/i.test(u)) {
    return /\.(jpg|jpeg|png|webp|avif)(\?|$)/i.test(u) || /\/\d+x\d+bb\.(jpg|jpeg|png|webp)/i.test(u);
  }
  return true;
}

export function formatSongDuration(durationMs?: number): string {
  if (!durationMs || !Number.isFinite(durationMs) || durationMs <= 0) return '0:30';
  const totalSec = Math.round(durationMs / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec < 10 ? '0' : ''}${sec}`;
}

export function sanitizeField(v: string, maxLen: number): string {
  const clean = v.replace(/[|\][\n\r]/g, ' ').replace(/\s+/g, ' ').trim();
  return trimWordBoundary(clean, maxLen);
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
 * without ever truncating URLs or slicing inside the [[song:...]] tag.
 */
export function attachSongToCaption(
  caption: string,
  song: SongTrack | null,
  maxTotalLen = 2200
): string {
  const cleanCaption = stripSongTags(caption);
  if (!song || !song.previewUrl) return trimWordBoundary(cleanCaption, maxTotalLen);

  cacheSong(song);

  const title = sanitizeField(song.title, 80);
  const artist = sanitizeField(song.artist, 60);
  const preview = song.previewUrl.trim();
  const artwork =
    maxTotalLen >= 600 && isCompleteArtworkUrl(song.artworkUrl)
      ? song.artworkUrl!.trim()
      : '';

  const fullTag = artwork
    ? `\n[[song:${title}|${artist}|${preview}|${artwork}]]`
    : `\n[[song:${title}|${artist}|${preview}]]`;

  if (fullTag.length <= maxTotalLen) {
    const allowedText = Math.max(0, maxTotalLen - fullTag.length);
    return `${trimWordBoundary(cleanCaption, allowedText)}${fullTag}`;
  }
  const shortTag = `\n[[song:${sanitizeField(title, 36)}|${sanitizeField(artist, 28)}|${preview}]]`;
  if (shortTag.length <= maxTotalLen) {
    const allowedText = Math.max(0, maxTotalLen - shortTag.length);
    return `${trimWordBoundary(cleanCaption, allowedText)}${shortTag}`;
  }
  return trimWordBoundary(cleanCaption, maxTotalLen);
}

export function extractSongFromCaption(raw: string | undefined): {
  text: string;
  song: SongTrack | null;
} {
  if (!raw) return { text: '', song: null };
  const text = stripSongTags(raw);
  const match = raw.match(SONG_TAG_END_RE) ?? raw.match(/\[\[song:([^\]]*)(?:\]\]|$)/i);
  if (!match) return { text, song: null };
  const parts = match[1].split('|');
  const title = parts[0]?.replace(/[,;&·:\-–—\s]+$/, '').trim();
  const artist = (parts[1]?.replace(/[,;&·:\-–—\s]+$/, '').trim()) || 'Unknown artist';
  const previewUrl = parts[2]?.trim();
  const rawArt = parts[3]?.trim();
  const artworkUrl = isCompleteArtworkUrl(rawArt) ? rawArt : undefined;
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
      artworkUrl,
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
  trackTimeMillis?: number;
}

export const DEFAULT_SEARCH_TERMS = [
  'Arijit Singh',
  'Anirudh Ravichander',
  'A R Rahman',
  'The Weeknd',
  'Trending Tamil',
  'Lo-fi chill',
  'Pop hits 2026',
  'Hip hop beats',
  'Indie acoustic',
  'Soundtrack epic',
];

export function pickRandomMusicTerm(seed?: number): string {
  const idx =
    seed !== undefined
      ? Math.abs(seed) % DEFAULT_SEARCH_TERMS.length
      : Math.floor(Math.random() * DEFAULT_SEARCH_TERMS.length);
  return DEFAULT_SEARCH_TERMS[idx] || 'A R Rahman';
}

export async function searchSongs(query: string): Promise<SongTrack[]> {
  const term = query.trim() || pickRandomMusicTerm();
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=25&country=IN`;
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
        ...(it.trackTimeMillis ? { durationMs: it.trackTimeMillis } : {}),
      };
      cacheSong(track);
      return track;
    });
}

// ---- Intelligent Global Singleton Audio Arbiter ----
export interface AudioSnapshot {
  url: string | null;
  sourceKey: string | null;
  mode: AudioContextMode;
  playing: boolean;
  muted: boolean;
}

interface VisiblePostEntry {
  song: SongTrack;
  ratio: number;
  distance: number; // px from viewport vertical center
}

let sharedAudio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let currentSourceKey: string | null = null;
let activeMode: AudioContextMode = 'none';
let isPlaying = false;
let globalMuted = true; // Respect browser autoplay & user intent
let visibilityHooked = false;
const feedVisiblePosts = new Map<string, VisiblePostEntry>();
const listeners = new Set<(snap: AudioSnapshot) => void>();

function ensureVisibilityListener() {
  if (visibilityHooked || typeof document === 'undefined') return;
  visibilityHooked = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && sharedAudio && !sharedAudio.paused) {
      sharedAudio.pause();
      isPlaying = false;
      emit();
    }
  });
}

function emit() {
  const snap: AudioSnapshot = {
    url: currentUrl,
    sourceKey: currentSourceKey,
    mode: activeMode,
    playing: isPlaying && !globalMuted,
    muted: globalMuted,
  };
  listeners.forEach((fn) => fn(snap));
}

function getAudio(): HTMLAudioElement {
  ensureVisibilityListener();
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

function hardPause() {
  if (sharedAudio) {
    sharedAudio.pause();
  }
  isPlaying = false;
}

function hardStop() {
  if (sharedAudio) {
    sharedAudio.pause();
    sharedAudio.removeAttribute('src');
    sharedAudio.load();
  }
  currentUrl = null;
  currentSourceKey = null;
  isPlaying = false;
}

function inferMode(sourceKey: string): AudioContextMode {
  if (sourceKey.startsWith('story:')) return 'story';
  if (sourceKey.startsWith('note:')) return 'note';
  if (sourceKey.startsWith('audio-page:')) return 'audio-page';
  if (sourceKey.startsWith('lightbox:')) return 'lightbox';
  if (sourceKey.startsWith('post:')) return 'feed';
  return activeMode;
}

function modeAllowed(requested: AudioContextMode): boolean {
  if (requested === 'note') return true;
  if (activeMode === 'story') return requested === 'story';
  if (activeMode === 'note') return false;
  if (activeMode === 'lightbox') return requested === 'lightbox';
  if (activeMode === 'audio-page') return requested === 'audio-page';
  if (activeMode === 'feed') return requested === 'feed';
  return false;
}

function evaluateBestFeedPost() {
  if (activeMode !== 'feed' || globalMuted) return;
  let bestId: string | null = null;
  let bestEntry: VisiblePostEntry | null = null;
  let bestScore = -Infinity;

  feedVisiblePosts.forEach((entry, postId) => {
    if (entry.ratio < 0.42) return;
    // Favor highest visible fraction and closest to viewport center
    const score = entry.ratio * 100 - Math.min(entry.distance / 12, 45);
    if (score > bestScore) {
      bestScore = score;
      bestId = postId;
      bestEntry = entry;
    }
  });

  if (!bestId || !bestEntry) {
    if (currentSourceKey?.startsWith('post:')) {
      hardPause();
      emit();
    }
    return;
  }

  const chosen: VisiblePostEntry = bestEntry;
  const targetKey = `post:${bestId}`;
  if (currentSourceKey === targetKey && currentUrl === chosen.song.previewUrl && isPlaying) {
    return;
  }
  const audio = getAudio();
  audio.muted = false;
  audio.volume = 1;
  currentSourceKey = targetKey;
  if (currentUrl !== chosen.song.previewUrl) {
    currentUrl = chosen.song.previewUrl;
    audio.src = chosen.song.previewUrl;
    audio.currentTime = 0;
  }
  void audio.play().catch(() => {
    isPlaying = false;
    emit();
  });
  emit();
}

export function isMusicMuted(): boolean {
  return globalMuted;
}

export function getAudioContextMode(): AudioContextMode {
  return activeMode;
}

/**
 * Transitions the global audio owner. Leaving the feed or opening a story
 * immediately halts previous playback so audio never leaks between views.
 */
export function setAudioContext(next: AudioContextMode): void {
  if (activeMode === next) return;
  activeMode = next;
  if (next === 'none') {
    feedVisiblePosts.clear();
    hardStop();
    emit();
    return;
  }
  if (next === 'story') {
    // Pause feed track immediately; StoryViewer will play its own song (or stay silent)
    hardStop();
    emit();
    return;
  }
  if (next === 'audio-page' || next === 'note') {
    hardStop();
    emit();
    return;
  }
  if (next === 'feed') {
    if (currentSourceKey && !currentSourceKey.startsWith('post:')) {
      hardStop();
    }
    emit();
    evaluateBestFeedPost();
  }
}

/**
 * Clears tracked feed posts and stops any stale feed audio when switching tabs/routes.
 */
export function resetFeedAudio(): void {
  feedVisiblePosts.clear();
  if (activeMode === 'feed' || currentSourceKey?.startsWith('post:')) {
    hardStop();
    emit();
  }
}

export function updateFeedPostVisibility(
  postId: string,
  song: SongTrack,
  ratio: number,
  distanceFromCenter: number
): void {
  if (ratio <= 0.1) {
    feedVisiblePosts.delete(postId);
  } else {
    feedVisiblePosts.set(postId, { song, ratio, distance: distanceFromCenter });
  }
  if (activeMode === 'feed' && !globalMuted) {
    evaluateBestFeedPost();
  }
}

export function unregisterFeedPost(postId: string): void {
  const deleted = feedVisiblePosts.delete(postId);
  if (currentSourceKey === `post:${postId}`) {
    hardPause();
    emit();
  }
  if (deleted && activeMode === 'feed' && !globalMuted) {
    evaluateBestFeedPost();
  }
}

/**
 * Toggles ONLY the HTMLAudioElement muted property without pausing or resetting currentTime.
 * Keeps Story background music playing continuously in exact sync while toggling sound.
 */
export function setAudioMutedOnly(muted: boolean): void {
  globalMuted = muted;
  if (sharedAudio) {
    sharedAudio.muted = muted;
    if (!muted) {
      sharedAudio.volume = 1;
      if (currentUrl && sharedAudio.paused) {
        void sharedAudio.play().catch(() => {
          isPlaying = false;
          emit();
        });
      }
    }
  }
  emit();
}

/**
 * Sets global mute state. When muted, playback stops completely so nothing runs in background.
 */
export function setMusicMuted(muted: boolean, resumeSong?: SongTrack | null, sourceKey?: string): void {
  globalMuted = muted;
  if (muted) {
    hardPause();
    emit();
    return;
  }
  if (resumeSong && resumeSong.previewUrl && sourceKey) {
    const inferred = inferMode(sourceKey);
    if (inferred === 'story' || inferred === 'lightbox' || inferred === 'audio-page' || inferred === 'feed') {
      activeMode = inferred;
    }
    playSongForSource(resumeSong, sourceKey, true);
    return;
  }
  if (activeMode === 'feed') {
    evaluateBestFeedPost();
    return;
  }
  if (currentUrl && sharedAudio) {
    sharedAudio.muted = false;
    void sharedAudio.play().catch(() => {
      isPlaying = false;
      emit();
    });
  }
  emit();
}

export function playSongForSource(
  song: SongTrack,
  sourceKey: string,
  forceUnmute = false
): void {
  const reqMode = inferMode(sourceKey);
  if (forceUnmute) {
    globalMuted = false;
    if (reqMode === 'note' || reqMode === 'story' || reqMode === 'audio-page' || reqMode === 'lightbox') {
      activeMode = reqMode;
    }
  }
  // Never allow feed posts to steal playback from story, note, audio-page, lightbox, or non-feed tabs
  if (!modeAllowed(reqMode)) {
    return;
  }
  if (globalMuted) {
    currentSourceKey = sourceKey;
    currentUrl = song.previewUrl;
    hardPause();
    emit();
    return;
  }
  const audio = getAudio();
  audio.muted = false;
  audio.volume = 1;
  const changingTrack = currentUrl !== song.previewUrl;
  currentSourceKey = sourceKey;
  if (changingTrack) {
    currentUrl = song.previewUrl;
    audio.src = song.previewUrl;
    audio.currentTime = 0;
  }
  if (audio.paused || changingTrack) {
    void audio.play().catch(() => {
      isPlaying = false;
      emit();
    });
  }
  emit();
}

export function pauseSongPlayback(expectedPrefix?: string): void {
  if (expectedPrefix && currentSourceKey && !currentSourceKey.startsWith(expectedPrefix)) {
    return;
  }
  hardPause();
  emit();
}

export function resumeSongPlayback(expectedPrefix?: string): void {
  if (!sharedAudio || !currentUrl) return;
  if (expectedPrefix && currentSourceKey && !currentSourceKey.startsWith(expectedPrefix)) {
    return;
  }
  sharedAudio.muted = globalMuted;
  if (sharedAudio.paused) {
    void sharedAudio.play().catch(() => {
      isPlaying = false;
      emit();
    });
  }
}

export function toggleSongPreview(previewUrl: string, sourceKey?: string): void {
  const audio = getAudio();
  if (currentUrl === previewUrl && isPlaying && !globalMuted) {
    audio.pause();
    return;
  }
  globalMuted = false;
  audio.muted = false;
  audio.volume = 1;
  const nextKey = sourceKey ?? `note:${previewUrl}`;
  const reqMode = inferMode(nextKey);
  if (reqMode === 'note' || reqMode === 'audio-page' || reqMode === 'story') {
    activeMode = reqMode;
  }
  currentSourceKey = nextKey;
  if (currentUrl !== previewUrl) {
    currentUrl = previewUrl;
    audio.src = previewUrl;
    audio.currentTime = 0;
  }
  void audio.play().catch(() => {
    isPlaying = false;
    emit();
  });
  emit();
}

export function stopSongPreview(): void {
  hardStop();
  emit();
}

export function subscribeSongPlayer(fn: (snap: AudioSnapshot) => void): () => void {
  listeners.add(fn);
  fn({
    url: currentUrl,
    sourceKey: currentSourceKey,
    mode: activeMode,
    playing: isPlaying && !globalMuted,
    muted: globalMuted,
  });
  return () => {
    listeners.delete(fn);
  };
}

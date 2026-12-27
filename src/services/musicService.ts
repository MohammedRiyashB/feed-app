// Instagram-style Songs / Music search, compact Firestore-safe encoding, and singleton audio player.

export interface SongTrack {
  id: string;
  title: string;
  artist: string;
  previewUrl: string;
  artworkUrl?: string;
}

const SONG_TAG_RE = /\n?\[\[song:([^\]]+)\]\]\s*$/;

export function sanitizeField(v: string, maxLen: number): string {
  return v.replace(/[|\][\n\r]/g, ' ').trim().slice(0, maxLen);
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

  const title = sanitizeField(song.title, 44);
  const artist = sanitizeField(song.artist, 36);
  const preview = song.previewUrl.trim();
  const artwork = maxTotalLen >= 600 && song.artworkUrl ? song.artworkUrl.trim() : '';

  const fullTag = artwork
    ? `\n[[song:${title}|${artist}|${preview}|${artwork}]]`
    : `\n[[song:${title}|${artist}|${preview}]]`;

  // Ensure combined caption + tag strictly obeys Firestore length limits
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
    .map((it) => ({
      id: String(it.trackId ?? `${it.trackName}-${it.artistName}`),
      title: it.trackName || 'Untitled',
      artist: it.artistName || 'Unknown artist',
      previewUrl: it.previewUrl || '',
      artworkUrl: it.artworkUrl100 || it.artworkUrl60 || undefined,
    }));
}

// ---- Global Singleton Preview Audio Controller ----
interface AudioSnapshot {
  url: string | null;
  playing: boolean;
}

let sharedAudio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;
let isPlaying = false;
const listeners = new Set<(snap: AudioSnapshot) => void>();

function emit() {
  const snap: AudioSnapshot = { url: currentUrl, playing: isPlaying };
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

export function toggleSongPreview(previewUrl: string): void {
  const audio = getAudio();
  if (currentUrl === previewUrl && isPlaying) {
    audio.pause();
    return;
  }
  if (currentUrl !== previewUrl) {
    currentUrl = previewUrl;
    audio.src = previewUrl;
  }
  void audio.play().catch(() => {
    isPlaying = false;
    emit();
  });
}

export function stopSongPreview(): void {
  if (!sharedAudio) return;
  sharedAudio.pause();
  currentUrl = null;
  isPlaying = false;
  emit();
}

export function subscribeSongPlayer(fn: (snap: AudioSnapshot) => void): () => void {
  listeners.add(fn);
  fn({ url: currentUrl, playing: isPlaying });
  return () => {
    listeners.delete(fn);
  };
}

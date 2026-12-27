import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { firestoreDb } from '../firebase';
import type { SongTrack } from './musicService';

export type NoteAudience = 'friends' | 'close_friends';

export interface NoteBubbleTheme {
  id: string;
  label: string;
  background: string;
  color: string;
  border?: string;
}

export interface NoteVibeBadge {
  id: string;
  emoji: string;
  label: string;
  accent: string;
}

export interface UserNote {
  userId: string;
  username: string;
  avatar: string;
  text: string;
  bubbleThemeId: string;
  vibeBadgeId?: string;
  song?: SongTrack & { lyrics?: string };
  location?: string;
  gifUrl?: string;
  audience: NoteAudience;
  reactions?: Record<string, string>; // uid -> emoji
  createdAtMs: number;
  updatedAtMs: number;
  expiresAtMs: number;
}

export const NOTE_TTL_MS = 24 * 60 * 60 * 1000;
const LOCAL_NOTES_KEY = 'feed_notes_cache_v1';

// Unique FEED gradient & glass bubble palette (distinct from Instagram)
export const NOTE_BUBBLE_THEMES: NoteBubbleTheme[] = [
  {
    id: 'obsidian',
    label: 'Obsidian',
    background: 'rgba(30, 32, 39, 0.96)',
    color: '#f5f6f8',
    border: '1px solid rgba(255,255,255,0.1)',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    background: 'linear-gradient(135deg, #00d2a0 0%, #2b7fff 55%, #7c3aed 100%)',
    color: '#ffffff',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    background: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
    color: '#ffffff',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    background: 'linear-gradient(135deg, #38bdf8 0%, #1d4ed8 100%)',
    color: '#ffffff',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    background: 'linear-gradient(135deg, #ff7e5f 0%, #f59e0b 100%)',
    color: '#1b1108',
  },
  {
    id: 'berry',
    label: 'Berry',
    background: 'linear-gradient(135deg, #f472b6 0%, #be185d 100%)',
    color: '#ffffff',
  },
  {
    id: 'lavender',
    label: 'Cloud',
    background: 'linear-gradient(160deg, #fce7f3 0%, #ffffff 72%)',
    color: '#1f2330',
    border: '1px solid rgba(244,114,182,0.28)',
  },
  {
    id: 'mint',
    label: 'Mint',
    background: 'linear-gradient(135deg, #86efac 0%, #22c55e 100%)',
    color: '#052e16',
  },
  {
    id: 'cyber',
    label: 'Cyber',
    background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 60%, #f97316 100%)',
    color: '#ffffff',
  },
  {
    id: 'slate',
    label: 'Frost',
    background: 'rgba(241, 245, 249, 0.96)',
    color: '#0f172a',
    border: '1px solid rgba(15,23,42,0.1)',
  },
];

export const NOTE_VIBE_BADGES: NoteVibeBadge[] = [
  { id: 'none', emoji: '', label: 'None', accent: 'transparent' },
  { id: 'battery', emoji: '🪫', label: '1%', accent: '#22c55e' },
  { id: 'disco', emoji: '🪩', label: 'Party', accent: '#ec4899' },
  { id: 'star', emoji: '🌟', label: 'Star', accent: '#facc15' },
  { id: 'sleep', emoji: '💤', label: 'Sleepy', accent: '#c084fc' },
  { id: 'coffee', emoji: '☕', label: 'Chill', accent: '#d97706' },
  { id: 'fire', emoji: '🔥', label: 'Lit', accent: '#f97316' },
];

export const NOTE_QUICK_REACTIONS = ['🥺', '😭', '😍', '🔥', '😂'];

export function getNoteBubbleTheme(themeId?: string): NoteBubbleTheme {
  return NOTE_BUBBLE_THEMES.find((t) => t.id === themeId) ?? NOTE_BUBBLE_THEMES[0];
}

export function getNoteVibeBadge(badgeId?: string): NoteVibeBadge | undefined {
  if (!badgeId || badgeId === 'none') return undefined;
  return NOTE_VIBE_BADGES.find((b) => b.id === badgeId);
}

export function formatNoteRelativeTime(createdAtMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAtMs) / 1000));
  if (diffSec < 60) return 'now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  return '1d';
}

function readLocalNotes(): UserNote[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as UserNote[];
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter((n) => n && n.userId && n.expiresAtMs > now);
  } catch {
    return [];
  }
}

function writeLocalNotes(notes: UserNote[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_NOTES_KEY, JSON.stringify(notes.slice(0, 100)));
  } catch {
    // ignore quota errors
  }
}

function normalizeNoteDoc(id: string, data: Record<string, unknown>): UserNote | null {
  const expiresAtMs = Number(data.expiresAtMs || 0);
  if (!expiresAtMs || expiresAtMs <= Date.now()) return null;
  const rawSong = data.song as Record<string, unknown> | undefined;
  const song =
    rawSong && typeof rawSong.title === 'string' && typeof rawSong.previewUrl === 'string'
      ? {
          id: String(rawSong.id || rawSong.title),
          title: String(rawSong.title).slice(0, 80),
          artist: String(rawSong.artist || '').slice(0, 80),
          previewUrl: String(rawSong.previewUrl),
          ...(typeof rawSong.artworkUrl === 'string' ? { artworkUrl: rawSong.artworkUrl } : {}),
          ...(typeof rawSong.lyrics === 'string' ? { lyrics: rawSong.lyrics.slice(0, 280) } : {}),
        }
      : undefined;

  return {
    userId: String(data.userId || id),
    username: String(data.username || 'user'),
    avatar: String(data.avatar || ''),
    text: String(data.text || '').slice(0, 100),
    bubbleThemeId: String(data.bubbleThemeId || 'obsidian'),
    ...(typeof data.vibeBadgeId === 'string' ? { vibeBadgeId: data.vibeBadgeId } : {}),
    ...(song ? { song } : {}),
    ...(typeof data.location === 'string' && data.location.trim()
      ? { location: data.location.trim().slice(0, 72) }
      : {}),
    ...(typeof data.gifUrl === 'string' && /^https:\/\//i.test(data.gifUrl)
      ? { gifUrl: data.gifUrl }
      : {}),
    audience: data.audience === 'close_friends' ? 'close_friends' : 'friends',
    reactions:
      data.reactions && typeof data.reactions === 'object'
        ? (data.reactions as Record<string, string>)
        : {},
    createdAtMs: Number(data.createdAtMs || Date.now()),
    updatedAtMs: Number(data.updatedAtMs || Date.now()),
    expiresAtMs,
  };
}

export function subscribeNotes(onNotes: (notes: UserNote[]) => void): Unsubscribe {
  onNotes(readLocalNotes());
  try {
    return onSnapshot(
      collection(firestoreDb, 'notes'),
      (snap) => {
        const list: UserNote[] = [];
        for (const d of snap.docs) {
          const parsed = normalizeNoteDoc(d.id, d.data() as Record<string, unknown>);
          if (parsed) list.push(parsed);
        }
        list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        writeLocalNotes(list);
        onNotes(list);
      },
      () => {
        // Gracefully keep local cache if Firestore notes rule hasn't been pasted yet
        onNotes(readLocalNotes());
      }
    );
  } catch {
    return () => {};
  }
}

export async function publishUserNote(note: UserNote): Promise<{ synced: boolean; error?: string }> {
  const local = readLocalNotes().filter((n) => n.userId !== note.userId);
  writeLocalNotes([note, ...local]);

  try {
    await setDoc(doc(firestoreDb, 'notes', note.userId), {
      userId: note.userId,
      username: note.username,
      avatar: note.avatar.slice(0, 200000),
      text: note.text.slice(0, 100),
      bubbleThemeId: note.bubbleThemeId,
      ...(note.vibeBadgeId ? { vibeBadgeId: note.vibeBadgeId } : {}),
      ...(note.song
        ? {
            song: {
              id: note.song.id,
              title: note.song.title.slice(0, 80),
              artist: note.song.artist.slice(0, 80),
              previewUrl: note.song.previewUrl,
              ...(note.song.artworkUrl ? { artworkUrl: note.song.artworkUrl } : {}),
              ...(note.song.lyrics ? { lyrics: note.song.lyrics.slice(0, 280) } : {}),
            },
          }
        : {}),
      ...(note.location ? { location: note.location.slice(0, 72) } : {}),
      ...(note.gifUrl ? { gifUrl: note.gifUrl } : {}),
      audience: note.audience,
      reactions: note.reactions ?? {},
      createdAtMs: Math.floor(note.createdAtMs),
      updatedAtMs: Math.floor(note.updatedAtMs),
      expiresAtMs: Math.floor(note.expiresAtMs),
    });
    return { synced: true };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'permission-denied') {
      return {
        synced: false,
        error: 'Saved on this device. Paste updated firestore.rules to sync Notes to friends.',
      };
    }
    return { synced: false, error: 'Saved locally — will sync when back online.' };
  }
}

export async function deleteUserNote(userId: string): Promise<void> {
  writeLocalNotes(readLocalNotes().filter((n) => n.userId !== userId));
  try {
    await deleteDoc(doc(firestoreDb, 'notes', userId));
  } catch {
    // ignore if rules pending
  }
}

export async function reactToUserNote(
  noteOwnerId: string,
  reactorUid: string,
  emoji: string | null
): Promise<void> {
  const local = readLocalNotes();
  const nextLocal = local.map((n) => {
    if (n.userId !== noteOwnerId) return n;
    const reactions = { ...(n.reactions ?? {}) };
    if (emoji) reactions[reactorUid] = emoji;
    else delete reactions[reactorUid];
    return { ...n, reactions };
  });
  writeLocalNotes(nextLocal);

  try {
    const target = nextLocal.find((n) => n.userId === noteOwnerId);
    if (!target) return;
    await updateDoc(doc(firestoreDb, 'notes', noteOwnerId), {
      reactions: target.reactions ?? {},
    });
  } catch {
    // ignore if rules pending
  }
}

/**
 * Fetches a concise 2–4 line lyrics snippet for a selected song (best-effort, 3.5s timeout).
 */
export async function fetchLyricsSnippet(artist: string, title: string): Promise<string> {
  const cleanArtist = artist.split(',')[0].trim();
  const cleanTitle = title.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  if (!cleanArtist || !cleanTitle) return '';

  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(
      `https://api.lyrics.ovh/v1/${encodeURIComponent(cleanArtist)}/${encodeURIComponent(cleanTitle)}`,
      { signal: ctrl.signal }
    );
    if (!res.ok) return '';
    const data = (await res.json()) as { lyrics?: string };
    const lines = String(data.lyrics || '')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !/^paroles de la chanson/i.test(l));
    return lines.slice(0, 4).join('\n').slice(0, 240);
  } catch {
    return '';
  } finally {
    window.clearTimeout(timer);
  }
}

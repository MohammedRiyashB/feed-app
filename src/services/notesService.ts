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
  swatchBg: string;
  bubbleBg: string;
  bubbleColor: string;
}

export interface UserNote {
  userId: string;
  username: string;
  avatar: string;
  text: string;
  bubbleThemeId: string;
  vibeBadgeId?: string;
  bubbleEmoji?: string; // Any custom emoji selected from the Emoji Picker
  song?: SongTrack;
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
const RECENT_EMOJIS_KEY = 'feed_note_recent_emojis_v1';

// Instagram-style paged Bubble Editor colors (Pages 2–5)
export const NOTE_COLOR_PAGES: NoteBubbleTheme[][] = [
  // Page 2: Greens & Blues
  [
    { id: 'mint-soft', label: 'Mint Soft', background: '#6ee7a0', color: '#052e16' },
    { id: 'emerald-bright', label: 'Emerald', background: '#16c95f', color: '#042612' },
    { id: 'forest', label: 'Forest', background: '#0e7a37', color: '#ffffff' },
    { id: 'sky', label: 'Sky', background: '#7ec8ff', color: '#082036' },
    { id: 'azure', label: 'Azure', background: '#0095ff', color: '#ffffff' },
    { id: 'cobalt', label: 'Cobalt', background: '#0f4fa8', color: '#ffffff' },
  ],
  // Page 3: Lavenders, Purples & Magentas
  [
    { id: 'lilac', label: 'Lilac', background: '#c4a4ff', color: '#1e1036' },
    { id: 'violet', label: 'Violet', background: '#7c3aed', color: '#ffffff' },
    { id: 'indigo', label: 'Indigo', background: '#4c1d95', color: '#ffffff' },
    { id: 'orchid', label: 'Orchid', background: '#ff96ff', color: '#330633' },
    { id: 'magenta', label: 'Magenta', background: '#d400c9', color: '#ffffff' },
    { id: 'plum', label: 'Plum', background: '#7a0072', color: '#ffffff' },
  ],
  // Page 4: Pinks, Corals & Reds
  [
    { id: 'blush', label: 'Blush', background: '#ff98cf', color: '#360620' },
    { id: 'hotpink', label: 'Hot Pink', background: '#ff0073', color: '#ffffff' },
    { id: 'crimson-dark', label: 'Berry', background: '#940044', color: '#ffffff' },
    { id: 'coral', label: 'Coral', background: '#ff8a92', color: '#38090c' },
    { id: 'red', label: 'Crimson', background: '#ff232d', color: '#ffffff' },
    { id: 'ruby', label: 'Ruby', background: '#b3000a', color: '#ffffff' },
  ],
  // Page 5: Sunset, Gold & Dark Neutral
  [
    { id: 'peach', label: 'Peach', background: '#ffb07c', color: '#331604' },
    { id: 'amber', label: 'Amber', background: '#ff8800', color: '#1f0e00' },
    { id: 'gold', label: 'Gold', background: '#facc15', color: '#271e00' },
    { id: 'aurora', label: 'Aurora', background: 'linear-gradient(135deg, #00d2a0 0%, #2b7fff 55%, #7c3aed 100%)', color: '#ffffff' },
    { id: 'cloud', label: 'Cloud', background: 'linear-gradient(160deg, #fce7f3 0%, #ffffff 78%)', color: '#1f2330' },
    { id: 'obsidian', label: 'Default', background: '#26282e', color: '#f5f6f8', border: '1px solid rgba(255,255,255,0.09)' },
  ],
];

export const NOTE_BUBBLE_THEMES: NoteBubbleTheme[] = [
  { id: 'obsidian', label: 'Default', background: '#26282e', color: '#f5f6f8', border: '1px solid rgba(255,255,255,0.09)' },
  ...NOTE_COLOR_PAGES.flat(),
];

// Page 1: Vibe/Mood sticker preset tiles (matching Bubble Editor screenshots)
export const NOTE_VIBE_BADGES: NoteVibeBadge[] = [
  { id: 'battery', emoji: '🪫', label: '1%', swatchBg: 'linear-gradient(135deg, #22c55e, #86efac)', bubbleBg: 'linear-gradient(180deg, #bbf7d0 0%, #f0fdf4 100%)', bubbleColor: '#052e16' },
  { id: 'disco', emoji: '🪩', label: 'Party', swatchBg: 'linear-gradient(135deg, #f472b6, #e879f9)', bubbleBg: 'linear-gradient(180deg, #ff70e0 0%, #f8fafc 75%)', bubbleColor: '#1f1629' },
  { id: 'star', emoji: '🌟', label: 'Star', swatchBg: 'linear-gradient(135deg, #cbd5e1, #f8fafc)', bubbleBg: 'linear-gradient(180deg, #e2e8f0 0%, #ffffff 100%)', bubbleColor: '#0f172a' },
  { id: 'fire', emoji: '🔥', label: 'Mood', swatchBg: 'linear-gradient(135deg, #bae6fd, #38bdf8)', bubbleBg: 'linear-gradient(180deg, #bae6fd 0%, #f0f9ff 100%)', bubbleColor: '#0c2740' },
  { id: 'sleep', emoji: '💤', label: 'Sleepy', swatchBg: 'linear-gradient(135deg, #fce7f3, #f5f3ff)', bubbleBg: 'linear-gradient(180deg, #fce7f3 0%, #ffffff 78%)', bubbleColor: '#27272a' },
];

export const NOTE_QUICK_REACTIONS = ['🥺', '😭', '😍', '🔥', '😂'];

export interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  emojis: string[];
}

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'smileys',
    label: 'Smileys & people',
    icon: '😀',
    emojis: [
      '😀','😃','😄','😁','😆','😅','🤣','😂','🙂','🙃','🫠','😉','😊','😇','🥰','😍','🤩','😘',
      '😗','😚','😙','🥲','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🫣','🤫','🤔','🫡','🤐','🤨',
      '😐','😑','😶','🫥','😏','😒','🙄','😬','😮‍💨','🤥','😌','😔','😪','🤤','😴','😷','🤒','🤕',
      '🤢','🤮','🤧','🥵','🥶','🥴','😵','🤯','🤠','🥳','🥸','😎','🤓','🧐','😕','🫤','😟','🙁',
      '☹️','😮','😯','😲','😳','🥺','🥹','😦','😧','😨','😰','😥','😢','😭','😱','😖','😣','😞',
      '😓','😩','😫','🥱','😤','😡','😠','🤬','😈','👿','💀','💩','🤡','👻','👽','🤖','❤️','🩷',
      '🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖','💘','💝','🔥',
      '✨','💯','🙌','👏','🫶','🤝','👍','👎','✌️','🤞','🤟','🤘','👌','🤙','👋','🙏','💪','👀',
    ],
  },
  {
    id: 'animals',
    label: 'Animals & nature',
    icon: '🐶',
    emojis: [
      '🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🙈','🙉','🙊',
      '🐔','🐧','🐦','🐤','🦆','🦅','🦉','🦇','🐺','🐗','🐴','🦄','🐝','🦋','🐌','🐞','🐢','🐍',
      '🐙','🐬','🐳','🦈','🐊','🌸','🌹','🌺','🌻','🌼','🌷','🌱','🌿','🍀','🍁','🍂','🌙','⭐',
      '🌟','☀️','🌤️','⛈️','🌈','❄️','🌊','🔥',
    ],
  },
  {
    id: 'food',
    label: 'Food & drink',
    icon: '🍕',
    emojis: [
      '☕','🍵','🧋','🥤','🧃','🍺','🥂','🍷','🍾','🍕','🍔','🍟','🌭','🍿','🌮','🌯','🍜','🍝',
      '🍣','🍱','🍚',' curry','🍩','🍪','🎂','🍰','🧁','🍫','🍬','🍭','🍦','🍨','🍓','🍉','🥭',
      '🍍','🍌','🍎','🍊','🍋','🍇','🥑','🌶️','🥨','🥐',
    ].map((e) => e.trim()).filter((e) => e !== 'curry'),
  },
  {
    id: 'activity',
    label: 'Activity',
    icon: '🏀',
    emojis: [
      '⚽','🏀','🏈','⚾','🎾','🏐','🏏','🏓','🏸','🥊','🥋','🎯','🎮','🕹️','🎲','♟️','🎧','🎤',
      '🎸','🎹','🥁','🎬','🎨','🎭','🏆','🥇','🎉','🎊','🪩','🎈','🎁','🪁','🏋️','🏃','🚴','🧘',
    ],
  },
  {
    id: 'travel',
    label: 'Travel & places',
    icon: '🚗',
    emojis: [
      '🚗','🚕','🏍️','🛵','🚲','🚌','🚆','✈️','🚀','🛸','⛵','🗺️','🧭','🏖️','🏝️','⛰️','🏕️','🏙️',
      '🌆','🌃','🌉','🗼','🗽','⛩️','🕌','🏠','🏡','🏢','🎡','🎢','⛽','🚦','📍',
    ],
  },
  {
    id: 'objects',
    label: 'Objects',
    icon: '💡',
    emojis: [
      '💡','🔦','🕯️','📱','💻','⌚','📷','📸','🎥','📺','🔋','🪫','💎','💰','💳','🔑','🔒','🔓',
      '📌','📎','📚','📝','✏️','🖊️','🎵','🎶','🔔','🔕','📢','💬','💭','⏰','⏳','🧸','🛍️','👓',
    ],
  },
];

export function getRecentNoteEmojis(): string[] {
  if (typeof window === 'undefined') return ['🥵', '🔥', '😂', '❤️'];
  try {
    const raw = window.localStorage.getItem(RECENT_EMOJIS_KEY);
    if (!raw) return ['🥵'];
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed.slice(0, 12) : ['🥵'];
  } catch {
    return ['🥵'];
  }
}

export function pushRecentNoteEmoji(emoji: string): void {
  if (typeof window === 'undefined' || !emoji) return;
  try {
    const next = [emoji, ...getRecentNoteEmojis().filter((e) => e !== emoji)].slice(0, 12);
    window.localStorage.setItem(RECENT_EMOJIS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function getNoteBubbleTheme(themeId?: string): NoteBubbleTheme {
  const vibe = NOTE_VIBE_BADGES.find((b) => b.id === themeId);
  if (vibe) {
    return {
      id: vibe.id,
      label: vibe.label,
      background: vibe.bubbleBg,
      color: vibe.bubbleColor,
    };
  }
  return NOTE_BUBBLE_THEMES.find((t) => t.id === themeId) ?? NOTE_BUBBLE_THEMES[0];
}

export function getNoteVibeBadge(badgeId?: string): NoteVibeBadge | undefined {
  if (!badgeId || badgeId === 'none') return undefined;
  return NOTE_VIBE_BADGES.find((b) => b.id === badgeId);
}

export function formatNoteRelativeTime(createdAtMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAtMs) / 1000));
  if (diffSec < 60) return 'Now';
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
          ...(typeof rawSong.durationMs === 'number' ? { durationMs: rawSong.durationMs } : {}),
        }
      : undefined;

  return {
    userId: String(data.userId || id),
    username: String(data.username || 'user'),
    avatar: String(data.avatar || ''),
    text: String(data.text || '').slice(0, 100),
    bubbleThemeId: String(data.bubbleThemeId || 'obsidian'),
    ...(typeof data.vibeBadgeId === 'string' ? { vibeBadgeId: data.vibeBadgeId } : {}),
    ...(typeof data.bubbleEmoji === 'string' && data.bubbleEmoji.trim()
      ? { bubbleEmoji: data.bubbleEmoji.trim().slice(0, 16) }
      : {}),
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
      ...(note.bubbleEmoji ? { bubbleEmoji: note.bubbleEmoji } : {}),
      ...(note.song
        ? {
            song: {
              id: note.song.id,
              title: note.song.title.slice(0, 80),
              artist: note.song.artist.slice(0, 80),
              previewUrl: note.song.previewUrl,
              ...(note.song.artworkUrl ? { artworkUrl: note.song.artworkUrl } : {}),
              ...(note.song.durationMs ? { durationMs: note.song.durationMs } : {}),
            },
          }
        : {}),
      ...(note.location ? { location: note.location.slice(0, 72) } : {}),
      ...(note.gifUrl ? { gifUrl: note.gifUrl } : {}),
      audience: note.audience,
      // Reactions are independently updated per user. Omitting this field and
      // using merge prevents a note edit from overwriting other users' reactions.
      createdAtMs: Math.floor(note.createdAtMs),
      updatedAtMs: Math.floor(note.updatedAtMs),
      expiresAtMs: Math.floor(note.expiresAtMs),
    }, { merge: true });
    return { synced: true };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'permission-denied') {
      return {
        synced: false,
        error: 'Saved on this device. Updating Firestore rules enables cross-device sync.',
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

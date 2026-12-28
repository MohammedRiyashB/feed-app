import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  runTransaction,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import { firestoreDb } from '../firebase';

export interface Community {
  id: string;
  name: string;
  description: string;
  accent: string;
  bannerGradient: string;
  creatorId: string;
  memberIds: string[];
  rules?: string;
  createdAtMs: number;
}

const LOCAL_KEY = 'feed_communities_v1';

export const DEFAULT_COMMUNITIES: Community[] = [
  {
    id: 'general',
    name: 'General',
    description: 'Open conversations, daily thoughts, and updates from everyone on Feed.',
    accent: '#3b82f6',
    bannerGradient: 'linear-gradient(135deg, #1d4ed8, #38bdf8)',
    creatorId: 'system',
    memberIds: [],
    createdAtMs: 1700000001000,
  },
  {
    id: 'tech',
    name: 'Tech',
    description: 'Apps, AI, gadgets, web engineering, and shipping side projects.',
    accent: '#6366f1',
    bannerGradient: 'linear-gradient(135deg, #4338ca, #7c3aed)',
    creatorId: 'system',
    memberIds: [],
    createdAtMs: 1700000002000,
  },
  {
    id: 'design',
    name: 'Design',
    description: 'UI/UX craft, typography, photography, and creative inspiration.',
    accent: '#ec4899',
    bannerGradient: 'linear-gradient(135deg, #be185d, #f472b6)',
    creatorId: 'system',
    memberIds: [],
    createdAtMs: 1700000003000,
  },
  {
    id: 'music',
    name: 'Music',
    description: 'Discover tracks, playlists, concerts, and live audio vibes.',
    accent: '#a855f7',
    bannerGradient: 'linear-gradient(135deg, #6d28d9, #c084fc)',
    creatorId: 'system',
    memberIds: [],
    createdAtMs: 1700000004000,
  },
  {
    id: 'travel',
    name: 'Travel',
    description: 'Cities, road trips, hidden spots, and photography around the world.',
    accent: '#14b8a6',
    bannerGradient: 'linear-gradient(135deg, #0f766e, #2dd4bf)',
    creatorId: 'system',
    memberIds: [],
    createdAtMs: 1700000005000,
  },
  {
    id: 'movies',
    name: 'Movies',
    description: 'Cinema, trailers, theories, and weekend watchlist picks.',
    accent: '#f59e0b',
    bannerGradient: 'linear-gradient(135deg, #b45309, #fbbf24)',
    creatorId: 'system',
    memberIds: [],
    createdAtMs: 1700000006000,
  },
  {
    id: 'gaming',
    name: 'Gaming',
    description: 'Matches, indie gems, esports chatter, and co-op nights.',
    accent: '#10b981',
    bannerGradient: 'linear-gradient(135deg, #047857, #34d399)',
    creatorId: 'system',
    memberIds: [],
    createdAtMs: 1700000007000,
  },
];

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || `community-${Date.now()}`
  );
}

function readLocal(): Community[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    if (!raw) return DEFAULT_COMMUNITIES;
    const parsed = JSON.parse(raw) as Community[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_COMMUNITIES;
    const byId = new Map<string, Community>();
    DEFAULT_COMMUNITIES.forEach((c) => byId.set(c.id, c));
    parsed.forEach((c) => {
      if (c && typeof c.id === 'string' && typeof c.name === 'string') {
        byId.set(c.id, c);
      }
    });
    return Array.from(byId.values()).sort((a, b) => b.memberIds.length - a.memberIds.length);
  } catch {
    return DEFAULT_COMMUNITIES;
  }
}

function writeLocal(list: Community[]) {
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function subscribeCommunities(onChange: (items: Community[]) => void): () => void {
  onChange(readLocal());
  const col = collection(firestoreDb, 'communities');
  const unsub = onSnapshot(
    col,
    (snap) => {
      const byId = new Map<string, Community>();
      DEFAULT_COMMUNITIES.forEach((c) => byId.set(c.id, c));
      snap.forEach((d) => {
        const data = d.data() as Partial<Community>;
        if (!data.name) return;
        byId.set(d.id, {
          id: d.id,
          name: String(data.name),
          description: String(data.description ?? ''),
          accent: String(data.accent ?? '#6366f1'),
          bannerGradient: String(data.bannerGradient ?? 'linear-gradient(135deg, #4338ca, #7c3aed)'),
          creatorId: String(data.creatorId ?? 'system'),
          memberIds: Array.isArray(data.memberIds) ? data.memberIds.filter((x) => typeof x === 'string') : [],
          rules: data.rules ? String(data.rules) : undefined,
          createdAtMs: Number(data.createdAtMs ?? Date.now()),
        });
      });
      const merged = Array.from(byId.values()).sort((a, b) => b.memberIds.length - a.memberIds.length || a.createdAtMs - b.createdAtMs);
      writeLocal(merged);
      onChange(merged);
    },
    () => {
      // Fallback cleanly to local storage if Firestore rules aren't deployed yet
      onChange(readLocal());
    }
  );
  return unsub;
}

export async function createCommunity(input: {
  name: string;
  description: string;
  accent: string;
  bannerGradient: string;
  creatorId: string;
  rules?: string;
}): Promise<Community> {
  const id = `${slugify(input.name)}-${Math.random().toString(36).slice(2, 6)}`;
  const item: Community = {
    id,
    name: input.name.trim().slice(0, 36),
    description: input.description.trim().slice(0, 180),
    accent: input.accent,
    bannerGradient: input.bannerGradient,
    creatorId: input.creatorId,
    memberIds: [input.creatorId],
    rules: input.rules?.trim().slice(0, 260),
    createdAtMs: Date.now(),
  };

  const localNext = [item, ...readLocal().filter((c) => c.id !== item.id)];
  writeLocal(localNext);

  try {
    await setDoc(doc(firestoreDb, 'communities', id), {
      name: item.name,
      description: item.description,
      accent: item.accent,
      bannerGradient: item.bannerGradient,
      creatorId: item.creatorId,
      memberIds: item.memberIds,
      ...(item.rules ? { rules: item.rules } : {}),
      createdAtMs: item.createdAtMs,
    });
  } catch {
    // Saved locally while rules deploy
  }
  return item;
}

export async function toggleCommunityMembership(
  community: Community,
  userId: string
): Promise<boolean> {
  const isMember = community.memberIds.includes(userId);
  const nextMembers = isMember
    ? community.memberIds.filter((id) => id !== userId)
    : Array.from(new Set([...community.memberIds, userId]));

  const localList = readLocal().map((c) =>
    c.id === community.id ? { ...c, memberIds: nextMembers } : c
  );
  writeLocal(localList);

  let joined = !isMember;
  try {
    const ref = doc(firestoreDb, 'communities', community.id);
    if (community.creatorId === 'system') {
      // A built-in community may not exist in Firestore yet. Seed it once, but
      // never overwrite metadata or replace its creator when another user joins.
      await runTransaction(firestoreDb, async (transaction) => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) {
          if (!joined) return;
          transaction.set(ref, {
            name: community.name,
            description: community.description,
            accent: community.accent,
            bannerGradient: community.bannerGradient,
            creatorId: userId,
            memberIds: [userId],
            createdAtMs: community.createdAtMs,
          });
          joined = true;
          return;
        }

        const remoteMembers = Array.isArray(snapshot.data().memberIds)
          ? snapshot.data().memberIds.filter((id: unknown): id is string => typeof id === 'string')
          : [];
        const alreadyJoined = remoteMembers.includes(userId);
        joined = !alreadyJoined;
        transaction.update(ref, {
          memberIds: alreadyJoined ? arrayRemove(userId) : arrayUnion(userId),
        });
      });
    } else {
      await updateDoc(ref, {
        memberIds: isMember ? arrayRemove(userId) : arrayUnion(userId),
      });
    }
  } catch {
    // Local fallback already persisted.
  }
  return joined;
}

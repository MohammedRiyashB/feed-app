import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  updateDoc,
} from 'firebase/firestore';
import { firestoreDb } from '../firebase';

export type SpaceStatus = 'live' | 'scheduled' | 'ended';
export type SpaceRole = 'host' | 'speaker' | 'listener';

export interface SpaceSignal {
  id: string;
  senderId: string;
  recipientId: string;
  kind: 'offer' | 'answer' | 'ice';
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  createdAtMs: number;
}

export interface SpaceParticipant {
  userId: string;
  username: string;
  fullName: string;
  avatar: string;
  verified?: boolean;
  role: SpaceRole;
  muted: boolean;
  handRaised: boolean;
  anonymous: boolean;
  joinedAtMs: number;
}

export interface SpaceReaction {
  id: string;
  userId: string;
  emoji: string;
  ts: number;
}

export interface SpaceRoom {
  id: string;
  title: string;
  topic: string;
  description?: string;
  hostId: string;
  hostUsername: string;
  hostName: string;
  hostAvatar: string;
  hostVerified?: boolean;
  status: SpaceStatus;
  isRecording: boolean;
  allowRecording: boolean;
  allowAnonymous: boolean;
  scheduledForMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
  listenersCount: number;
  reminderIds: string[];
  gradient?: string;
  lastReaction?: SpaceReaction;
}

export interface SpaceRecording {
  id: string;
  spaceId: string;
  title: string;
  hostName: string;
  durationSec: number;
  mimeType: string;
  blobUrl: string;
  createdAtMs: number;
}

const LOCAL_SPACES_KEY = 'feed_spaces_live_v1';
const LOCAL_PARTS_KEY = 'feed_spaces_parts_v1';
const LOCAL_HIDDEN_KEY = 'feed_spaces_hidden_v1';
const LOCAL_CHANNEL = 'feed_spaces_broadcast_v1';

// In-memory recordings list (blob URLs stay valid for session & offer instant download)
const sessionRecordings: SpaceRecording[] = [];

const SPACE_GRADIENTS = [
  'linear-gradient(135deg, #6157ff 0%, #8b5cf6 52%, #a855f7 100%)',
  'linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #c084fc 100%)',
  'linear-gradient(135deg, #2563eb 0%, #6366f1 52%, #9333ea 100%)',
  'linear-gradient(135deg, #7c3aed 0%, #a855f7 52%, #ec4899 100%)',
];

function broadcastUpdate() {
  try {
    const ch = new BroadcastChannel(LOCAL_CHANNEL);
    ch.postMessage({ type: 'spaces-updated', ts: Date.now() });
    ch.close();
  } catch {
    // ignore environments without BroadcastChannel
  }
}

function readLocalSpaces(): SpaceRoom[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_SPACES_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as SpaceRoom[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeLocalSpaces(list: SpaceRoom[]) {
  try {
    window.localStorage.setItem(LOCAL_SPACES_KEY, JSON.stringify(list));
    broadcastUpdate();
  } catch {
    // ignore
  }
}

function readLocalParticipants(spaceId: string): SpaceParticipant[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PARTS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SpaceParticipant[]>) : {};
    return Array.isArray(map[spaceId]) ? map[spaceId] : [];
  } catch {
    return [];
  }
}

function writeLocalParticipants(spaceId: string, list: SpaceParticipant[]) {
  try {
    const raw = window.localStorage.getItem(LOCAL_PARTS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SpaceParticipant[]>) : {};
    map[spaceId] = list;
    window.localStorage.setItem(LOCAL_PARTS_KEY, JSON.stringify(map));
    broadcastUpdate();
  } catch {
    // ignore
  }
}

export function getHiddenSpaceIds(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_HIDDEN_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function hideSpaceLocally(spaceId: string): void {
  const next = Array.from(new Set([...getHiddenSpaceIds(), spaceId]));
  try {
    window.localStorage.setItem(LOCAL_HIDDEN_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function subscribeSpaces(
  onChange: (items: SpaceRoom[], mode: 'cloud' | 'local') => void
): () => void {
  let mode: 'cloud' | 'local' = 'cloud';
  const emitLocal = () => onChange(readLocalSpaces().filter((s) => s.status !== 'ended'), 'local');

  let bc: BroadcastChannel | null = null;
  try {
    bc = new BroadcastChannel(LOCAL_CHANNEL);
    bc.onmessage = () => {
      if (mode === 'local') emitLocal();
    };
  } catch {
    bc = null;
  }

  const col = collection(firestoreDb, 'spaces');
  const unsub = onSnapshot(
    col,
    (snap) => {
      mode = 'cloud';
      const list: SpaceRoom[] = [];
      snap.forEach((d) => {
        const data = d.data() as Partial<SpaceRoom>;
        if (!data.title || data.status === 'ended') return;
        list.push({
          id: d.id,
          title: String(data.title),
          topic: String(data.topic ?? 'Live Audio'),
          description: data.description ? String(data.description) : undefined,
          hostId: String(data.hostId ?? ''),
          hostUsername: String(data.hostUsername ?? 'host'),
          hostName: String(data.hostName ?? 'Host'),
          hostAvatar: String(data.hostAvatar ?? ''),
          hostVerified: Boolean(data.hostVerified),
          status: (data.status as SpaceStatus) ?? 'live',
          isRecording: Boolean(data.isRecording),
          allowRecording: Boolean(data.allowRecording),
          allowAnonymous: data.allowAnonymous !== false,
          scheduledForMs: data.scheduledForMs ? Number(data.scheduledForMs) : undefined,
          createdAtMs: Number(data.createdAtMs ?? Date.now()),
          updatedAtMs: Number(data.updatedAtMs ?? Date.now()),
          listenersCount: Math.max(1, Number(data.listenersCount ?? 1)),
          reminderIds: Array.isArray(data.reminderIds) ? data.reminderIds : [],
          gradient: data.gradient || SPACE_GRADIENTS[0],
          lastReaction: data.lastReaction,
        });
      });
      list.sort((a, b) => Number(a.status === 'scheduled') - Number(b.status === 'scheduled') || b.createdAtMs - a.createdAtMs);
      writeLocalSpaces(list);
      onChange(list, 'cloud');
    },
    () => {
      mode = 'local';
      emitLocal();
    }
  );

  return () => {
    unsub();
    bc?.close();
  };
}

export function subscribeSpaceParticipants(
  spaceId: string,
  onChange: (items: SpaceParticipant[]) => void
): () => void {
  let usingLocal = false;
  const emitLocal = () => onChange(readLocalParticipants(spaceId));

  let bc: BroadcastChannel | null = null;
  try {
    bc = new BroadcastChannel(LOCAL_CHANNEL);
    bc.onmessage = () => {
      if (usingLocal) emitLocal();
    };
  } catch {
    bc = null;
  }

  const col = collection(firestoreDb, 'spaces', spaceId, 'participants');
  const unsub = onSnapshot(
    col,
    (snap) => {
      usingLocal = false;
      const list: SpaceParticipant[] = [];
      snap.forEach((d) => {
        const data = d.data() as Partial<SpaceParticipant>;
        list.push({
          userId: d.id,
          username: String(data.username ?? 'listener'),
          fullName: String(data.fullName ?? 'Listener'),
          avatar: String(data.avatar ?? ''),
          verified: Boolean(data.verified),
          role: (data.role as SpaceRole) ?? 'listener',
          muted: data.muted !== false,
          handRaised: Boolean(data.handRaised),
          anonymous: Boolean(data.anonymous),
          joinedAtMs: Number(data.joinedAtMs ?? Date.now()),
        });
      });
      list.sort((a, b) => {
        const weight = (r: SpaceRole) => (r === 'host' ? 0 : r === 'speaker' ? 1 : 2);
        return weight(a.role) - weight(b.role) || a.joinedAtMs - b.joinedAtMs;
      });
      writeLocalParticipants(spaceId, list);
      onChange(list);
    },
    () => {
      usingLocal = true;
      emitLocal();
    }
  );

  return () => {
    unsub();
    bc?.close();
  };
}

export function subscribeSpaceSignals(
  spaceId: string,
  recipientId: string,
  onSignal: (signal: SpaceSignal) => void
): () => void {
  const signals = query(
    collection(firestoreDb, 'spaces', spaceId, 'signals'),
    where('recipientId', '==', recipientId)
  );
  return onSnapshot(signals, (snap) => {
    snap.docChanges().forEach((change) => {
      if (change.type !== 'added') return;
      const data = change.doc.data();
      if (data.kind !== 'offer' && data.kind !== 'answer' && data.kind !== 'ice') return;
      onSignal({
        id: change.doc.id,
        senderId: String(data.senderId || ''),
        recipientId: String(data.recipientId || ''),
        kind: data.kind,
        ...(data.description ? { description: data.description as RTCSessionDescriptionInit } : {}),
        ...(data.candidate ? { candidate: data.candidate as RTCIceCandidateInit } : {}),
        createdAtMs: Number(data.createdAtMs || Date.now()),
      });
    });
  });
}

export async function sendSpaceSignal(
  spaceId: string,
  senderId: string,
  recipientId: string,
  payload: Omit<SpaceSignal, 'id' | 'senderId' | 'recipientId' | 'createdAtMs'>
): Promise<void> {
  if (!senderId || !recipientId || senderId === recipientId) return;
  await addDoc(collection(firestoreDb, 'spaces', spaceId, 'signals'), {
    senderId,
    recipientId,
    ...payload,
    createdAtMs: Date.now(),
  });
}

export async function deleteSpaceSignal(spaceId: string, signalId: string): Promise<void> {
  await deleteDoc(doc(firestoreDb, 'spaces', spaceId, 'signals', signalId));
}

export async function createSpace(input: {
  title: string;
  topic: string;
  description?: string;
  host: { id: string; username: string; fullName: string; avatar: string; verified?: boolean };
  status: 'live' | 'scheduled';
  allowRecording: boolean;
  allowAnonymous: boolean;
  scheduledForMs?: number;
}): Promise<SpaceRoom> {
  const id = `sp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const gradient = SPACE_GRADIENTS[Math.floor(Math.random() * SPACE_GRADIENTS.length)];
  const now = Date.now();
  const room: SpaceRoom = {
    id,
    title: input.title.trim().slice(0, 120),
    topic: input.topic.trim().slice(0, 40) || 'Live Audio',
    description: input.description?.trim().slice(0, 160),
    hostId: input.host.id,
    hostUsername: input.host.username,
    hostName: input.host.fullName || input.host.username,
    hostAvatar: input.host.avatar,
    hostVerified: Boolean(input.host.verified),
    status: input.status,
    isRecording: input.status === 'live' && input.allowRecording,
    allowRecording: input.allowRecording,
    allowAnonymous: input.allowAnonymous,
    scheduledForMs: input.scheduledForMs,
    createdAtMs: now,
    updatedAtMs: now,
    listenersCount: 1,
    reminderIds: [],
    gradient,
  };

  const localAll = [room, ...readLocalSpaces().filter((s) => s.id !== id)];
  writeLocalSpaces(localAll);

  const hostPart: SpaceParticipant = {
    userId: input.host.id,
    username: input.host.username,
    fullName: input.host.fullName || input.host.username,
    avatar: input.host.avatar,
    verified: Boolean(input.host.verified),
    role: 'host',
    muted: false,
    handRaised: false,
    anonymous: false,
    joinedAtMs: now,
  };
  writeLocalParticipants(id, [hostPart]);

  try {
    await setDoc(doc(firestoreDb, 'spaces', id), {
      ...room,
      description: room.description ?? '',
      scheduledForMs: room.scheduledForMs ?? 0,
    });
    await setDoc(doc(firestoreDb, 'spaces', id, 'participants', input.host.id), hostPart);
  } catch {
    // Saved locally for preview while Firestore rules deploy
  }

  return room;
}

export async function updateSpaceFields(spaceId: string, patch: Partial<SpaceRoom>): Promise<void> {
  const localAll = readLocalSpaces().map((s) =>
    s.id === spaceId ? { ...s, ...patch, updatedAtMs: Date.now() } : s
  );
  writeLocalSpaces(localAll);
  try {
    await updateDoc(doc(firestoreDb, 'spaces', spaceId), {
      ...patch,
      updatedAtMs: Date.now(),
    });
  } catch {
    // local updated
  }
}

export async function joinSpace(
  spaceId: string,
  user: { id: string; username: string; fullName: string; avatar: string; verified?: boolean },
  opts: { role: SpaceRole; anonymous: boolean }
): Promise<void> {
  const part: SpaceParticipant = {
    userId: user.id,
    username: opts.anonymous ? 'Anonymous' : user.username,
    fullName: opts.anonymous ? 'Anonymous listener' : user.fullName || user.username,
    avatar: opts.anonymous ? '' : user.avatar,
    verified: opts.anonymous ? false : Boolean(user.verified),
    role: opts.anonymous ? 'listener' : opts.role,
    muted: opts.role === 'listener',
    handRaised: false,
    anonymous: opts.anonymous,
    joinedAtMs: Date.now(),
  };

  const existing = readLocalParticipants(spaceId).filter((p) => p.userId !== user.id);
  const next = [...existing, part];
  writeLocalParticipants(spaceId, next);
  await updateSpaceFields(spaceId, { listenersCount: Math.max(1, next.length) });

  try {
    await setDoc(doc(firestoreDb, 'spaces', spaceId, 'participants', user.id), part);
  } catch {
    // local fallback synced
  }
}

export async function leaveSpace(spaceId: string, userId: string): Promise<void> {
  const next = readLocalParticipants(spaceId).filter((p) => p.userId !== userId);
  writeLocalParticipants(spaceId, next);
  await updateSpaceFields(spaceId, { listenersCount: Math.max(1, next.length) });
  try {
    await deleteDoc(doc(firestoreDb, 'spaces', spaceId, 'participants', userId));
  } catch {
    // local fallback synced
  }
}

export async function updateParticipant(
  spaceId: string,
  targetUserId: string,
  patch: Partial<Pick<SpaceParticipant, 'role' | 'muted' | 'handRaised'>>
): Promise<void> {
  const next = readLocalParticipants(spaceId).map((p) =>
    p.userId === targetUserId ? { ...p, ...patch } : p
  );
  writeLocalParticipants(spaceId, next);
  try {
    await updateDoc(doc(firestoreDb, 'spaces', spaceId, 'participants', targetUserId), patch);
  } catch {
    // local fallback synced
  }
}

export async function sendSpaceReaction(
  spaceId: string,
  userId: string,
  emoji: string
): Promise<void> {
  const reaction: SpaceReaction = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    userId,
    emoji,
    ts: Date.now(),
  };
  await updateSpaceFields(spaceId, { lastReaction: reaction });
}

export function saveSpaceRecording(rec: SpaceRecording): void {
  sessionRecordings.unshift(rec);
}

export function getSpaceRecordings(): SpaceRecording[] {
  return [...sessionRecordings];
}

export async function toggleSpaceReminder(space: SpaceRoom, userId: string): Promise<boolean> {
  const has = space.reminderIds.includes(userId);
  const nextIds = has
    ? space.reminderIds.filter((id) => id !== userId)
    : Array.from(new Set([...space.reminderIds, userId]));
  await updateSpaceFields(space.id, { reminderIds: nextIds });
  return !has;
}

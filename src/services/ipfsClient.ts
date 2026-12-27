// Frontend Reels & IPFS Client Service.
// NEVER embeds provider API secrets — communicates only with our authenticated backend
// at VITE_IPFS_API_URL using Firebase ID tokens, and reads public metadata from Firestore.

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { auth, firestoreDb } from '../firebase';
import type {
  AdminIpfsStats,
  IpfsHealthStatus,
  Reel,
  ReelComment,
  ReelPublishStage,
} from '../types/reel';
import type { SongTrack } from './musicService';

export const DEFAULT_IPFS_LIMITS = {
  maxVideoBytes: 50 * 1024 * 1024, // 50 MB default
  maxDurationSec: 90,
  allowedFormats: ['video/mp4', 'video/webm'],
  rateLimitPerHour: 12,
};

export function getIpfsApiBaseUrl(): string {
  try {
    return ((import.meta.env?.VITE_IPFS_API_URL as string | undefined) || '').trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function buildGatewayUrls(cid: string, preferredGateway?: string): string[] {
  const cleanCid = cid.trim();
  if (!cleanCid) return [];
  const bases = [
    preferredGateway?.trim().replace(/\/+$/, ''),
    'https://ipfs.filebase.io/ipfs',
    'https://gateway.pinata.cloud/ipfs',
    'https://dweb.link/ipfs',
    'https://ipfs.io/ipfs',
  ].filter((b): b is string => Boolean(b));

  const seen = new Set<string>();
  const out: string[] = [];
  for (const base of bases) {
    const norm = base.endsWith('/ipfs') ? base : `${base}/ipfs`;
    const full = `${norm}/${encodeURIComponent(cleanCid)}`;
    if (!seen.has(full)) {
      seen.add(full);
      out.push(full);
    }
  }
  return out;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export async function fetchIpfsHealth(): Promise<IpfsHealthStatus> {
  const base = getIpfsApiBaseUrl();
  if (!base) {
    return {
      reachable: false,
      configured: false,
      limits: DEFAULT_IPFS_LIMITS,
      reason:
        'IPFS upload backend (VITE_IPFS_API_URL) is not configured yet. Deploy functions/ipfs-api with Filebase (5 GB free, no card) or Pinata (1 GB free, no card) credentials on the server.',
    };
  }
  try {
    const res = await fetch(`${base}/api/ipfs/health`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const d = (await res.json()) as {
      configured?: boolean;
      provider?: string;
      gatewayUrl?: string;
      limits?: IpfsHealthStatus['limits'];
      quotaNote?: string;
    };
    return {
      reachable: true,
      configured: Boolean(d.configured),
      provider: d.provider,
      gatewayUrl: d.gatewayUrl,
      limits: d.limits ?? DEFAULT_IPFS_LIMITS,
      quotaNote: d.quotaNote,
      reason: d.configured
        ? undefined
        : `Backend is reachable, but provider "${d.provider || 'ipfs'}" credentials are missing on the server.`,
    };
  } catch (err) {
    return {
      reachable: false,
      configured: false,
      limits: DEFAULT_IPFS_LIMITS,
      reason: err instanceof Error ? `Cannot reach IPFS backend: ${err.message}` : 'IPFS backend unreachable.',
    };
  }
}

export interface VideoMetadataInfo {
  duration: number;
  width: number;
  height: number;
  mimeType: string;
  fileSize: number;
  previewUrl: string;
}

export function inspectVideoFile(file: File): Promise<VideoMetadataInfo> {
  return new Promise((resolve, reject) => {
    const allowed = ['video/mp4', 'video/webm', 'video/quicktime'];
    if (file.type && !allowed.includes(file.type)) {
      reject(new Error('Unsupported format. Please choose an MP4 (H.264/AAC) or WebM video.'));
      return;
    }
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.playsInline = true;
    v.onloadedmetadata = () => {
      resolve({
        duration: Number.isFinite(v.duration) ? v.duration : 0,
        width: v.videoWidth || 0,
        height: v.videoHeight || 0,
        mimeType: file.type || 'video/mp4',
        fileSize: file.size,
        previewUrl: url,
      });
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read video metadata. Ensure the file is a valid MP4 or WebM video.'));
    };
    v.src = url;
  });
}

export async function extractVideoThumbnails(
  previewUrl: string,
  duration: number,
  count = 4
): Promise<string[]> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous';
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = previewUrl;
    const frames: string[] = [];
    const safeDur = duration > 0.5 ? duration : 2;
    const times = Array.from({ length: count }, (_, i) =>
      Math.min(safeDur - 0.1, Math.max(0.1, (safeDur * (i + 0.5)) / count))
    );
    let idx = 0;

    const finish = () => resolve(frames);

    v.onerror = finish;
    v.onloadeddata = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 540 / Math.max(v.videoWidth || 540, 1));
      canvas.width = Math.max(160, Math.round((v.videoWidth || 360) * scale));
      canvas.height = Math.max(200, Math.round((v.videoHeight || 640) * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return finish();

      const captureNext = () => {
        if (idx >= times.length) return finish();
        v.currentTime = times[idx];
      };
      v.onseeked = () => {
        try {
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
          frames.push(canvas.toDataURL('image/jpeg', 0.78));
        } catch {
          // skip failed frame
        }
        idx += 1;
        captureNext();
      };
      captureNext();
    };
  });
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const [head, body] = dataUrl.split(',');
    const mimeMatch = head.match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const bin = atob(body);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  } catch {
    return null;
  }
}

export interface UploadReelParams {
  videoFile: File;
  thumbnailDataUrl?: string;
  caption: string;
  location?: string;
  duration: number;
  width: number;
  height: number;
  audioName: string;
  audioTrack: SongTrack | null;
  originalAudioMuted: boolean;
  aiGenerated: boolean;
  idempotencyKey: string;
  onStage: (stage: ReelPublishStage, detail?: string) => void;
  onProgress: (pct: number) => void;
}

export async function uploadReelToIpfsBackend(
  params: UploadReelParams
): Promise<{ reelId: string; cid: string; pinStatus: string; reel: Reel }> {
  const base = getIpfsApiBaseUrl();
  if (!base) {
    throw new Error(
      'IPFS backend is not configured (missing VITE_IPFS_API_URL). An administrator must deploy functions/ipfs-api first.'
    );
  }
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in before publishing a Reel.');

  params.onStage('preparing', 'Verifying authentication token…');
  const idToken = await user.getIdToken();

  params.onStage('compressing', 'Skipping heavy transcode on client to preserve mobile memory.');
  const form = new FormData();
  form.append('video', params.videoFile, params.videoFile.name);
  if (params.thumbnailDataUrl) {
    const blob = dataUrlToBlob(params.thumbnailDataUrl);
    if (blob) form.append('thumbnail', blob, 'cover.jpg');
  }
  form.append('caption', params.caption);
  form.append('location', params.location || '');
  form.append('duration', String(params.duration || 0));
  form.append('width', String(params.width || 0));
  form.append('height', String(params.height || 0));
  form.append('audioName', params.audioName || 'Original Audio');
  form.append('originalAudioMuted', String(params.originalAudioMuted));
  form.append('aiGenerated', String(params.aiGenerated));
  form.append('idempotencyKey', params.idempotencyKey);
  if (params.audioTrack) {
    form.append('audioTrackJson', JSON.stringify(params.audioTrack));
  }

  params.onStage('uploading', 'Uploading video securely to backend…');

  const response = await new Promise<{ reelId: string; cid: string; pinStatus: string; reel: Reel }>(
    (resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${base}/api/ipfs/reels/upload`);
      xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.min(99, Math.round((e.loaded / e.total) * 100));
          params.onProgress(pct);
          if (pct >= 99) {
            params.onStage('pinning', 'Pinning video to IPFS & verifying pin status…');
          }
        }
      };

      xhr.onerror = () => reject(new Error('Network error while uploading Reel. Check connection and retry.'));
      xhr.onload = () => {
        try {
          const json = JSON.parse(xhr.responseText || '{}') as {
            error?: string;
            reelId?: string;
            cid?: string;
            pinStatus?: string;
            reel?: Reel;
          };
          if (xhr.status >= 200 && xhr.status < 300 && json.reelId && json.reel) {
            params.onProgress(100);
            params.onStage('verifying', 'Pin verified on IPFS provider.');
            params.onStage('publishing', 'Saved Reel metadata to Firestore.');
            resolve({
              reelId: json.reelId,
              cid: json.cid || json.reel.videoCid,
              pinStatus: json.pinStatus || json.reel.pinStatus,
              reel: json.reel,
            });
          } else {
            reject(new Error(json.error || `Upload failed (HTTP ${xhr.status}).`));
          }
        } catch {
          reject(new Error(`Unexpected backend response (HTTP ${xhr.status}).`));
        }
      };

      xhr.send(form);
    }
  );

  params.onStage('completed', 'Published successfully!');
  return response;
}

export async function deleteReelViaBackend(reelId: string): Promise<{ ok: boolean; note: string }> {
  const base = getIpfsApiBaseUrl();
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  if (!base) throw new Error('IPFS backend is not configured.');
  const token = await user.getIdToken();
  const res = await fetch(`${base}/api/ipfs/reels/${encodeURIComponent(reelId)}/delete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const d = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; note?: string };
  if (!res.ok) throw new Error(d.error || 'Could not delete Reel.');
  return { ok: Boolean(d.ok), note: d.note || 'Reel deleted and unpin requested.' };
}

export async function verifyReelPinViaBackend(reelId: string): Promise<{ status: string; pinned: boolean }> {
  const base = getIpfsApiBaseUrl();
  const user = auth.currentUser;
  if (!user || !base) throw new Error('Backend or login missing.');
  const token = await user.getIdToken();
  const res = await fetch(`${base}/api/ipfs/reels/${encodeURIComponent(reelId)}/verify`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Pin verification failed.');
  return (await res.json()) as { status: string; pinned: boolean };
}

export async function fetchAdminIpfsStats(): Promise<AdminIpfsStats> {
  const base = getIpfsApiBaseUrl();
  const user = auth.currentUser;
  if (!user || !base) throw new Error('Backend URL or sign-in missing.');
  const token = await user.getIdToken();
  const res = await fetch(`${base}/api/ipfs/admin/stats`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json().catch(() => ({}))) as AdminIpfsStats & { error?: string };
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function triggerAdminPinMonitor(): Promise<{ checked: number }> {
  const base = getIpfsApiBaseUrl();
  const user = auth.currentUser;
  if (!user || !base) throw new Error('Backend URL or sign-in missing.');
  const token = await user.getIdToken();
  const res = await fetch(`${base}/api/ipfs/admin/monitor`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Monitor run failed.');
  return (await res.json()) as { checked: number };
}

export async function updateAdminIpfsConfig(cfg: Record<string, unknown>): Promise<void> {
  const base = getIpfsApiBaseUrl();
  const user = auth.currentUser;
  if (!user || !base) throw new Error('Backend URL or sign-in missing.');
  const token = await user.getIdToken();
  const res = await fetch(`${base}/api/ipfs/admin/config`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cfg),
  });
  if (!res.ok) throw new Error('Could not save config.');
}

// ---- Firestore Public Paginated Reels Queries & Interactions ----
function mapReelDoc(id: string, d: Record<string, unknown>): Reel {
  return {
    reelId: id,
    userId: String(d.userId || ''),
    username: String(d.username || 'user'),
    fullName: String(d.fullName || d.username || 'User'),
    userAvatar: String(d.userAvatar || ''),
    caption: String(d.caption || ''),
    location: d.location ? String(d.location) : undefined,
    videoCid: String(d.videoCid || ''),
    videoProvider: d.videoProvider ? String(d.videoProvider) : undefined,
    thumbnailCid: d.thumbnailCid ? String(d.thumbnailCid) : undefined,
    videoUrl: String(d.videoUrl || ''),
    thumbnailUrl: d.thumbnailUrl ? String(d.thumbnailUrl) : undefined,
    mimeType: d.mimeType ? String(d.mimeType) : 'video/mp4',
    duration: Number(d.duration || 0),
    fileSize: Number(d.fileSize || 0),
    width: Number(d.width || 0),
    height: Number(d.height || 0),
    audioName: String(d.audioName || 'Original Audio'),
    audioTrack: (d.audioTrack as SongTrack | null) ?? null,
    originalAudioMuted: Boolean(d.originalAudioMuted),
    aiGenerated: Boolean(d.aiGenerated),
    visibility: d.visibility === 'deleted' ? 'deleted' : 'public',
    pinStatus: (d.pinStatus as Reel['pinStatus']) || 'pinning',
    processingStatus: (d.processingStatus as Reel['processingStatus']) || 'completed',
    deletionStatus: (d.deletionStatus as Reel['deletionStatus']) || 'active',
    likesCount: Number(d.likesCount || 0),
    commentsCount: Number(d.commentsCount || 0),
    sharesCount: Number(d.sharesCount || 0),
    viewsCount: Number(d.viewsCount || 0),
    createdAtMs: Number(d.createdAtMs || Date.now()),
    updatedAtMs: Number(d.updatedAtMs || Date.now()),
    lastCheckedAtMs: d.lastCheckedAtMs ? Number(d.lastCheckedAtMs) : undefined,
  };
}

export async function fetchReelsPage(opts: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot | null;
  userId?: string;
}): Promise<{ reels: Reel[]; nextCursor: QueryDocumentSnapshot | null }> {
  const size = opts.pageSize ?? 12;
  const col = collection(firestoreDb, 'reels');
  const constraints = [
    where('visibility', '==', 'public'),
    where('deletionStatus', '==', 'active'),
    ...(opts.userId ? [where('userId', '==', opts.userId)] : []),
    orderBy('createdAtMs', 'desc'),
    ...(opts.cursor ? [startAfter(opts.cursor)] : []),
    limit(size),
  ];
  const snap = await getDocs(query(col, ...constraints));
  const reels = snap.docs.map((d) => mapReelDoc(d.id, d.data() as Record<string, unknown>));
  return {
    reels,
    nextCursor: snap.docs.length === size ? snap.docs[snap.docs.length - 1] : null,
  };
}

export async function toggleReelLike(reelId: string, uid: string): Promise<boolean> {
  const likeRef = doc(firestoreDb, 'reelLikes', `${reelId}_${uid}`);
  const reelRef = doc(firestoreDb, 'reels', reelId);
  const existing = await getDoc(likeRef);
  if (existing.exists()) {
    await deleteDoc(likeRef);
    await updateDoc(reelRef, { likesCount: increment(-1) }).catch(() => {});
    return false;
  }
  await setDoc(likeRef, { reelId, ownerId: uid, createdAtMs: Date.now() });
  await updateDoc(reelRef, { likesCount: increment(1) }).catch(() => {});
  return true;
}

export async function getUserLikedReelIds(uid: string): Promise<Set<string>> {
  const q = query(collection(firestoreDb, 'reelLikes'), where('ownerId', '==', uid), limit(200));
  const snap = await getDocs(q);
  return new Set(snap.docs.map((d) => String(d.data().reelId || '')));
}

export async function fetchReelComments(reelId: string): Promise<ReelComment[]> {
  const q = query(
    collection(firestoreDb, 'reelComments'),
    where('reelId', '==', reelId),
    orderBy('createdAtMs', 'asc'),
    limit(100)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      reelId: String(x.reelId || ''),
      authorId: String(x.authorId || ''),
      authorUsername: String(x.authorUsername || 'user'),
      authorName: String(x.authorName || 'User'),
      authorAvatar: String(x.authorAvatar || ''),
      text: String(x.text || ''),
      createdAtMs: Number(x.createdAtMs || 0),
    };
  });
}

export async function addReelComment(
  reelId: string,
  user: { id: string; username: string; fullName: string; avatar: string },
  text: string
): Promise<ReelComment> {
  const clean = text.trim().slice(0, 600);
  const docData = {
    reelId,
    authorId: user.id,
    authorUsername: user.username,
    authorName: user.fullName,
    authorAvatar: user.avatar.slice(0, 200000),
    text: clean,
    createdAtMs: Date.now(),
  };
  const ref = await addDoc(collection(firestoreDb, 'reelComments'), docData);
  await updateDoc(doc(firestoreDb, 'reels', reelId), { commentsCount: increment(1) }).catch(() => {});
  return { id: ref.id, ...docData };
}

export async function recordReelShare(reelId: string): Promise<void> {
  await updateDoc(doc(firestoreDb, 'reels', reelId), { sharesCount: increment(1) }).catch(() => {});
}

export async function recordReelView(reelId: string): Promise<void> {
  await updateDoc(doc(firestoreDb, 'reels', reelId), { viewsCount: increment(1) }).catch(() => {});
}

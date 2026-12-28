import { auth } from '../firebase';

const STORAGE_ENDPOINT = (import.meta.env.VITE_FEED_REELS_STORAGE_ENDPOINT as string | undefined)?.trim();

export interface ReelsNetworkStatus {
  configured: boolean;
  onlineNodes: number;
  readyReplicas: number;
  minReplicas: number;
  canAcceptUploads: boolean;
  maxFileBytes?: number;
  message?: string;
}
export interface StoredReel {
  cid: string;
  playbackUrl: string;
  readyReplicas: number;
  totalBytes: number;
}
interface UploadSession {
  uploadId: string;
  chunkSizeBytes: number;
  receivedChunks?: number[];
}

function endpointUrl(path: string): string {
  if (!STORAGE_ENDPOINT) throw new Error('FEED distributed video storage is not configured yet.');
  return STORAGE_ENDPOINT.replace(/\/+$/, '') + path;
}
function authHeaders(token: string): Record<string, string> {
  return { Authorization: 'Bearer ' + token };
}
async function getToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in before uploading a Reel.');
  return user.getIdToken();
}

export async function checkDistributedReelsNetwork(): Promise<ReelsNetworkStatus> {
  if (!STORAGE_ENDPOINT) return {
    configured: false, onlineNodes: 0, readyReplicas: 0, minReplicas: 2, canAcceptUploads: false,
    message: 'No distributed storage coordinator is configured.',
  };
  try {
    const response = await fetch(endpointUrl('/v1/network/health'), {
      method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store',
    });
    if (!response.ok) throw new Error('Storage network returned HTTP ' + response.status);
    const data = (await response.json()) as {
      onlineNodes?: number; readyReplicas?: number; minReplicas?: number;
      canAcceptUploads?: boolean; maxFileBytes?: number; message?: string;
    };
    const minReplicas = Math.max(2, Number(data.minReplicas || 2));
    const onlineNodes = Math.max(0, Number(data.onlineNodes || 0));
    const readyReplicas = Math.max(0, Number(data.readyReplicas || 0));
    const canAcceptUploads = Boolean(data.canAcceptUploads) && onlineNodes >= minReplicas && readyReplicas >= minReplicas;
    return {
      configured: true, onlineNodes, readyReplicas, minReplicas, canAcceptUploads,
      maxFileBytes: Number(data.maxFileBytes) > 0 ? Number(data.maxFileBytes) : undefined,
      message: data.message,
    };
  } catch (error) {
    return {
      configured: true, onlineNodes: 0, readyReplicas: 0, minReplicas: 2, canAcceptUploads: false,
      message: error instanceof Error ? error.message : 'Storage network is unreachable.',
    };
  }
}

function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  return crypto.subtle.digest('SHA-256', buffer).then((digest) =>
    Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
  );
}
function putChunk(
  url: string, token: string, blob: Blob, contentRange: string,
  chunkHash: string, onProgress: (loaded: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Authorization', 'Bearer ' + token);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('Content-Range', contentRange);
    xhr.setRequestHeader('X-Chunk-SHA256', chunkHash);
    xhr.upload.onprogress = (event) => onProgress(event.loaded);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(xhr.responseText || 'Chunk upload failed (' + xhr.status + ').'));
    };
    xhr.onerror = () => reject(new Error('Network error while uploading a video chunk.'));
    xhr.ontimeout = () => reject(new Error('Video chunk upload timed out.'));
    xhr.timeout = 120000;
    xhr.send(blob);
  });
}

export async function uploadReelToDistributedNetwork(
  file: File, onProgress: (percent: number) => void
): Promise<StoredReel> {
  const status = await checkDistributedReelsNetwork();
  if (!status.canAcceptUploads) throw new Error(status.message || 'Distributed storage is offline. Your Reel has not been published.');
  if (status.maxFileBytes && file.size > status.maxFileBytes) {
    throw new Error('This storage network currently accepts videos up to ' + (status.maxFileBytes / (1024 * 1024)).toFixed(0) + ' MB.');
  }
  const token = await getToken();
  const userId = auth.currentUser?.uid;
  if (!userId) throw new Error('Your sign-in expired. Sign in again before uploading.');
  const uploadIdentity = new TextEncoder().encode(userId + '\\n' + file.name + '\\n' + file.size + '\\n' + file.lastModified);
  const identityHash = await crypto.subtle.digest('SHA-256', uploadIdentity);
  const clientUploadKey = 'feed-reels-' + Array.from(new Uint8Array(identityHash)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const initResponse = await fetch(endpointUrl('/v1/uploads/initiate'), {
    method: 'POST',
    headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name, contentType: file.type || 'video/mp4', totalBytes: file.size,
      chunkSizeBytes: 8 * 1024 * 1024, requestedReplicas: 3,
      contentHashAlgorithm: 'sha256', visibility: 'public', clientUploadKey,
    }),
  });
  if (!initResponse.ok) throw new Error('Could not start distributed upload (' + initResponse.status + ').');
  const session = (await initResponse.json()) as UploadSession;
  if (!session.uploadId || !Number.isFinite(session.chunkSizeBytes) ||
      session.chunkSizeBytes < 256 * 1024 || session.chunkSizeBytes > 32 * 1024 * 1024) {
    throw new Error('Storage network returned an invalid upload session.');
  }

  const totalChunks = Math.ceil(file.size / session.chunkSizeBytes);
  const received = new Set(session.receivedChunks || []);
  const completedBytes = new Map<number, number>();
  received.forEach((index) => {
    if (index >= 0 && index < totalChunks) {
      completedBytes.set(index, Math.min(session.chunkSizeBytes, file.size - index * session.chunkSizeBytes));
    }
  });
  let lastProgress = 0;
  const report = () => {
    const bytes = Array.from(completedBytes.values()).reduce((sum, value) => sum + value, 0);
    lastProgress = Math.max(lastProgress, file.size ? Math.min(99, (bytes / file.size) * 100) : 0);
    onProgress(lastProgress);
  };
  report();

  for (let index = 0; index < totalChunks; index += 1) {
    if (received.has(index)) continue;
    const start = index * session.chunkSizeBytes;
    const endExclusive = Math.min(file.size, start + session.chunkSizeBytes);
    const blob = file.slice(start, endExclusive);
    const hash = await sha256Hex(await blob.arrayBuffer());
    let attempt = 0;
    while (true) {
      try {
        await putChunk(
          endpointUrl('/v1/uploads/' + encodeURIComponent(session.uploadId) + '/chunks/' + index),
          token, blob, 'bytes ' + start + '-' + (endExclusive - 1) + '/' + file.size, hash,
          (loaded) => {
            const base = Array.from(completedBytes.values()).reduce((sum, value) => sum + value, 0);
            const percent = file.size ? ((base + Math.min(loaded, blob.size)) / file.size) * 100 : 0;
            onProgress(Math.max(lastProgress, Math.min(98, percent)));
          }
        );
        completedBytes.set(index, blob.size);
        report();
        break;
      } catch (error) {
        attempt += 1;
        if (attempt >= 3) throw error;
        await new Promise((resolve) => window.setTimeout(resolve, attempt * 900));
      }
    }
  }

  const completeResponse = await fetch(endpointUrl('/v1/uploads/' + encodeURIComponent(session.uploadId) + '/complete'), {
    method: 'POST',
    headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ totalChunks, totalBytes: file.size, requestedReplicas: 3 }),
  });
  if (!completeResponse.ok) throw new Error('Storage nodes could not finalize the Reel (' + completeResponse.status + ').');
  const result = (await completeResponse.json()) as {
    cid?: string; playbackUrl?: string; readyReplicas?: number; totalBytes?: number; state?: string;
  };
  const readyReplicas = Number(result.readyReplicas || 0);
  if (!result.cid || !result.playbackUrl || !/^https:\/\//i.test(result.playbackUrl) ||
      readyReplicas < 2 || result.state !== 'pinned') {
    throw new Error('Upload finished, but the storage network did not confirm at least two durable replicas. Nothing was published.');
  }
  onProgress(100);
  return { cid: result.cid, playbackUrl: result.playbackUrl, readyReplicas, totalBytes: Number(result.totalBytes || file.size) };
}

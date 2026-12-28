import express from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, statfs, writeFile, open, readdir } from 'node:fs/promises';
import { openAsBlob } from 'node:fs';
import path from 'node:path';
import { applicationDefault, cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  countPinnedPeers,
  extractCid,
  getPeerList,
  parseContentRange,
  parseJsonStream,
  safeFileName,
  sha256Hex,
} from './lib.js';

const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = path.resolve(process.env.DATA_DIR || '/data');
const UPLOAD_ROOT = path.join(DATA_DIR, 'uploads');
const CHUNK_SIZE_BYTES = Number(process.env.CHUNK_SIZE_BYTES || 8 * 1024 * 1024);
const MAX_FILE_BYTES = Number(process.env.MAX_FILE_BYTES || 5 * 1024 * 1024 * 1024);
const MIN_REPLICAS = Math.max(2, Number(process.env.MIN_REPLICAS || 2));
const TARGET_REPLICAS = Math.max(MIN_REPLICAS, Number(process.env.TARGET_REPLICAS || 3));
const SESSION_TTL_MS = Number(process.env.SESSION_TTL_MS || 24 * 60 * 60 * 1000);
const PIN_WAIT_MS = Number(process.env.PIN_WAIT_MS || 180_000);
const PIN_POLL_MS = Number(process.env.PIN_POLL_MS || 2_500);
const MAX_ACTIVE_SESSIONS_PER_USER = Number(process.env.MAX_ACTIVE_SESSIONS_PER_USER || 3);
const STAGING_FREE_SPACE_FACTOR = Number(process.env.STAGING_FREE_SPACE_FACTOR || 2.2);
const CLUSTER_API_URL = process.env.CLUSTER_API_URL || 'http://cluster:9094';
const CLUSTER_API_USER = process.env.CLUSTER_API_USER || 'feed-api';
const CLUSTER_API_PASSWORD = process.env.CLUSTER_API_PASSWORD || '';
const PUBLIC_GATEWAY_URL = (process.env.PUBLIC_GATEWAY_URL || '').replace(/\/+$/, '');
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'airseeds';
const ALLOWED_ORIGINS = new Set((process.env.CORS_ORIGINS || 'https://feedmedia.web.app')
  .split(',').map((origin) => origin.trim()).filter(Boolean));
const CHUNK_LIMIT = Math.ceil(CHUNK_SIZE_BYTES / (1024 * 1024)) + 1;

if (!CLUSTER_API_PASSWORD) throw new Error('CLUSTER_API_PASSWORD is required.');
if (!PUBLIC_GATEWAY_URL || !/^https:\/\//i.test(PUBLIC_GATEWAY_URL)) {
  throw new Error('PUBLIC_GATEWAY_URL must be an HTTPS URL ending in /ipfs.');
}
if (MIN_REPLICAS < 2 || TARGET_REPLICAS < MIN_REPLICAS) {
  throw new Error('Replica configuration is invalid: target replicas must be at least the minimum (2).');
}
if (!Number.isSafeInteger(CHUNK_SIZE_BYTES) || CHUNK_SIZE_BYTES < 256 * 1024 || CHUNK_SIZE_BYTES > 32 * 1024 * 1024) {
  throw new Error('CHUNK_SIZE_BYTES must be between 256 KiB and 32 MiB.');
}
if (!Number.isSafeInteger(MAX_FILE_BYTES) || MAX_FILE_BYTES < CHUNK_SIZE_BYTES) {
  throw new Error('MAX_FILE_BYTES must be larger than CHUNK_SIZE_BYTES.');
}

if (!process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  // On Cloud Run or another Google-managed runtime, Application Default Credentials
  // are supplied by the attached service account. Docker Compose mounts the key file.
  if (process.env.NODE_ENV !== 'production' || !process.env.GOOGLE_CLOUD_PROJECT) {
    throw new Error('Provide FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS.');
  }
}

try {
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  initializeApp({
    credential: serviceAccount
      ? cert(JSON.parse(serviceAccount))
      : applicationDefault(),
    projectId: FIREBASE_PROJECT_ID,
  });
} catch (error) {
  if (!String(error).includes('already exists')) throw error;
}

const firebaseAuth = getAuth();
const app = express();
const rateWindows = new Map();
const activeFinalizations = new Set();

app.disable('x-powered-by');
app.set('trust proxy', 1);

await mkdir(path.join(UPLOAD_ROOT, 'keys'), { recursive: true });

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return res.status(403).json({ error: 'Origin is not allowed.' });
  }
  if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type,Content-Range,X-Chunk-SHA256');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length,Content-Range');
  res.setHeader('Access-Control-Max-Age', '86400');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: '64kb' }));

function clusterHeaders(extra = {}) {
  const credentials = Buffer.from(CLUSTER_API_USER + ':' + CLUSTER_API_PASSWORD).toString('base64');
  return { Authorization: 'Basic ' + credentials, ...extra };
}

function clusterUrl(endpoint) {
  return new URL(String(endpoint).replace(/^\/+/, ''), CLUSTER_API_URL.replace(/\/+$/, '') + '/');
}

async function clusterRequest(endpoint, options = {}) {
  const response = await fetch(clusterUrl(endpoint), {
    ...options,
    headers: clusterHeaders(options.headers || {}),
    signal: options.signal || AbortSignal.timeout(15_000),
  });
  const body = await response.text();
  if (!response.ok) {
    const error = new Error('IPFS Cluster returned HTTP ' + response.status + ': ' + body.slice(0, 600));
    error.statusCode = response.status >= 500 ? 503 : response.status;
    throw error;
  }
  return { response, body, data: parseJsonStream(body) };
}

function requireFirebaseUser(req, res, next) {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'A Firebase sign-in token is required.' });
  firebaseAuth.verifyIdToken(token, true).then((decoded) => {
    req.user = decoded;
    next();
  }).catch(() => res.status(401).json({ error: 'Your sign-in token is invalid or expired.' }));
}

function rateLimitInitiate(req, res, next) {
  const key = req.user.uid;
  const now = Date.now();
  const current = rateWindows.get(key) || { startedAt: now, count: 0 };
  if (now - current.startedAt > 60 * 60 * 1000) {
    current.startedAt = now;
    current.count = 0;
  }
  current.count += 1;
  rateWindows.set(key, current);
  if (current.count > 30) return res.status(429).json({ error: 'Upload session limit reached. Try again later.' });
  next();
}

function sessionPath(uploadId) {
  if (!/^[0-9a-f-]{36}$/i.test(uploadId)) return null;
  return path.join(UPLOAD_ROOT, uploadId);
}

async function readSession(uploadId, uid) {
  const folder = sessionPath(uploadId);
  if (!folder) return null;
  try {
    const session = JSON.parse(await readFile(path.join(folder, 'session.json'), 'utf8'));
    if (session.ownerUid !== uid || session.expiresAt < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

async function saveSession(session) {
  const folder = sessionPath(session.uploadId);
  if (!folder) throw new Error('Invalid upload session identifier.');
  const temp = path.join(folder, 'session.json.tmp');
  await writeFile(temp, JSON.stringify(session), { mode: 0o600 });
  await rename(temp, path.join(folder, 'session.json'));
}

async function assertUploadCapacity(uid, totalBytes) {
  const filesystem = await statfs(DATA_DIR);
  const freeBytes = Number(filesystem.bavail) * Number(filesystem.bsize);
  if (!Number.isFinite(freeBytes) || freeBytes < totalBytes * STAGING_FREE_SPACE_FACTOR) {
    const error = new Error('The coordinator staging disk does not have enough temporary free space for this video.');
    error.statusCode = 507;
    throw error;
  }

  let activeSessions = 0;
  for (const entry of await readdir(UPLOAD_ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^[0-9a-f-]{36}$/i.test(entry.name)) continue;
    try {
      const current = JSON.parse(await readFile(path.join(UPLOAD_ROOT, entry.name, 'session.json'), 'utf8'));
      if (current.ownerUid === uid && current.expiresAt > Date.now() &&
          ['uploading', 'ingesting', 'replicating'].includes(current.state)) activeSessions += 1;
    } catch {
      // An incomplete session folder is ignored until the cleanup pass.
    }
  }
  if (activeSessions >= MAX_ACTIVE_SESSIONS_PER_USER) {
    const error = new Error('You already have the maximum number of active Reel uploads.');
    error.statusCode = 429;
    throw error;
  }
}

async function getOrCreateUploadSession(uid, body) {
  const clientUploadKey = String(body.clientUploadKey || '');
  if (clientUploadKey.length < 8 || clientUploadKey.length > 300) {
    const error = new Error('clientUploadKey must contain 8–300 characters.');
    error.statusCode = 400;
    throw error;
  }
  const keyHash = sha256Hex(uid + '\n' + clientUploadKey);
  const keyPath = path.join(UPLOAD_ROOT, 'keys', keyHash + '.json');
  try {
    const saved = JSON.parse(await readFile(keyPath, 'utf8'));
    const existing = await readSession(saved.uploadId, uid);
    if (existing && existing.totalBytes === Number(body.totalBytes) &&
        existing.fileName === safeFileName(body.fileName) &&
        existing.contentType === String(body.contentType || 'video/mp4')) {
      return existing;
    }
  } catch {
    // No active session exists for this idempotency key.
  }

  const totalBytes = Number(body.totalBytes);
  if (!Number.isSafeInteger(totalBytes) || totalBytes <= 0 || totalBytes > MAX_FILE_BYTES) {
    const error = new Error('Video size is outside the configured upload limit.');
    error.statusCode = 413;
    throw error;
  }
  const contentType = String(body.contentType || 'video/mp4').toLowerCase();
  if (!contentType.startsWith('video/')) {
    const error = new Error('Only video uploads are accepted.');
    error.statusCode = 415;
    throw error;
  }
  await assertUploadCapacity(uid, totalBytes);

  const uploadId = randomUUID();
  const session = {
    uploadId,
    ownerUid: uid,
    fileName: safeFileName(body.fileName),
    contentType,
    totalBytes,
    chunkSizeBytes: CHUNK_SIZE_BYTES,
    totalChunks: Math.ceil(totalBytes / CHUNK_SIZE_BYTES),
    receivedChunks: [],
    chunkHashes: {},
    state: 'uploading',
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS,
    cid: null,
    completedResult: null,
  };
  await mkdir(sessionPath(uploadId), { recursive: true, mode: 0o700 });
  await saveSession(session);
  await writeFile(keyPath, JSON.stringify({ uploadId, expiresAt: session.expiresAt }), { mode: 0o600 });
  return session;
}

async function getClusterHealth() {
  const [healthResult, peersResult] = await Promise.all([
    clusterRequest('/health', { signal: AbortSignal.timeout(5_000) }),
    clusterRequest('/peers', { signal: AbortSignal.timeout(8_000) }),
  ]);
  const peers = getPeerList(peersResult.data);
  return { healthy: healthResult.response.status === 204 || healthResult.response.ok, peers };
}

async function waitForPinnedReplicas(cid) {
  const deadline = Date.now() + PIN_WAIT_MS;
  let lastCount = 0;
  let lastPeerMap = {};
  while (Date.now() <= deadline) {
    try {
      const result = await clusterRequest('/pins/' + encodeURIComponent(cid), {
        signal: AbortSignal.timeout(10_000),
      });
      lastPeerMap = result.data?.peer_map ?? result.data?.PeerMap ?? {};
      lastCount = countPinnedPeers(result.data);
      if (lastCount >= MIN_REPLICAS) return { readyReplicas: lastCount, peerMap: lastPeerMap };
    } catch (error) {
      if (error.statusCode !== 404 && error.statusCode !== 503) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, PIN_POLL_MS));
  }
  const error = new Error('The video is stored, but only ' + lastCount + ' of ' + MIN_REPLICAS + ' required replicas have confirmed pinning yet.');
  error.statusCode = 503;
  error.code = 'REPLICATION_PENDING';
  error.details = { readyReplicas: lastCount, requiredReplicas: MIN_REPLICAS, peerMap: lastPeerMap };
  throw error;
}

async function addFileToCluster(assembledPath, session) {
  const fileBlob = await openAsBlob(assembledPath, { type: session.contentType });
  const form = new FormData();
  form.append('file', fileBlob, session.fileName);

  const url = clusterUrl('/add');
  url.searchParams.set('recursive', 'true');
  url.searchParams.set('pin', 'true');
  url.searchParams.set('cid-version', '1');
  url.searchParams.set('local', 'true');
  url.searchParams.set('replication-min', String(MIN_REPLICAS));
  url.searchParams.set('replication-max', String(TARGET_REPLICAS));
  url.searchParams.set('stream-channels', 'false');

  const credentials = Buffer.from(CLUSTER_API_USER + ':' + CLUSTER_API_PASSWORD).toString('base64');
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + credentials },
    body: form,
    signal: AbortSignal.timeout(Number(process.env.CLUSTER_ADD_TIMEOUT_MS || 30 * 60 * 1000)),
  });
  const raw = await response.text();
  if (!response.ok) {
    const error = new Error('IPFS Cluster could not ingest this Reel (' + response.status + '): ' + raw.slice(0, 600));
    error.statusCode = 503;
    throw error;
  }
  const cid = extractCid(parseJsonStream(raw));
  if (!cid) {
    const error = new Error('IPFS Cluster accepted the upload but did not return a valid content identifier.');
    error.statusCode = 502;
    throw error;
  }
  return cid;
}

async function assembleChunks(session) {
  const folder = sessionPath(session.uploadId);
  const assembledPath = path.join(folder, 'assembled-' + randomUUID());
  const handle = await open(assembledPath, 'wx', 0o600);
  try {
    for (let index = 0; index < session.totalChunks; index += 1) {
      const chunkPath = path.join(folder, index + '.chunk');
      const bytes = await readFile(chunkPath);
      await handle.writeFile(bytes);
    }
    await handle.sync();
  } finally {
    await handle.close();
  }
  const info = await stat(assembledPath);
  if (info.size !== session.totalBytes) {
    await rm(assembledPath, { force: true });
    throw new Error('Assembled video size does not match the original upload.');
  }
  return assembledPath;
}

async function finishUpload(session) {
  if (session.completedResult) return session.completedResult;
  if (!session.cid) {
    if (session.receivedChunks.length !== session.totalChunks) {
      const error = new Error('Some video chunks are still missing.');
      error.statusCode = 409;
      throw error;
    }
    const assembledPath = await assembleChunks(session);
    try {
      session.state = 'ingesting';
      await saveSession(session);
      session.cid = await addFileToCluster(assembledPath, session);
      session.state = 'replicating';
      await saveSession(session);
    } finally {
      await rm(assembledPath, { force: true }).catch(() => {});
    }
  }

  const replication = await waitForPinnedReplicas(session.cid);
  const playbackUrl = PUBLIC_GATEWAY_URL + '/' + session.cid;
  const result = {
    cid: session.cid,
    playbackUrl,
    readyReplicas: replication.readyReplicas,
    totalBytes: session.totalBytes,
    state: 'pinned',
  };
  session.state = 'pinned';
  session.completedResult = result;
  session.expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  await saveSession(session);

  const folder = sessionPath(session.uploadId);
  for (const index of session.receivedChunks) {
    await rm(path.join(folder, index + '.chunk'), { force: true }).catch(() => {});
  }
  return result;
}

app.get('/healthz', (_req, res) => res.json({ status: 'ok', service: 'feed-reels-coordinator' }));

app.get('/v1/network/health', async (_req, res) => {
  try {
    const { healthy, peers } = await getClusterHealth();
    const onlineNodes = peers.length;
    const canAcceptUploads = healthy && onlineNodes >= MIN_REPLICAS;
    res.json({
      configured: true,
      onlineNodes,
      minReplicas: MIN_REPLICAS,
      canAcceptUploads,
      maxFileBytes: MAX_FILE_BYTES,
      message: canAcceptUploads
        ? 'The distributed storage network is ready.'
        : 'Waiting for at least ' + MIN_REPLICAS + ' independent cluster peers. Currently online: ' + onlineNodes + '.',
    });
  } catch (error) {
    res.json({
      configured: true,
      onlineNodes: 0,
      minReplicas: MIN_REPLICAS,
      canAcceptUploads: false,
      maxFileBytes: MAX_FILE_BYTES,
      message: error instanceof Error ? error.message : 'The storage cluster is unreachable.',
    });
  }
});

app.get('/v1/network/status', requireFirebaseUser, async (_req, res) => {
  try {
    const [health, peers, version] = await Promise.all([
      clusterRequest('/health'),
      clusterRequest('/peers'),
      clusterRequest('/version'),
    ]);
    res.json({
      status: 'online',
      peers: getPeerList(peers.data),
      version: version.data,
      minReplicas: MIN_REPLICAS,
      targetReplicas: TARGET_REPLICAS,
      clusterHealthy: health.response.ok || health.response.status === 204,
    });
  } catch (error) {
    res.status(503).json({ status: 'degraded', error: error instanceof Error ? error.message : 'Cluster unavailable.' });
  }
});

app.post('/v1/uploads/initiate', requireFirebaseUser, rateLimitInitiate, async (req, res) => {
  try {
    const { healthy, peers } = await getClusterHealth();
    if (!healthy || peers.length < MIN_REPLICAS) {
      return res.status(503).json({ error: 'The storage network needs at least ' + MIN_REPLICAS + ' online peers before uploads can begin.' });
    }
    const session = await getOrCreateUploadSession(req.user.uid, req.body || {});
    res.status(200).json({
      uploadId: session.uploadId,
      chunkSizeBytes: session.chunkSizeBytes,
      receivedChunks: session.receivedChunks,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'Could not start the upload.' });
  }
});

app.put('/v1/uploads/:uploadId/chunks/:index', requireFirebaseUser,
  express.raw({ type: 'application/octet-stream', limit: CHUNK_LIMIT + 'mb' }),
  async (req, res) => {
    try {
      const session = await readSession(req.params.uploadId, req.user.uid);
      if (!session) return res.status(404).json({ error: 'Upload session was not found or has expired.' });
      if (session.state !== 'uploading') return res.status(409).json({ error: 'This upload is no longer accepting chunks.' });

      const index = Number(req.params.index);
      if (!Number.isSafeInteger(index) || index < 0 || index >= session.totalChunks) {
        return res.status(400).json({ error: 'Invalid chunk index.' });
      }
      if (!Buffer.isBuffer(req.body)) return res.status(400).json({ error: 'A binary chunk body is required.' });

      const range = parseContentRange(req.headers['content-range']);
      const expectedStart = index * session.chunkSizeBytes;
      const expectedEnd = Math.min(session.totalBytes, expectedStart + session.chunkSizeBytes) - 1;
      if (!range || range.start !== expectedStart || range.end !== expectedEnd || range.total !== session.totalBytes ||
          range.length !== req.body.length) {
        return res.status(416).json({ error: 'Content-Range does not match this upload session.' });
      }

      const claimedHash = String(req.headers['x-chunk-sha256'] || '').toLowerCase();
      const actualHash = sha256Hex(req.body);
      if (!/^[a-f0-9]{64}$/.test(claimedHash) || claimedHash !== actualHash) {
        return res.status(422).json({ error: 'Chunk SHA-256 verification failed.' });
      }

      const folder = sessionPath(session.uploadId);
      const chunkPath = path.join(folder, index + '.chunk');
      const previousHash = session.chunkHashes[String(index)];
      if (previousHash && previousHash !== actualHash) {
        return res.status(409).json({ error: 'A different chunk was already accepted at this index.' });
      }
      if (!previousHash) {
        const tempPath = chunkPath + '.' + randomUUID() + '.tmp';
        await writeFile(tempPath, req.body, { flag: 'wx', mode: 0o600 });
        await rename(tempPath, chunkPath);
        session.chunkHashes[String(index)] = actualHash;
        session.receivedChunks = [...new Set([...session.receivedChunks, index])].sort((a, b) => a - b);
        await saveSession(session);
      }
      res.status(204).end();
    } catch (error) {
      res.status(error.statusCode || 500).json({ error: error.message || 'Chunk upload failed.' });
    }
  });

app.post('/v1/uploads/:uploadId/complete', requireFirebaseUser, async (req, res) => {
  const uploadId = req.params.uploadId;
  if (activeFinalizations.has(uploadId)) return res.status(409).json({ error: 'This Reel is already being finalized.' });
  activeFinalizations.add(uploadId);
  try {
    const session = await readSession(uploadId, req.user.uid);
    if (!session) return res.status(404).json({ error: 'Upload session was not found or has expired.' });
    const result = await finishUpload(session);
    res.json(result);
  } catch (error) {
    const status = error.statusCode || 500;
    res.status(status).json({
      error: error.message || 'Could not finalize this Reel.',
      code: error.code || 'UPLOAD_FINALIZE_FAILED',
      ...(error.details ? { details: error.details } : {}),
    });
  } finally {
    activeFinalizations.delete(uploadId);
  }
});

app.delete('/v1/uploads/:uploadId', requireFirebaseUser, async (req, res) => {
  const session = await readSession(req.params.uploadId, req.user.uid);
  if (!session) return res.sendStatus(204);
  if (session.state === 'pinned') return res.status(409).json({ error: 'A published Reel must be removed through FEED content moderation.' });
  const folder = sessionPath(session.uploadId);
  await rm(folder, { recursive: true, force: true });
  res.sendStatus(204);
});

app.use((error, _req, res, _next) => {
  const status = error.status || error.statusCode || 500;
  res.status(status).json({ error: status === 413 ? 'Request body is too large.' : 'Request failed.' });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log('FEED Reels coordinator listening on port ' + PORT);
});

async function cleanupExpiredSessions() {
  try {
    const ids = await readdir(UPLOAD_ROOT);
    for (const id of ids) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) continue;
      const folder = sessionPath(id);
      try {
        const session = JSON.parse(await readFile(path.join(folder, 'session.json'), 'utf8'));
        if (session.expiresAt < Date.now() && !activeFinalizations.has(id)) {
          await rm(folder, { recursive: true, force: true });
        }
      } catch {
        // Ignore incomplete session folders; the next cleanup pass removes stale ones.
      }
    }
  } catch (error) {
    console.error('Upload cleanup failed:', error instanceof Error ? error.message : String(error));
  }
}
const cleanupTimer = setInterval(() => void cleanupExpiredSessions(), 30 * 60 * 1000);
cleanupTimer.unref();

async function shutdown() {
  clearInterval(cleanupTimer);
  server.close(() => process.exit(0));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

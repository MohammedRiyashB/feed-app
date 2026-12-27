import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import multer from 'multer';
import crypto from 'node:crypto';
import admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import { createIPFSProvider } from './ipfsProvider.js';
import {
  checkUploadRateLimit,
  detectImageMimeFromBytes,
  detectVideoMimeFromBytes,
  isValidCid,
} from './validation.js';

const PORT = Number(process.env.PORT || 8080);
const MAX_VIDEO_BYTES = Number(process.env.MAX_VIDEO_BYTES || 52428800); // 50 MB default
const MAX_THUMBNAIL_BYTES = Number(process.env.MAX_THUMBNAIL_BYTES || 2097152); // 2 MB
const MAX_DURATION_SEC = Number(process.env.MAX_DURATION_SEC || 90);
const RATE_LIMIT_UPLOADS_PER_HOUR = Number(process.env.RATE_LIMIT_UPLOADS_PER_HOUR || 12);
const ADMIN_UIDS = new Set(
  (process.env.ADMIN_UIDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGIN || 'https://feedmedia.web.app,http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (!admin.apps.length) {
  admin.initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID || 'airseeds',
  });
}

const dbId = process.env.FIRESTORE_DATABASE_ID || '(default)';
const db = dbId === '(default)' ? getFirestore() : getFirestore(admin.app(), dbId);
const ipfs = createIPFSProvider();

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || ALLOWED_ORIGINS.includes(origin) || origin.endsWith('.web.app')) {
        cb(null, true);
      } else {
        cb(new Error('Origin not allowed by CORS'));
      }
    },
    credentials: true,
  })
);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VIDEO_BYTES,
    files: 2,
  },
});

interface AuthedRequest extends Request {
  uid?: string;
  email?: string;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Firebase Authorization Bearer token.' });
    return;
  }
  try {
    const decoded = await admin.auth().verifyIdToken(header.slice(7).trim());
    req.uid = decoded.uid;
    req.email = decoded.email;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
  }
}

async function isAdmin(uid: string): Promise<boolean> {
  if (ADMIN_UIDS.has(uid)) return true;
  try {
    const rec = await admin.auth().getUser(uid);
    return rec.customClaims?.admin === true;
  } catch {
    return false;
  }
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.uid || !(await isAdmin(req.uid))) {
    res.status(403).json({ error: 'Administrator permission required.' });
    return;
  }
  next();
}

// Public non-secret health & limits check
app.get('/api/ipfs/health', async (_req: Request, res: Response) => {
  const cfgSnap = await db.collection('appConfig').doc('ipfs').get().catch(() => null);
  const runtimeCfg = cfgSnap?.exists ? cfgSnap.data() : {};
  const quota = await ipfs.getQuotaInfo();
  res.json({
    ok: true,
    configured: ipfs.isConfigured(),
    provider: ipfs.name,
    gatewayUrl: runtimeCfg?.gatewayUrl || ipfs.gatewayBase,
    limits: {
      maxVideoBytes: runtimeCfg?.maxVideoBytes || MAX_VIDEO_BYTES,
      maxDurationSec: runtimeCfg?.maxDurationSec || MAX_DURATION_SEC,
      allowedFormats: runtimeCfg?.allowedFormats || ['video/mp4', 'video/webm'],
      rateLimitPerHour: runtimeCfg?.rateLimitPerHour || RATE_LIMIT_UPLOADS_PER_HOUR,
    },
    quotaNote: quota.note,
  });
});

// Secure Authenticated Reel Upload -> Validate -> IPFS Upload -> Verify Pin -> Firestore Save
app.post(
  '/api/ipfs/reels/upload',
  requireAuth,
  upload.fields([
    { name: 'video', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 },
  ]),
  async (req: AuthedRequest, res: Response) => {
    const uid = req.uid!;
    if (!ipfs.isConfigured()) {
      res.status(503).json({
        error: `IPFS provider "${ipfs.name}" is not configured. Administrator must set server credentials.`,
        code: 'PROVIDER_UNCONFIGURED',
      });
      return;
    }

    const rate = checkUploadRateLimit(uid, RATE_LIMIT_UPLOADS_PER_HOUR);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Upload rate limit exceeded. Try again in ${rate.retryAfterSec}s.`,
        code: 'RATE_LIMITED',
      });
      return;
    }

    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const videoFile = files?.video?.[0];
    const thumbFile = files?.thumbnail?.[0];
    if (!videoFile) {
      res.status(400).json({ error: 'Missing MP4 or WebM video file.', code: 'MISSING_VIDEO' });
      return;
    }

    const realVideoMime = detectVideoMimeFromBytes(videoFile.buffer);
    if (!realVideoMime) {
      res.status(400).json({
        error: 'Invalid video file contents. Only valid MP4 (H.264/AAC) or WebM files are accepted.',
        code: 'INVALID_FORMAT',
      });
      return;
    }

    if (videoFile.size > MAX_VIDEO_BYTES) {
      res.status(413).json({
        error: `Video exceeds maximum size (${Math.round(MAX_VIDEO_BYTES / (1024 * 1024))} MB).`,
        code: 'FILE_TOO_LARGE',
      });
      return;
    }

    const durationSec = Math.max(0, Number(req.body.duration || 0));
    if (durationSec > MAX_DURATION_SEC + 1) {
      res.status(400).json({
        error: `Reel duration exceeds ${MAX_DURATION_SEC}s limit.`,
        code: 'DURATION_EXCEEDED',
      });
      return;
    }

    // Idempotency key prevents duplicate Reel documents on network retries
    const idemKey = String(req.body.idempotencyKey || '').trim().slice(0, 80);
    const sha256 = crypto.createHash('sha256').update(videoFile.buffer).digest('hex');
    const dedupeId = idemKey
      ? `reel_${crypto.createHash('sha256').update(`${uid}:${idemKey}`).digest('hex').slice(0, 20)}`
      : `reel_${crypto.randomBytes(10).toString('hex')}`;

    const existingSnap = await db.collection('reels').doc(dedupeId).get();
    if (existingSnap.exists) {
      const existing = existingSnap.data();
      res.status(200).json({ reelId: dedupeId, reel: existing, deduplicated: true });
      return;
    }

    // Fetch authoritative username from Firestore (never trust client-provided userId/username)
    const userDoc = await db.collection('users').doc(uid).get();
    const userData = userDoc.exists ? userDoc.data() : {};
    const username = String(userData?.username || 'user');
    const fullName = String(userData?.fullName || username);
    const userAvatar = String(userData?.avatar || '');

    let videoUpload;
    let thumbUpload;
    try {
      videoUpload = await ipfs.uploadFile({
        buffer: videoFile.buffer,
        filename: `${dedupeId}.${realVideoMime === 'video/webm' ? 'webm' : 'mp4'}`,
        mimeType: realVideoMime,
        metadata: { app: 'feed', userId: uid, reelId: dedupeId, sha256: sha256.slice(0, 16) },
      });

      if (thumbFile && thumbFile.size <= MAX_THUMBNAIL_BYTES) {
        const realThumbMime = detectImageMimeFromBytes(thumbFile.buffer);
        if (realThumbMime) {
          thumbUpload = await ipfs.uploadFile({
            buffer: thumbFile.buffer,
            filename: `${dedupeId}-cover.${realThumbMime === 'image/png' ? 'png' : realThumbMime === 'image/webp' ? 'webp' : 'jpg'}`,
            mimeType: realThumbMime,
            metadata: { app: 'feed', kind: 'reel_thumbnail', reelId: dedupeId },
          });
        }
      }

      // Verify pin status before publishing!
      const pinCheck = await ipfs.verifyPinStatus(videoUpload.cid);
      const pinStatus = pinCheck.pinned ? 'pinned' : pinCheck.status === 'pinning' ? 'pinning' : 'needs_attention';
      if (pinCheck.status === 'failed') {
        await ipfs.unpinFile(videoUpload.cid, videoUpload.providerPinId).catch(() => {});
        res.status(502).json({
          error: 'IPFS pin verification failed. Please retry.',
          code: 'PIN_VERIFY_FAILED',
          cid: videoUpload.cid,
        });
        return;
      }

      const nowMs = Date.now();
      const caption = String(req.body.caption || '').trim().slice(0, 2200);
      const location = String(req.body.location || '').trim().slice(0, 80);
      const aiGenerated = req.body.aiGenerated === 'true' || req.body.aiGenerated === true;
      const originalAudioMuted =
        req.body.originalAudioMuted === 'true' || req.body.originalAudioMuted === true;
      const audioName = String(req.body.audioName || 'Original Audio').trim().slice(0, 80);
      let audioTrack: Record<string, string> | null = null;
      if (req.body.audioTrackJson) {
        try {
          const parsed = JSON.parse(String(req.body.audioTrackJson)) as Record<string, string>;
          if (parsed.title && parsed.previewUrl && /^https?:\/\//i.test(parsed.previewUrl)) {
            audioTrack = {
              id: String(parsed.id || '').slice(0, 64),
              title: String(parsed.title).slice(0, 60),
              artist: String(parsed.artist || '').slice(0, 60),
              previewUrl: String(parsed.previewUrl).slice(0, 300),
              ...(parsed.artworkUrl && /^https?:\/\//i.test(parsed.artworkUrl)
                ? { artworkUrl: String(parsed.artworkUrl).slice(0, 300) }
                : {}),
            };
          }
        } catch {
          audioTrack = null;
        }
      }

      const reelDoc = {
        reelId: dedupeId,
        userId: uid,
        username,
        fullName,
        userAvatar: userAvatar.slice(0, 200000),
        caption,
        location,
        videoCid: videoUpload.cid,
        videoProvider: videoUpload.provider,
        providerPinId: videoUpload.providerPinId || '',
        thumbnailCid: thumbUpload?.cid || '',
        videoUrl: videoUpload.gatewayUrl,
        thumbnailUrl: thumbUpload?.gatewayUrl || '',
        mimeType: realVideoMime,
        duration: Math.round(durationSec),
        fileSize: videoFile.size,
        width: Number(req.body.width || 0),
        height: Number(req.body.height || 0),
        sha256,
        audioName,
        audioTrack,
        originalAudioMuted,
        aiGenerated,
        visibility: 'public',
        pinStatus,
        processingStatus: 'completed',
        deletionStatus: 'active',
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        viewsCount: 0,
        lastCheckedAtMs: nowMs,
        createdAtMs: nowMs,
        updatedAtMs: nowMs,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      await db.collection('reels').doc(dedupeId).set(reelDoc);

      res.status(201).json({
        reelId: dedupeId,
        cid: videoUpload.cid,
        pinStatus,
        reel: { ...reelDoc, createdAt: nowMs, updatedAt: nowMs },
      });
    } catch (err) {
      // Recovery: if video pinned to IPFS before Firestore failed, record recovery item
      if (videoUpload?.cid) {
        await db
          .collection('ipfsOrphans')
          .doc(videoUpload.cid)
          .set({
            cid: videoUpload.cid,
            provider: videoUpload.provider,
            providerPinId: videoUpload.providerPinId || '',
            userId: uid,
            reelId: dedupeId,
            error: err instanceof Error ? err.message : String(err),
            createdAtMs: Date.now(),
          })
          .catch(() => {});
      }
      const message = err instanceof Error ? err.message : 'Upload failed.';
      res.status(500).json({
        error: message,
        code: 'UPLOAD_OR_SAVE_FAILED',
        ...(videoUpload?.cid ? { orphanCid: videoUpload.cid } : {}),
      });
    }
  }
);

// Verify pin status for an existing Reel
app.post('/api/ipfs/reels/:reelId/verify', requireAuth, async (req: AuthedRequest, res: Response) => {
  const reelId = String(req.params.reelId || '');
  const ref = db.collection('reels').doc(reelId);
  const snap = await ref.get();
  if (!snap.exists) {
    res.status(404).json({ error: 'Reel not found.' });
    return;
  }
  const data = snap.data()!;
  if (!isValidCid(String(data.videoCid || ''))) {
    res.status(400).json({ error: 'Invalid CID stored on Reel.' });
    return;
  }
  const status = await ipfs.verifyPinStatus(String(data.videoCid));
  await ref.update({
    pinStatus: status.pinned ? 'pinned' : status.status === 'pinning' ? 'pinning' : 'needs_attention',
    lastCheckedAtMs: status.checkedAtMs,
    updatedAtMs: Date.now(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  res.json(status);
});

// Owner-verified Delete + Unpin state machine
app.post('/api/ipfs/reels/:reelId/delete', requireAuth, async (req: AuthedRequest, res: Response) => {
  const uid = req.uid!;
  const reelId = String(req.params.reelId || '');
  const ref = db.collection('reels').doc(reelId);
  const snap = await ref.get();
  if (!snap.exists) {
    res.status(404).json({ error: 'Reel not found.' });
    return;
  }
  const data = snap.data()!;
  const ownerOk = data.userId === uid || (await isAdmin(uid));
  if (!ownerOk) {
    res.status(403).json({ error: 'You do not have permission to delete this Reel.' });
    return;
  }

  // Step 1: immediately remove from public feeds/profiles
  await ref.update({
    deletionStatus: 'unpinning',
    visibility: 'deleted',
    updatedAtMs: Date.now(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  // Step 2: request unpinning from configured IPFS provider
  const videoUnpin = data.videoCid
    ? await ipfs.unpinFile(String(data.videoCid), String(data.providerPinId || ''))
    : { ok: true, status: 'no_cid' };
  const thumbUnpin = data.thumbnailCid
    ? await ipfs.unpinFile(String(data.thumbnailCid))
    : { ok: true, status: 'no_thumb' };

  const allOk = videoUnpin.ok && thumbUnpin.ok;
  await ref.update({
    deletionStatus: allOk ? 'deleted' : 'deletion_failed',
    pinStatus: allOk ? 'unpinned' : 'needs_attention',
    unpinStatusDetail: `video:${videoUnpin.status},thumb:${thumbUnpin.status}`,
    updatedAtMs: Date.now(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  res.json({
    ok: allOk,
    deletionStatus: allOk ? 'deleted' : 'deletion_failed',
    note: 'Unpinning removes the file from your pinning provider. Other nodes, gateways, or caches may temporarily retain copies.',
  });
});

// Admin Media & IPFS Monitoring Dashboard Stats
app.get('/api/ipfs/admin/stats', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
  const snap = await db.collection('reels').get();
  let totalBytes = 0;
  let pinnedCount = 0;
  let failedPins = 0;
  let pendingUploads = 0;
  let failedDeletions = 0;
  let activeCount = 0;

  snap.forEach((docSnap) => {
    const d = docSnap.data();
    totalBytes += Number(d.fileSize || 0);
    if (d.deletionStatus === 'active') activeCount += 1;
    if (d.deletionStatus === 'deletion_failed') failedDeletions += 1;
    if (d.pinStatus === 'pinned') pinnedCount += 1;
    if (d.pinStatus === 'failed' || d.pinStatus === 'needs_attention') failedPins += 1;
    if (d.processingStatus === 'pending' || d.pinStatus === 'pinning') pendingUploads += 1;
  });

  const quota = await ipfs.getQuotaInfo();
  const cfgSnap = await db.collection('appConfig').doc('ipfs').get().catch(() => null);
  res.json({
    provider: ipfs.name,
    configured: ipfs.isConfigured(),
    gatewayBase: ipfs.gatewayBase,
    totalReels: snap.size,
    activeReels: activeCount,
    totalMediaBytes: totalBytes,
    pinnedCount,
    failedPins,
    pendingUploads,
    failedDeletions,
    quota,
    runtimeConfig: cfgSnap?.exists ? cfgSnap.data() : {},
  });
});

// Admin Pin Health Monitor sweep
app.post('/api/ipfs/admin/monitor', requireAuth, requireAdmin, async (_req: AuthedRequest, res: Response) => {
  const snap = await db
    .collection('reels')
    .where('deletionStatus', '==', 'active')
    .limit(50)
    .get();
  const results: { reelId: string; cid: string; status: string }[] = [];

  for (const docSnap of snap.docs) {
    const d = docSnap.data();
    const cid = String(d.videoCid || '');
    if (!isValidCid(cid)) continue;
    const check = await ipfs.verifyPinStatus(cid);
    const nextStatus = check.pinned ? 'pinned' : check.status === 'pinning' ? 'pinning' : 'needs_attention';
    await docSnap.ref.update({
      pinStatus: nextStatus,
      lastCheckedAtMs: check.checkedAtMs,
    });
    results.push({ reelId: docSnap.id, cid, status: nextStatus });
  }
  res.json({ checked: results.length, results });
});

// Admin Non-Secret Runtime Config (never accepts/exposes API secrets!)
app.patch('/api/ipfs/admin/config', requireAuth, requireAdmin, async (req: AuthedRequest, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const safeConfig = {
    gatewayUrl: typeof body.gatewayUrl === 'string' && /^https:\/\//i.test(body.gatewayUrl)
      ? body.gatewayUrl.trim().replace(/\/+$/, '')
      : ipfs.gatewayBase,
    maxVideoBytes: Math.min(Math.max(Number(body.maxVideoBytes || MAX_VIDEO_BYTES), 5 * 1024 * 1024), 250 * 1024 * 1024),
    maxDurationSec: Math.min(Math.max(Number(body.maxDurationSec || MAX_DURATION_SEC), 10), 300),
    rateLimitPerHour: Math.min(Math.max(Number(body.rateLimitPerHour || RATE_LIMIT_UPLOADS_PER_HOUR), 1), 100),
    allowedFormats: Array.isArray(body.allowedFormats)
      ? body.allowedFormats.filter((x) => x === 'video/mp4' || x === 'video/webm')
      : ['video/mp4', 'video/webm'],
    monitorIntervalMin: Math.min(Math.max(Number(body.monitorIntervalMin || 60), 10), 1440),
    updatedAtMs: Date.now(),
  };
  await db.collection('appConfig').doc('ipfs').set(safeConfig, { merge: true });
  res.json({ ok: true, config: safeConfig });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(400).json({ error: err.message || 'Bad request.' });
});

app.listen(PORT, () => {
  console.log(`FEED IPFS API listening on :${PORT} (provider=${ipfs.name}, configured=${ipfs.isConfigured()})`);
});

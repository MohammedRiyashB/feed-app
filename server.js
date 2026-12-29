import express from 'express';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';

const app = express();
const port = Number(process.env.PORT) || 10000;
const host = '0.0.0.0';

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TELEGRAM_CHANNEL_ID = process.env.TELEGRAM_CHANNEL_ID || '';
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'airseeds';
const FIREBASE_DATABASE_ID = process.env.FIREBASE_DATABASE_ID || '(default)';
const FIREBASE_WEB_API_KEY =
  process.env.FIREBASE_WEB_API_KEY || 'AIzaSyBGnt8mBocqJX9y_FEp1zPnRuHdluUM5SM';

const TELEGRAM_API = 'https://api.telegram.org/bot' + TELEGRAM_BOT_TOKEN;
const FIRESTORE_ROOT =
  'https://firestore.googleapis.com/v1/projects/' +
  FIREBASE_PROJECT_ID +
  '/databases/' +
  encodeURIComponent(FIREBASE_DATABASE_ID) +
  '/documents';
const MAX_REEL_BYTES = 100 * 1024 * 1024;
const TELEGRAM_REEL_PART_BYTES = 18 * 1024 * 1024;
const PLAYBACK_TOKEN_TTL_MS = 6 * 60 * 60 * 1000;
const TELEGRAM_FILE_PATH_CACHE_TTL_MS = 50 * 60 * 1000;
const TELEGRAM_STATUS_CACHE_TTL_MS = 5 * 60 * 1000;
const telegramFilePathCache = new Map();
let telegramStatusCache = null;
const uploadWindows = new Map();
let activeReelUploads = 0;
const MAX_CONCURRENT_REEL_UPLOADS = 2;

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS,HEAD');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization,Content-Type,Range,X-Reel-Caption,X-Owner-Username,X-Owner-Name,X-Owner-Avatar,X-Reel-Duration,X-Reel-Width,X-Reel-Height'
  );
  res.setHeader('Access-Control-Expose-Headers', 'Accept-Ranges,Content-Length,Content-Range');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Max-Age', '600');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: '64kb' }));

function decodeHeader(value, fallback = '') {
  if (!value) return fallback;
  try {
    return decodeURIComponent(String(value));
  } catch {
    return fallback;
  }
}

function numberHeader(value, fallback = 0) {
  const parsed = Number.parseInt(String(value || ''), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function getBearerToken(req) {
  const header = String(req.headers.authorization || '');
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

async function requireFirebaseUser(req) {
  const idToken = getBearerToken(req);
  if (!idToken) {
    const error = new Error('Sign in to continue.');
    error.status = 401;
    throw error;
  }

  const response = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' +
      encodeURIComponent(FIREBASE_WEB_API_KEY),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  const payload = await response.json().catch(() => ({}));
  const uid = payload && payload.users && payload.users[0] && payload.users[0].localId;
  if (!response.ok || !uid) {
    const error = new Error('Your sign-in has expired. Sign in again and retry.');
    error.status = 401;
    throw error;
  }
  return { uid, idToken };
}

function telegramReady() {
  return Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_CHANNEL_ID);
}

async function telegramCall(method, body) {
  if (!telegramReady()) {
    const error = new Error('Telegram storage is not configured on the existing Render service.');
    error.status = 503;
    throw error;
  }
  const response = await fetch(TELEGRAM_API + '/' + method, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(20000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok) {
    throw new Error(
      (payload && payload.description) || ('Telegram ' + method + ' request failed.')
    );
  }
  return payload.result;
}

async function getTelegramFilePath(fileId) {
  const now = Date.now();
  const cached = telegramFilePathCache.get(fileId);
  if (cached && cached.expiresAt > now) return cached.filePath;

  const file = await telegramCall('getFile', { file_id: fileId });
  if (!file || !file.file_path) {
    const error = new Error('Telegram did not return a video file path.');
    error.status = 404;
    throw error;
  }

  if (telegramFilePathCache.size > 500) {
    for (const [key, entry] of telegramFilePathCache) {
      if (entry.expiresAt <= now) telegramFilePathCache.delete(key);
    }
    if (telegramFilePathCache.size > 500) {
      const oldestKey = telegramFilePathCache.keys().next().value;
      if (oldestKey) telegramFilePathCache.delete(oldestKey);
    }
  }

  telegramFilePathCache.set(fileId, {
    filePath: file.file_path,
    expiresAt: now + TELEGRAM_FILE_PATH_CACHE_TTL_MS,
  });
  return file.file_path;
}

async function telegramUploadVideo(buffer) {
  if (!telegramReady()) {
    const error = new Error('Telegram storage is not configured on the existing Render service.');
    error.status = 503;
    throw error;
  }
  const form = new FormData();
  form.set('chat_id', TELEGRAM_CHANNEL_ID);
  form.set('supports_streaming', 'true');
  form.set('caption', 'FEED REELS STORAGE');
  form.set('video', new Blob([buffer], { type: 'video/mp4' }), 'feed-reel.mp4');

  const response = await fetch(TELEGRAM_API + '/sendVideo', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(120000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok || !payload.result || !payload.result.video) {
    throw new Error(
      (payload && payload.description) ||
        'Telegram did not accept this MP4. Check that the bot is an administrator of FEED MEDIA STORAGE with permission to post.'
    );
  }
  return payload.result;
}

async function telegramUploadDocumentPart(buffer, partIndex, totalParts) {
  if (!telegramReady()) {
    const error = new Error('Telegram storage is not configured on the existing Render service.');
    error.status = 503;
    throw error;
  }
  const form = new FormData();
  form.set('chat_id', TELEGRAM_CHANNEL_ID);
  form.set('caption', 'FEED REEL PART ' + (partIndex + 1) + '/' + totalParts);
  form.set(
    'document',
    new Blob([buffer], { type: 'application/octet-stream' }),
    'feed-reel-part-' + String(partIndex + 1).padStart(3, '0') + '.bin'
  );
  const response = await fetch(TELEGRAM_API + '/sendDocument', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(120000),
  });
  const payload = await response.json().catch(() => ({}));
  const message = payload && payload.result;
  const document = message && message.document;
  if (!response.ok || !payload.ok || !document || !document.file_id || !message.message_id) {
    throw new Error(
      (payload && payload.description) ||
        'Telegram could not store a Reel video part. Retry the upload.'
    );
  }
  return {
    fileId: document.file_id,
    uniqueId: document.file_unique_id || '',
    messageId: Number(message.message_id) || 0,
    sizeBytes: buffer.length,
  };
}

async function deleteTelegramMessages(messageIds, ignoreErrors = false) {
  const uniqueIds = [...new Set((messageIds || []).map((id) => Number(id)).filter((id) => id > 0))];
  let deleted = 0;
  let failed = 0;
  for (const messageId of uniqueIds) {
    try {
      await telegramCall('deleteMessage', {
        chat_id: TELEGRAM_CHANNEL_ID,
        message_id: messageId,
      });
      deleted += 1;
    } catch (error) {
      failed += 1;
      if (!ignoreErrors) throw error;
    }
  }
  return { attempted: uniqueIds.length, deleted, failed };
}

function parseStoredTelegramThumbnail(raw) {
  const value = String(raw || '').trim();
  if (!value) return { fileId: '', messageId: 0 };
  try {
    const parsed = JSON.parse(value);
    if (parsed && parsed.v === 1 && typeof parsed.fileId === 'string' && parsed.fileId) {
      return { fileId: parsed.fileId, messageId: Number(parsed.messageId) || 0 };
    }
  } catch {
    // Older Reels stored only the Telegram thumbnail file ID.
  }
  return { fileId: value, messageId: 0 };
}

function parseStoredTelegramParts(raw) {
  const value = String(raw || '').trim();
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (parsed && parsed.v === 1 && Array.isArray(parsed.parts) && parsed.parts.length >= 2) {
      const parts = parsed.parts.map((part) => ({
        fileId: String(part.fileId || ''),
        uniqueId: String(part.uniqueId || ''),
        messageId: Number(part.messageId || 0),
        sizeBytes: Number(part.sizeBytes || 0),
      }));
      if (parts.every((part) => part.fileId && Number.isSafeInteger(part.sizeBytes) && part.sizeBytes > 0)) {
        return parts;
      }
    }
  } catch {
    // Older Reels store one Telegram file ID as a plain string.
  }
  return [{ fileId: value, uniqueId: '', messageId: 0, sizeBytes: 0 }];
}

async function writeResponseChunk(res, chunk) {
  if (!chunk || chunk.length === 0) return;
  if (!res.write(chunk)) {
    await new Promise((resolve) => res.once('drain', resolve));
  }
}

function parseByteRange(header, totalSize) {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(String(header).trim());
  if (!match || (!match[1] && !match[2]) || totalSize <= 0) return { invalid: true };
  let start;
  let end;
  if (!match[1]) {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return { invalid: true };
    start = Math.max(0, totalSize - suffixLength);
    end = totalSize - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : totalSize - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= totalSize || end < start) {
      return { invalid: true };
    }
    end = Math.min(end, totalSize - 1);
  }
  return { start, end };
}

async function telegramUploadPhoto(buffer) {
  if (!telegramReady()) {
    const error = new Error('Telegram storage is not configured on the existing Render service.');
    error.status = 503;
    throw error;
  }
  const form = new FormData();
  form.set('chat_id', TELEGRAM_CHANNEL_ID);
  form.set('caption', 'FEED REEL THUMBNAIL');
  form.set('photo', new Blob([buffer], { type: 'image/jpeg' }), 'feed-reel-thumbnail.jpg');

  const response = await fetch(TELEGRAM_API + '/sendPhoto', {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  const payload = await response.json().catch(() => ({}));
  const photos = payload && payload.result && Array.isArray(payload.result.photo)
    ? payload.result.photo
    : [];
  if (!response.ok || !payload.ok || photos.length === 0) {
    const error = new Error(
      (payload && payload.description) || 'Telegram could not store the Reel thumbnail.'
    );
    error.status = response.status === 429 ? 429 : 502;
    throw error;
  }

  const largestPhoto = photos.reduce((largest, photo) => {
    const currentSize = Number(photo.width || 0) * Number(photo.height || 0);
    const largestSize = Number(largest.width || 0) * Number(largest.height || 0);
    return currentSize > largestSize ? photo : largest;
  });
  return {
    fileId: String(largestPhoto.file_id || ''),
    messageId: Number(payload.result.message_id) || 0,
  };
}

function firestoreDocumentUrl(reelId) {
  return (
    FIRESTORE_ROOT +
    '/reels/' +
    encodeURIComponent(reelId) +
    '?key=' +
    encodeURIComponent(FIREBASE_WEB_API_KEY)
  );
}

async function getFirestoreDocument(reelId, idToken) {
  const response = await fetch(firestoreDocumentUrl(reelId), {
    headers: { Authorization: 'Bearer ' + idToken },
  });
  if (response.status === 404) return null;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      (payload && payload.error && payload.error.message) || 'Could not read Reel metadata from Firestore.'
    );
  }
  return payload;
}

async function createFirestoreReel(reelId, fields, idToken) {
  const url =
    FIRESTORE_ROOT +
    '/reels?documentId=' +
    encodeURIComponent(reelId) +
    '&key=' +
    encodeURIComponent(FIREBASE_WEB_API_KEY);
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + idToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      (payload && payload.error && payload.error.message) ||
        'Telegram received the video, but Firestore could not save the Reel record.'
    );
  }
  return payload;
}

async function updateFirestoreReelThumbnail(reelId, thumbnailFileId, idToken) {
  const url =
    FIRESTORE_ROOT +
    '/reels/' +
    encodeURIComponent(reelId) +
    '?updateMask.fieldPaths=telegramThumbnailFileId&key=' +
    encodeURIComponent(FIREBASE_WEB_API_KEY);
  const response = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: 'Bearer ' + idToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        telegramThumbnailFileId: firestoreString(thumbnailFileId),
      },
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      (payload && payload.error && payload.error.message) ||
        'Thumbnail was stored, but Firestore could not attach it to the Reel.'
    );
  }
  return payload;
}

function firestoreString(value) {
  return { stringValue: String(value == null ? '' : value) };
}

function firestoreInteger(value) {
  return { integerValue: String(Math.max(0, Math.trunc(Number(value) || 0))) };
}

function makePlaybackToken(fileReference) {
  const reference = Array.isArray(fileReference)
    ? { p: fileReference.map((part) => ({ f: part.fileId, s: part.sizeBytes })) }
    : { f: fileReference };
  const payload = Buffer.from(
    JSON.stringify({ ...reference, e: Date.now() + PLAYBACK_TOKEN_TTL_MS })
  ).toString('base64url');
  const signature = createHmac('sha256', TELEGRAM_BOT_TOKEN)
    .update(payload)
    .digest('base64url');
  return payload + '.' + signature;
}

function readPlaybackToken(token) {
  if (!TELEGRAM_BOT_TOKEN || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const expected = createHmac('sha256', TELEGRAM_BOT_TOKEN)
    .update(parts[0])
    .digest();
  let actual;
  try {
    actual = Buffer.from(parts[1], 'base64url');
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const validSingle = typeof payload.f === 'string' && payload.f.length > 10;
    const validParts = Array.isArray(payload.p) && payload.p.length >= 2 &&
      payload.p.length <= 8 &&
      payload.p.every((part) =>
        part && typeof part.f === 'string' && part.f.length > 10 &&
        Number.isSafeInteger(part.s) && part.s > 0
      );
    if ((!validSingle && !validParts) || !Number.isFinite(payload.e) || payload.e < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function fieldString(document, key) {
  return document && document.fields && document.fields[key]
    ? String(document.fields[key].stringValue || '')
    : '';
}

function cleanAvatar(raw) {
  const value = String(raw || '').trim();
  return value.length <= 1800 && /^https?:\/\/[^\s"'<>]+$/i.test(value) ? value : '';
}

async function getFirestoreUserAvatar(uid, idToken) {
  if (!uid || !idToken) return '';
  const url =
    FIRESTORE_ROOT +
    '/users/' +
    encodeURIComponent(uid) +
    '?key=' +
    encodeURIComponent(FIREBASE_WEB_API_KEY);
  const response = await fetch(url, {
    headers: { Authorization: 'Bearer ' + idToken },
  });
  if (!response.ok) return '';
  const payload = await response.json().catch(() => ({}));
  const storedAvatar = payload && payload.fields && payload.fields.avatar
    ? payload.fields.avatar.stringValue
    : '';
  return cleanAvatar(storedAvatar);
}

function allowUploadNow(uid) {
  const now = Date.now();
  const recent = (uploadWindows.get(uid) || []).filter((time) => now - time < 10 * 60 * 1000);
  if (recent.length >= 5) return false;
  recent.push(now);
  uploadWindows.set(uid, recent);
  return true;
}

async function authenticateReelUpload(req, res, next) {
  try {
    const user = await requireFirebaseUser(req);
    if (activeReelUploads >= MAX_CONCURRENT_REEL_UPLOADS) {
      res.setHeader('Retry-After', '30');
      return res.status(503).json({ error: 'FEED is processing two Reel uploads. Retry in a few seconds.' });
    }
    if (!allowUploadNow(user.uid)) {
      return res.status(429).json({ error: 'Upload limit reached. Try again in 10 minutes.' });
    }
    activeReelUploads += 1;
    let released = false;
    const releaseUploadSlot = () => {
      if (released) return;
      released = true;
      activeReelUploads = Math.max(0, activeReelUploads - 1);
    };
    res.once('finish', releaseUploadSlot);
    res.once('close', releaseUploadSlot);
    req.once('aborted', releaseUploadSlot);
    req.reelUploadUser = user;
    next();
  } catch (error) {
    const status = error && error.status ? error.status : 500;
    return res.status(status).json({
      error: error instanceof Error ? error.message : 'Could not authorize this Reel upload.',
    });
  }
}

function healthResponse(_req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    status: 'ok',
    service: 'feed-api',
    interface: 'api-only',
    reelsStorageConfigured: telegramReady(),
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: Date.now(),
  });
}

app.get('/', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    name: 'FEED API',
    status: 'ok',
    interface: 'api-only',
    health: '/api/health',
    frontend: 'https://feedmedia.web.app',
  });
});

app.get('/healthz', healthResponse);
app.get('/api/health', healthResponse);

app.get('/api/reels/status', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const now = Date.now();
  if (telegramStatusCache && telegramStatusCache.expiresAt > now) {
    return res.status(telegramStatusCache.status).json(telegramStatusCache.body);
  }
  try {
    if (!telegramReady()) {
      const body = { ready: false, message: 'Telegram environment variables are missing.' };
      telegramStatusCache = { status: 503, body, expiresAt: now + 30000 };
      return res.status(503).json(body);
    }
    const [bot, channel] = await Promise.all([
      telegramCall('getMe', {}),
      telegramCall('getChat', { chat_id: TELEGRAM_CHANNEL_ID }),
    ]);
    const body = {
      ready: true,
      botName: bot.username || bot.first_name || 'FEED storage bot',
      channelReady: Boolean(channel && channel.id),
    };
    telegramStatusCache = { status: 200, body, expiresAt: now + TELEGRAM_STATUS_CACHE_TTL_MS };
    return res.json(body);
  } catch (error) {
    const body = {
      ready: false,
      message: error instanceof Error ? error.message : 'Telegram storage check failed.',
    };
    telegramStatusCache = { status: 503, body, expiresAt: now + 30000 };
    return res.status(503).json(body);
  }
});

app.post(
  '/api/reels/upload',
  authenticateReelUpload,
  express.raw({ type: ['video/mp4', 'application/octet-stream'], limit: '100mb' }),
  async (req, res) => {
    const user = req.reelUploadUser;
    const uploadedMessageIds = [];
    try {
      if (!Buffer.isBuffer(req.body) || req.body.length < 1024) {
        return res.status(400).json({ error: 'Choose a valid MP4 video file.' });
      }
      if (req.body.length > MAX_REEL_BYTES) {
        return res.status(413).json({ error: 'This Reel exceeds the 100 MB upload limit.' });
      }
      if (req.body.toString('ascii', 4, 8) !== 'ftyp') {
        return res.status(415).json({ error: 'Only MP4 videos are supported. Export the video as MP4 and retry.' });
      }

      const caption = decodeHeader(req.headers['x-reel-caption']).slice(0, 1000);
      const ownerUsername = decodeHeader(req.headers['x-owner-username'], 'user').slice(0, 30);
      const ownerName = decodeHeader(req.headers['x-owner-name'], 'FEED user').slice(0, 80);
      const ownerAvatar = (await getFirestoreUserAvatar(user.uid, user.idToken).catch(() => '')) ||
        cleanAvatar(decodeHeader(req.headers['x-owner-avatar']));
      const requestedDuration = numberHeader(req.headers['x-reel-duration'], 0);
      const requestedWidth = numberHeader(req.headers['x-reel-width'], 0);
      const requestedHeight = numberHeader(req.headers['x-reel-height'], 0);

      const uploadParts = [];
      let video = null;
      let initialThumbnailFileId = '';

      if (req.body.length <= TELEGRAM_REEL_PART_BYTES) {
        const telegramMessage = await telegramUploadVideo(req.body);
        video = telegramMessage && telegramMessage.video;
        const messageId = Number(telegramMessage && telegramMessage.message_id) || 0;
        if (!messageId || !video || !video.file_id) {
          throw new Error('Telegram accepted the upload but did not return a playable video file.');
        }
        uploadedMessageIds.push(messageId);
        uploadParts.push({
          fileId: video.file_id,
          uniqueId: video.file_unique_id || '',
          messageId,
          sizeBytes: req.body.length,
        });
        initialThumbnailFileId =
          (video.thumbnail && video.thumbnail.file_id) ||
          (video.thumb && video.thumb.file_id) ||
          '';
      } else {
        const totalParts = Math.ceil(req.body.length / TELEGRAM_REEL_PART_BYTES);
        for (let partIndex = 0; partIndex < totalParts; partIndex += 1) {
          const start = partIndex * TELEGRAM_REEL_PART_BYTES;
          const end = Math.min(req.body.length, start + TELEGRAM_REEL_PART_BYTES);
          const part = await telegramUploadDocumentPart(
            req.body.subarray(start, end),
            partIndex,
            totalParts
          );
          uploadParts.push(part);
          uploadedMessageIds.push(part.messageId);
        }
      }

      const reelId = randomUUID();
      const storedTelegramFileId = uploadParts.length === 1
        ? uploadParts[0].fileId
        : JSON.stringify({
            v: 1,
            parts: uploadParts.map((part) => ({
              fileId: part.fileId,
              uniqueId: part.uniqueId,
              messageId: part.messageId,
              sizeBytes: part.sizeBytes,
            })),
          });
      const storedUniqueIds = uploadParts.length === 1
        ? uploadParts[0].uniqueId
        : JSON.stringify(uploadParts.map((part) => part.uniqueId));

      const fields = {
        ownerId: firestoreString(user.uid),
        ownerUsername: firestoreString(ownerUsername),
        ownerName: firestoreString(ownerName),
        ownerAvatar: firestoreString(ownerAvatar),
        caption: firestoreString(caption),
        createdAtMs: firestoreInteger(Date.now()),
        visibility: firestoreString('public'),
        telegramFileId: firestoreString(storedTelegramFileId),
        telegramFileUniqueId: firestoreString(storedUniqueIds),
        telegramMessageId: firestoreInteger(uploadParts[0].messageId),
        telegramThumbnailFileId: firestoreString(initialThumbnailFileId),
        mediaType: firestoreString('video/mp4'),
        sizeBytes: firestoreInteger(req.body.length),
        durationSeconds: firestoreInteger((video && video.duration) || requestedDuration),
        width: firestoreInteger((video && video.width) || requestedWidth),
        height: firestoreInteger((video && video.height) || requestedHeight),
      };

      await createFirestoreReel(reelId, fields, user.idToken);

      return res.status(201).json({
        ok: true,
        reelId,
        sizeBytes: req.body.length,
        partCount: uploadParts.length,
        thumbnailReady: Boolean(initialThumbnailFileId),
        playbackUrl: '/api/reels/' + encodeURIComponent(reelId) + '/playback',
      });
    } catch (error) {
      await deleteTelegramMessages(uploadedMessageIds, true);
      const status = error && error.status ? error.status : 500;
      return res.status(status).json({
        error: error instanceof Error ? error.message : 'Reel upload failed.',
      });
    }
  }
);

app.post(
  '/api/reels/:reelId/thumbnail',
  express.raw({ type: ['image/jpeg', 'application/octet-stream'], limit: '512kb' }),
  async (req, res) => {
    try {
      const user = await requireFirebaseUser(req);
      if (!Buffer.isBuffer(req.body) || req.body.length < 100 || req.body.length > 512 * 1024) {
        return res.status(400).json({ error: 'Choose a valid JPEG thumbnail under 512 KB.' });
      }
      if (req.body[0] !== 0xff || req.body[1] !== 0xd8 || req.body[2] !== 0xff) {
        return res.status(415).json({ error: 'The Reel thumbnail must be a JPEG image.' });
      }

      const reel = await getFirestoreDocument(req.params.reelId, user.idToken);
      if (!reel) return res.status(404).json({ error: 'Reel not found.' });
      if (fieldString(reel, 'ownerId') !== user.uid) {
        return res.status(403).json({ error: 'Only the Reel owner can change its thumbnail.' });
      }

      const photo = await telegramUploadPhoto(req.body);
      if (!photo || !photo.fileId) {
        throw new Error('Telegram did not return a stored thumbnail file ID.');
      }
      const storedThumbnail = JSON.stringify({ v: 1, fileId: photo.fileId, messageId: photo.messageId });
      await updateFirestoreReelThumbnail(req.params.reelId, storedThumbnail, user.idToken);

      return res.status(200).json({ ok: true, thumbnailReady: true });
    } catch (error) {
      const status = error && error.status ? error.status : 500;
      return res.status(status).json({
        error: error instanceof Error ? error.message : 'Could not save the Reel thumbnail.',
      });
    }
  }
);

app.post('/api/reels/:reelId/playback', async (req, res) => {
  try {
    const user = await requireFirebaseUser(req);
    const reel = await getFirestoreDocument(req.params.reelId, user.idToken);
    if (!reel) return res.status(404).json({ error: 'Reel not found.' });

    const ownerId = fieldString(reel, 'ownerId');
    const visibility = fieldString(reel, 'visibility');
    const fileId = fieldString(reel, 'telegramFileId');
    if (!fileId || (visibility !== 'public' && ownerId !== user.uid)) {
      return res.status(403).json({ error: 'You do not have access to this Reel.' });
    }

    const storedParts = parseStoredTelegramParts(fileId);
    if (!storedParts.length) {
      return res.status(404).json({ error: 'This Reel has no stored video parts.' });
    }
    const playbackToken = storedParts.length > 1
      ? makePlaybackToken(storedParts)
      : makePlaybackToken(fileId);
    const thumbnailReference = parseStoredTelegramThumbnail(fieldString(reel, 'telegramThumbnailFileId'));
    const thumbnailToken = thumbnailReference.fileId ? makePlaybackToken(thumbnailReference.fileId) : '';
    return res.json({
      url: '/api/reels/video/' + encodeURIComponent(playbackToken),
      thumbnailUrl: thumbnailToken
        ? '/api/reels/thumbnail/' + encodeURIComponent(thumbnailToken)
        : '',
      expiresInSeconds: Math.floor(PLAYBACK_TOKEN_TTL_MS / 1000),
    });
  } catch (error) {
    const status = error && error.status ? error.status : 500;
    return res.status(status).json({
      error: error instanceof Error ? error.message : 'Could not prepare Reel playback.',
    });
  }
});

app.get('/api/reels/thumbnail/:token', async (req, res) => {
  try {
    const payload = readPlaybackToken(req.params.token);
    if (!payload) return res.status(401).json({ error: 'Thumbnail link expired. Reload the Reel.' });

    const filePath = await getTelegramFilePath(payload.f);
    const fileUrl =
      'https://api.telegram.org/file/bot' + TELEGRAM_BOT_TOKEN + '/' + filePath;
    const upstream = await fetch(fileUrl);
    if (!upstream.ok || !upstream.body) {
      return res.status(502).json({ error: 'Telegram could not provide the Reel thumbnail.' });
    }

    res.status(200);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
    res.setHeader(
      'Cache-Control',
      'public, max-age=3600, s-maxage=3600, stale-while-revalidate=600, immutable'
    );
    const length = upstream.headers.get('content-length');
    if (length) res.setHeader('Content-Length', length);
    if (req.method === 'HEAD') return res.end();
    Readable.fromWeb(upstream.body).pipe(res);
  } catch (error) {
    return res.status(502).json({
      error: error instanceof Error ? error.message : 'Reel thumbnail failed.',
    });
  }
});

app.get('/api/reels/video/:token', async (req, res) => {
  const upstreamController = new AbortController();
  res.once('close', () => {
    if (!res.writableEnded) upstreamController.abort();
  });

  try {
    const payload = readPlaybackToken(req.params.token);
    if (!payload) return res.status(401).json({ error: 'Playback link expired. Reload the Reel.' });

    if (Array.isArray(payload.p)) {
      const totalSize = payload.p.reduce((sum, part) => sum + part.s, 0);
      const range = parseByteRange(req.headers.range, totalSize);
      if (range && range.invalid) {
        res.status(416);
        res.setHeader('Content-Range', 'bytes */' + totalSize);
        return res.end();
      }

      const start = range ? range.start : 0;
      const end = range ? range.end : totalSize - 1;
      res.status(range ? 206 : 200);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', 'inline; filename="feed-reel.mp4"');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Length', String(end - start + 1));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Vary', 'Origin, Range');
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=600, immutable');
      if (range) res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + totalSize);
      if (req.method === 'HEAD') return res.end();

      try {
        let partOffset = 0;
        for (const part of payload.p) {
          const partStart = partOffset;
          const partEnd = partOffset + part.s - 1;
          partOffset += part.s;
          const sliceStart = Math.max(start, partStart);
          const sliceEnd = Math.min(end, partEnd);
          if (sliceStart > sliceEnd) continue;

          const localStart = sliceStart - partStart;
          const localEnd = sliceEnd - partStart;
          const filePath = await getTelegramFilePath(part.f);
          const fileUrl = 'https://api.telegram.org/file/bot' + TELEGRAM_BOT_TOKEN + '/' + filePath;
          const requestHeaders = range
            ? { Range: 'bytes=' + localStart + '-' + localEnd }
            : {};
          const upstream = await fetch(fileUrl, {
            headers: requestHeaders,
            signal: upstreamController.signal,
          });
          if (!upstream.ok && upstream.status !== 206) {
            throw new Error('Telegram could not provide a stored Reel part.');
          }
          if (!upstream.body) throw new Error('Telegram returned an empty Reel part.');

          if (range && upstream.status !== 206) {
            const fullPart = Buffer.from(await upstream.arrayBuffer());
            await writeResponseChunk(res, fullPart.subarray(localStart, localEnd + 1));
          } else {
            for await (const chunk of Readable.fromWeb(upstream.body)) {
              if (upstreamController.signal.aborted || res.destroyed) return;
              await writeResponseChunk(res, chunk);
            }
          }
        }
        if (!res.destroyed) res.end();
      } catch (error) {
        if (upstreamController.signal.aborted || res.destroyed) return;
        if (!res.headersSent) return res.status(502).json({ error: error.message || 'Reel stream failed.' });
        res.destroy(error);
      }
      return;
    }

    const filePath = await getTelegramFilePath(payload.f);
    const fileUrl =
      'https://api.telegram.org/file/bot' + TELEGRAM_BOT_TOKEN + '/' + filePath;
    const requestHeaders = {};
    if (req.headers.range) requestHeaders.Range = req.headers.range;

    const upstream = await fetch(fileUrl, {
      headers: requestHeaders,
      signal: upstreamController.signal,
    });
    if (!upstream.ok && upstream.status !== 206) {
      return res.status(502).json({ error: 'Telegram could not provide the video file.' });
    }

    res.status(upstream.status);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', 'inline; filename="feed-reel.mp4"');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Vary', 'Origin, Range');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=600, immutable');
    for (const header of ['content-length', 'content-range', 'etag', 'last-modified']) {
      const value = upstream.headers.get(header);
      if (value) res.setHeader(header, value);
    }
    if (req.method === 'HEAD' || !upstream.body) return res.end();

    const mediaStream = Readable.fromWeb(upstream.body);
    mediaStream.on('error', (error) => {
      if (upstreamController.signal.aborted || res.destroyed) return;
      if (!res.headersSent) {
        res.status(502).json({ error: 'The Reel stream was interrupted.' });
      } else {
        res.destroy(error);
      }
    });
    mediaStream.pipe(res);
  } catch (error) {
    if (upstreamController.signal.aborted || res.destroyed) return;
    return res.status(502).json({
      error: error instanceof Error ? error.message : 'Reel playback failed.',
    });
  }
});

app.delete('/api/reels/:reelId', async (req, res) => {
  try {
    const user = await requireFirebaseUser(req);
    const reel = await getFirestoreDocument(req.params.reelId, user.idToken);
    if (!reel) return res.status(404).json({ error: 'Reel not found.' });
    if (fieldString(reel, 'ownerId') !== user.uid) {
      return res.status(403).json({ error: 'Only the Reel owner can delete this video.' });
    }

    const storedParts = parseStoredTelegramParts(fieldString(reel, 'telegramFileId'));
    const messageIds = storedParts.map((part) => part.messageId).filter((id) => id > 0);
    const legacyMessageId = Number(
      reel.fields && reel.fields.telegramMessageId && reel.fields.telegramMessageId.integerValue
    );
    if (legacyMessageId) messageIds.push(legacyMessageId);
    const thumbnailReference = parseStoredTelegramThumbnail(fieldString(reel, 'telegramThumbnailFileId'));
    if (thumbnailReference.messageId) messageIds.push(thumbnailReference.messageId);

    // Telegram may refuse to delete older channel messages. Remove the FEED record
    // regardless, so the deleted Reel is no longer discoverable or playable through FEED.
    const storageCleanup = await deleteTelegramMessages(messageIds, true);

    const response = await fetch(firestoreDocumentUrl(req.params.reelId), {
      method: 'DELETE',
      headers: { Authorization: 'Bearer ' + user.idToken },
    });
    if (!response.ok && response.status !== 404) {
      const body = await response.json().catch(() => ({}));
      throw new Error(
        (body && body.error && body.error.message) || 'Video removed from Telegram, but Firestore cleanup failed.'
      );
    }
    return res.json({
      ok: true,
      storageCleanup: { attempted: storageCleanup.attempted, deleted: storageCleanup.deleted, failed: storageCleanup.failed },
    });
  } catch (error) {
    const status = error && error.status ? error.status : 500;
    return res.status(status).json({
      error: error instanceof Error ? error.message : 'Could not delete Reel.',
    });
  }
});

app.use((error, _req, res, _next) => {
  if (error && error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Reels are limited to 100 MB.' });
  }
  console.error('FEED server error:', error && error.message ? error.message : error);
  return res.status(500).json({ error: 'The FEED service encountered an unexpected error.' });
});

app.use((_req, res) => {
  res.status(404).json({
    error: 'API route not found.',
    service: 'FEED API',
    interface: 'api-only',
  });
});

app.listen(port, host, () => {
  console.log('Feed server listening on ' + host + ':' + port);
});

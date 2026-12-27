import { auth } from '../firebase';

export interface UploadedMediaResult {
  url: string;
  provider: 'uploadthing' | 'firestore-inline';
  isVideo: boolean;
}

const UPLOADTHING_ENDPOINT = import.meta.env.VITE_UPLOADTHING_ENDPOINT as string | undefined;

export function isUploadThingConfigured(): boolean {
  return Boolean(UPLOADTHING_ENDPOINT && UPLOADTHING_ENDPOINT.trim().length > 0);
}

/**
 * Generates a crisp inline SVG initials avatar for real users who have not uploaded a photo yet.
 * Zero stock/dummy photos are bundled in the app.
 */
export function getInitialsAvatarDataUrl(nameOrHandle: string): string {
  const clean = (nameOrHandle || 'F').trim().replace(/^@/, '');
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : clean.slice(0, 2).toUpperCase();

  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) % 360;
  }
  const c1 = `hsl(${hash}, 68%, 54%)`;
  const c2 = `hsl(${(hash + 42) % 360}, 74%, 46%)`;

  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0%' stop-color='${c1}'/><stop offset='100%' stop-color='${c2}'/></linearGradient></defs><rect width='120' height='120' rx='60' fill='url(%23g)'/><text x='50%' y='54%' dominant-baseline='middle' text-anchor='middle' fill='%23fff' font-family='-apple-system,Segoe UI,Roboto,sans-serif' font-size='44' font-weight='700'>${initials}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * Loads an image file respecting mobile EXIF orientation when supported.
 */
async function loadDrawableImage(
  source: File | string
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => void; close?: () => void }> {
  if (typeof source !== 'string' && typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, sx, sy, sw, sh, dx, dy, dw, dh) => ctx.drawImage(bitmap, sx, sy, sw, sh, dx, dy, dw, dh),
        close: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const dataUrl =
    typeof source === 'string'
      ? source
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Could not read image file'));
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(source);
        });

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => reject(new Error('Unsupported or corrupted image file. Please try a JPG, PNG, or WebP photo.'));
    img.onload = () =>
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, sx, sy, sw, sh, dx, dy, dw, dh) => ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh),
      });
    img.src = dataUrl;
  });
}

function encodeCanvasToBudget(
  img: { width: number; height: number; draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => void },
  maxDim: number,
  maxChars: number,
  cropSquare: boolean
): string {
  const srcW = img.width;
  const srcH = img.height;
  const side = Math.min(srcW, srcH);
  const sx = cropSquare ? Math.round((srcW - side) / 2) : 0;
  const sy = cropSquare ? Math.round((srcH - side) / 2) : 0;
  const sw = cropSquare ? side : srcW;
  const sh = cropSquare ? side : srcH;

  const attempts = cropSquare
    ? [
        { dim: Math.min(maxDim, 420), q: 0.84 },
        { dim: Math.min(maxDim, 360), q: 0.78 },
        { dim: Math.min(maxDim, 300), q: 0.7 },
        { dim: Math.min(maxDim, 256), q: 0.62 },
        { dim: 220, q: 0.54 },
        { dim: 180, q: 0.45 },
        { dim: 140, q: 0.36 },
        { dim: 112, q: 0.3 },
      ]
    : [
        { dim: maxDim, q: 0.82 },
        { dim: Math.min(maxDim, 900), q: 0.72 },
        { dim: Math.min(maxDim, 760), q: 0.6 },
        { dim: Math.min(maxDim, 640), q: 0.48 },
        { dim: Math.min(maxDim, 520), q: 0.38 },
        { dim: 420, q: 0.34 },
        { dim: 320, q: 0.28 },
        { dim: 240, q: 0.24 },
      ];

  for (const step of attempts) {
    const scale = Math.min(1, step.dim / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    // Fill background so transparent PNG/WebP avatars never turn solid black in JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    img.draw(ctx, sx, sy, sw, sh, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', step.q);
    if (dataUrl.length <= maxChars) {
      return dataUrl;
    }
  }

  throw new Error('Image is too complex to fit inside the upload limit. Please try another photo.');
}

/**
 * Smart image compression that stays safely inside Firestore document limits
 * when UploadThing backend endpoint is not yet connected.
 */
export async function compressImageToBudget(
  file: File,
  maxDim = 1080,
  maxChars = 340000,
  cropSquare = false
): Promise<string> {
  const img = await loadDrawableImage(file);
  try {
    return encodeCanvasToBudget(img, maxDim, maxChars, cropSquare);
  } finally {
    img.close?.();
  }
}

/**
 * Guarantees an avatar data URL stays strictly within Firestore's 200k character
 * limit without ever corrupting base64 by truncating it with `.slice()`.
 */
export async function ensureAvatarDataUrlFits(
  avatar: string,
  maxChars = 180000
): Promise<string> {
  const trimmed = avatar.trim();
  if (!trimmed) return getInitialsAvatarDataUrl('F');
  if (trimmed.length <= maxChars) return trimmed;
  if (!trimmed.startsWith('data:image/')) {
    throw new Error('Avatar URL is too long to save.');
  }
  const img = await loadDrawableImage(trimmed);
  try {
    return encodeCanvasToBudget(img, 360, maxChars, true);
  } finally {
    img.close?.();
  }
}

/**
 * Uploads a real media file through the configured UploadThing backend endpoint
 * (never storing secret UploadThing API keys in client JS).
 * When `VITE_UPLOADTHING_ENDPOINT` is not yet configured, images gracefully fall
 * back to budget-compressed data URLs persisted straight in Firestore.
 */
export async function uploadMediaFile(
  file: File,
  purpose: 'avatar' | 'post' | 'carousel' | 'story' | 'dm'
): Promise<UploadedMediaResult> {
  const isVideo = file.type.startsWith('video/');

  if (file.size > 25 * 1024 * 1024) {
    throw new Error('File is too large. Please select a photo under 25 MB.');
  }

  if (isUploadThingConfigured()) {
    const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
    const form = new FormData();
    form.append('file', file);
    form.append('purpose', purpose);

    const res = await fetch(UPLOADTHING_ENDPOINT!.trim(), {
      method: 'POST',
      headers: idToken ? { Authorization: `Bearer ${idToken}` } : undefined,
      body: form,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(errText || `UploadThing upload failed (${res.status})`);
    }

    const payload = (await res.json()) as { url?: string; ufsUrl?: string; data?: { url?: string; ufsUrl?: string } };
    const url = payload.ufsUrl || payload.url || payload.data?.ufsUrl || payload.data?.url;
    if (!url) {
      throw new Error('UploadThing endpoint did not return a file URL.');
    }
    return { url, provider: 'uploadthing', isVideo };
  }

  if (isVideo) {
    throw new Error(
      'Video uploads require connecting your UploadThing API endpoint (VITE_UPLOADTHING_ENDPOINT). Please select a photo for now.'
    );
  }

  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, GIF, or WebP).');
  }

  // Keep animated GIFs animated when small enough for Firestore inline storage
  if (file.type === 'image/gif' && purpose !== 'avatar') {
    if (file.size <= 310 * 1024) {
      const gifDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read GIF file.'));
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(file);
      });
      if (gifDataUrl.length <= 440000) {
        return { url: gifDataUrl, provider: 'firestore-inline', isVideo: false };
      }
    }
    throw new Error('Animated GIF is over 310 KB — use the GIF picker or paste a direct GIF URL.');
  }

  const maxChars =
    purpose === 'avatar' ? 150000 : purpose === 'carousel' ? 115000 : 340000;
  const maxDim = purpose === 'avatar' ? 420 : purpose === 'carousel' ? 820 : 1080;
  const dataUrl = await compressImageToBudget(file, maxDim, maxChars, purpose === 'avatar');
  return { url: dataUrl, provider: 'firestore-inline', isVideo: false };
}

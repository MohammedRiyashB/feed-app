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
 * Smart image compression that stays safely inside Firestore document limits
 * when UploadThing backend endpoint is not yet connected.
 */
export function compressImageToBudget(
  file: File,
  maxDim = 1080,
  maxChars = 340000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const attempts = [
          { dim: maxDim, q: 0.82 },
          { dim: Math.min(maxDim, 900), q: 0.72 },
          { dim: Math.min(maxDim, 760), q: 0.6 },
          { dim: Math.min(maxDim, 640), q: 0.48 },
          { dim: Math.min(maxDim, 520), q: 0.38 },
        ];
        for (const step of attempts) {
          const scale = Math.min(1, step.dim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', step.q);
          if (dataUrl.length <= maxChars) {
            resolve(dataUrl);
            return;
          }
        }
        // Final compact fallback
        const scale = Math.min(1, 420 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.34));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads a real media file through the configured UploadThing backend endpoint
 * (never storing secret UploadThing API keys in client JS).
 * When `VITE_UPLOADTHING_ENDPOINT` is not yet configured, images gracefully fall
 * back to budget-compressed data URLs persisted straight in Firestore.
 */
export async function uploadMediaFile(
  file: File,
  purpose: 'avatar' | 'post' | 'carousel' | 'story' | 'reel' | 'dm'
): Promise<UploadedMediaResult> {
  const isVideo = file.type.startsWith('video/');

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

  const maxChars =
    purpose === 'avatar' ? 160000 : purpose === 'carousel' ? 160000 : 340000;
  const maxDim = purpose === 'avatar' ? 420 : purpose === 'carousel' ? 880 : 1080;
  const dataUrl = await compressImageToBudget(file, maxDim, maxChars);
  return { url: dataUrl, provider: 'firestore-inline', isVideo: false };
}

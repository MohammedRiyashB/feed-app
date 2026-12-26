import type { AspectChoice, PhotoFilter, ReelMotionTheme } from '../types/instagram';

export interface StoryGradientTheme {
  id: string;
  label: string;
  css: string;
  stops: [string, string, string];
}

export const STORY_GRADIENTS: StoryGradientTheme[] = [
  {
    id: 'aurora',
    label: 'Aurora',
    css: 'linear-gradient(155deg, #4f46e5 0%, #db2777 55%, #f97316 100%)',
    stops: ['#4f46e5', '#db2777', '#f97316'],
  },
  {
    id: 'sunset',
    label: 'Sunset',
    css: 'linear-gradient(160deg, #ff7a00 0%, #ff0169 58%, #9333ea 100%)',
    stops: ['#ff7a00', '#ff0169', '#9333ea'],
  },
  {
    id: 'ocean',
    label: 'Ocean',
    css: 'linear-gradient(160deg, #0ea5e9 0%, #2563eb 52%, #4f46e5 100%)',
    stops: ['#0ea5e9', '#2563eb', '#4f46e5'],
  },
  {
    id: 'emerald',
    label: 'Forest',
    css: 'linear-gradient(160deg, #10b981 0%, #059669 52%, #0f766e 100%)',
    stops: ['#10b981', '#059669', '#0f766e'],
  },
  {
    id: 'midnight',
    label: 'Midnight',
    css: 'linear-gradient(160deg, #0c1014 0%, #1e293b 55%, #334155 100%)',
    stops: ['#0c1014', '#1e293b', '#334155'],
  },
  {
    id: 'rose',
    label: 'Rose',
    css: 'linear-gradient(160deg, #f43f5e 0%, #ec4899 54%, #a855f7 100%)',
    stops: ['#f43f5e', '#ec4899', '#a855f7'],
  },
];

export type StoryFontStyle = 'modern' | 'classic' | 'bold';

export type LayoutPreset = '2-vertical' | '4-grid';

export interface CreateDraft {
  id: string;
  mode: 'post' | 'story' | 'reel';
  caption: string;
  location: string;
  category: string;
  aspect: AspectChoice;
  filter: PhotoFilter;
  reelTheme: ReelMotionTheme;
  stickerText: string;
  isCloseFriends: boolean;
  commentsDisabled: boolean;
  thumbnail?: string;
  savedAt: number;
}

const DRAFTS_KEY = 'feed_create_drafts_v1';

export function loadDrafts(): CreateDraft[] {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CreateDraft[]) : [];
  } catch {
    return [];
  }
}

export function saveDraft(draft: CreateDraft): { ok: boolean; drafts: CreateDraft[] } {
  const existing = loadDrafts().filter((d) => d.id !== draft.id);
  const next = [draft, ...existing].slice(0, 8);
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(next));
    return { ok: true, drafts: next };
  } catch {
    // Fallback without heavy thumbnail if localStorage quota is tight
    const slim = next.map((item, idx) => (idx === 0 ? { ...item, thumbnail: undefined } : item));
    try {
      localStorage.setItem(DRAFTS_KEY, JSON.stringify(slim));
      return { ok: true, drafts: slim };
    } catch {
      return { ok: false, drafts: existing };
    }
  }
}

export function deleteDraft(id: string): CreateDraft[] {
  const next = loadDrafts().filter((d) => d.id !== id);
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image for rendering.'));
    img.src = src;
  });
}

function exportCanvasToBudget(canvas: HTMLCanvasElement, maxChars = 320000): string {
  const qualities = [0.84, 0.72, 0.6, 0.48, 0.36];
  for (const q of qualities) {
    const dataUrl = canvas.toDataURL('image/jpeg', q);
    if (dataUrl.length <= maxChars) return dataUrl;
  }
  return canvas.toDataURL('image/jpeg', 0.32);
}

export function buildFilterCss(
  filter: PhotoFilter,
  brightness = 1,
  contrast = 1,
  saturate = 1,
  warmth = 0,
  fade = 0
): string {
  const parts: string[] = [];
  if (filter === 'clarendon') parts.push('contrast(1.18) saturate(1.25)');
  else if (filter === 'gingham') parts.push('brightness(1.06) hue-rotate(-10deg) saturate(0.85)');
  else if (filter === 'moon') parts.push('grayscale(1) contrast(1.15) brightness(1.08)');
  else if (filter === 'lark') parts.push('brightness(1.08) contrast(0.96) saturate(1.18)');
  else if (filter === 'reyes') parts.push('sepia(0.22) brightness(1.08) contrast(0.9) saturate(0.85)');
  else if (filter === 'juno') parts.push('contrast(1.12) saturate(1.32) sepia(0.08)');
  else if (filter === 'slumber') parts.push('saturate(0.75) brightness(1.04) sepia(0.24)');

  if (brightness !== 1) parts.push(`brightness(${brightness})`);
  if (contrast !== 1) parts.push(`contrast(${contrast})`);
  if (saturate !== 1) parts.push(`saturate(${saturate})`);
  if (warmth > 0) parts.push(`sepia(${(warmth * 0.45).toFixed(2)})`);
  if (fade > 0) parts.push(`contrast(${(1 - fade * 0.25).toFixed(2)}) brightness(${(1 + fade * 0.1).toFixed(2)})`);

  return parts.length > 0 ? parts.join(' ') : 'none';
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export function renderTextStoryCanvas(params: {
  text: string;
  gradient: StoryGradientTheme;
  fontStyle: StoryFontStyle;
}): string {
  const width = 720;
  const height = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, params.gradient.stops[0]);
  grad.addColorStop(0.55, params.gradient.stops[1]);
  grad.addColorStop(1, params.gradient.stops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle top glow vignette
  const radial = ctx.createRadialGradient(width * 0.5, height * 0.35, 40, width * 0.5, height * 0.35, 540);
  radial.addColorStop(0, 'rgba(255,255,255,0.16)');
  radial.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  const displayText = params.text.trim() || 'Share a moment';
  const fontSpec =
    params.fontStyle === 'classic'
      ? '600 54px Georgia, serif'
      : params.fontStyle === 'bold'
      ? '900 58px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      : '700 52px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  ctx.font = fontSpec;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 16;

  const lines = wrapLines(ctx, displayText, width - 110).slice(0, 10);
  const lineHeight = 68;
  const startY = height / 2 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, startY + idx * lineHeight);
  });

  return exportCanvasToBudget(canvas, 280000);
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1,
  panX = 0,
  panY = 0
): void {
  const imgRatio = img.width / img.height;
  const boxRatio = dw / dh;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
  } else {
    sh = img.width / boxRatio;
  }

  sw /= Math.max(1, zoom);
  sh /= Math.max(1, zoom);

  const maxShiftX = Math.max(0, (img.width - sw) / 2);
  const maxShiftY = Math.max(0, (img.height - sh) / 2);
  const sx = (img.width - sw) / 2 - (panX / 100) * maxShiftX;
  const sy = (img.height - sh) / 2 - (panY / 100) * maxShiftY;

  ctx.drawImage(
    img,
    Math.max(0, Math.min(img.width - sw, sx)),
    Math.max(0, Math.min(img.height - sh, sy)),
    sw,
    sh,
    dx,
    dy,
    dw,
    dh
  );
}

export async function renderLayoutCollageCanvas(
  urls: string[],
  preset: LayoutPreset
): Promise<string> {
  const width = 720;
  const height = 1280;
  const gap = 8;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  ctx.fillStyle = '#0c1014';
  ctx.fillRect(0, 0, width, height);

  const loaded = await Promise.all(urls.map((u) => (u ? loadImage(u) : Promise.resolve(null))));

  const slots =
    preset === '2-vertical'
      ? [
          { x: 0, y: 0, w: width, h: (height - gap) / 2 },
          { x: 0, y: (height + gap) / 2, w: width, h: (height - gap) / 2 },
        ]
      : [
          { x: 0, y: 0, w: (width - gap) / 2, h: (height - gap) / 2 },
          { x: (width + gap) / 2, y: 0, w: (width - gap) / 2, h: (height - gap) / 2 },
          { x: 0, y: (height + gap) / 2, w: (width - gap) / 2, h: (height - gap) / 2 },
          { x: (width + gap) / 2, y: (height + gap) / 2, w: (width - gap) / 2, h: (height - gap) / 2 },
        ];

  slots.forEach((slot, i) => {
    const img = loaded[i];
    if (img) {
      drawCover(ctx, img, slot.x, slot.y, slot.w, slot.h);
    } else {
      ctx.fillStyle = '#1b2026';
      ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    }
  });

  return exportCanvasToBudget(canvas, 320000);
}

export async function renderCroppedImageCanvas(params: {
  src: string;
  aspect: AspectChoice | '9/16';
  zoom: number;
  panX: number;
  panY: number;
  maxChars: number;
}): Promise<string> {
  const img = await loadImage(params.src);
  const ratio =
    params.aspect === '9/16'
      ? 9 / 16
      : params.aspect === '1/1'
      ? 1
      : params.aspect === '4/3'
      ? 4 / 3
      : 4 / 5;
  const width = ratio >= 1 ? 900 : ratio < 0.65 ? 720 : 800;
  const height = Math.round(width / ratio);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return params.src;

  drawCover(ctx, img, 0, 0, width, height, params.zoom, params.panX, params.panY);
  return exportCanvasToBudget(canvas, params.maxChars);
}

export function captureVideoFrame(
  video: HTMLVideoElement,
  filterCss: string,
  mirror: boolean
): string {
  const width = 720;
  const height = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');

  ctx.save();
  if (filterCss && filterCss !== 'none') {
    ctx.filter = filterCss;
  }
  if (mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }

  const vw = video.videoWidth || 720;
  const vh = video.videoHeight || 1280;
  const vr = vw / vh;
  const cr = width / height;
  let sw = vw;
  let sh = vh;
  if (vr > cr) sw = vh * cr;
  else sh = vw / cr;
  const sx = (vw - sw) / 2;
  const sy = (vh - sh) / 2;
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
  ctx.restore();

  return exportCanvasToBudget(canvas, 320000);
}

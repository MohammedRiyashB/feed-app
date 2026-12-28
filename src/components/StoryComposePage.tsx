import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import { useRouter } from '../context/RouterContext';
import { uploadMediaFile } from '../services/mediaStorage';
import { attachSongToCaption, getCachedSongBySlug, type SongTrack } from '../services/musicService';
import { detectCurrentLocationName } from '../services/locationService';
import type { PhotoFilter } from '../types/instagram';
import {
  ArrowLeftIcon,
  BookmarkIcon,
  CameraIcon,
  ChevronIcon,
  CloseIcon,
  FlashIcon,
  FlipCameraIcon,
  GalleryIcon,
  InfinityIcon,
  LayoutGridIcon,
  MapPinIcon,
  MusicNoteIcon,
  SettingsGearIcon,
  StarIcon,
} from './Icons';
import { MusicPickerModal } from './MusicPickerModal';
import { SongPill } from './SongPill';

interface StoryEffectPreset {
  id: string;
  label: string;
  badge?: string;
  cssFilter: string;
  firestoreFilter: PhotoFilter;
  swatch: string;
}

const SAVED_EFFECTS_KEY = 'feed_saved_story_effects_v1';

const STORY_EFFECTS: StoryEffectPreset[] = [
  {
    id: 'normal',
    label: 'Normal',
    cssFilter: 'none',
    firestoreFilter: 'normal',
    swatch: 'transparent',
  },
  {
    id: 'crisp4k',
    label: '4K Ultra Crisp',
    badge: '4K',
    cssFilter: 'contrast(1.16) saturate(1.14) brightness(1.03)',
    firestoreFilter: 'clarendon',
    swatch: 'linear-gradient(135deg, #1e1b18 0%, #f59e0b 52%, #111827 100%)',
  },
  {
    id: 'prism',
    label: 'Prism Glow',
    cssFilter: 'contrast(1.12) saturate(1.38) hue-rotate(10deg) brightness(1.06)',
    firestoreFilter: 'juno',
    swatch: 'conic-gradient(from 140deg, #6366f1, #ec4899, #22d3ee, #8b5cf6, #6366f1)',
  },
  {
    id: 'golden',
    label: 'Golden Hour',
    cssFilter: 'sepia(0.28) saturate(1.3) brightness(1.07) contrast(1.04)',
    firestoreFilter: 'reyes',
    swatch: 'radial-gradient(circle at 30% 25%, #fde68a, #f97316 58%, #7c2d12)',
  },
  {
    id: 'noir',
    label: 'Studio Mono',
    cssFilter: 'grayscale(1) contrast(1.22) brightness(1.05)',
    firestoreFilter: 'moon',
    swatch: 'radial-gradient(circle at 50% 45%, #f8fafc 0%, #64748b 52%, #09090b 100%)',
  },
  {
    id: 'mist',
    label: 'Cool Mist',
    cssFilter: 'contrast(1.02) brightness(1.08) hue-rotate(-14deg) saturate(0.9)',
    firestoreFilter: 'gingham',
    swatch: 'linear-gradient(145deg, #bae6fd 0%, #818cf8 60%, #1e293b 100%)',
  },
  {
    id: 'fade',
    label: 'Soft Air',
    cssFilter: 'contrast(0.92) brightness(1.1) saturate(1.16)',
    firestoreFilter: 'lark',
    swatch: 'radial-gradient(circle at 35% 30%, #fbcfe8, #c4b5fd 55%, #38bdf8)',
  },
  {
    id: 'dream',
    label: 'Warm Dream',
    cssFilter: 'sepia(0.2) brightness(1.05) saturate(0.84) contrast(1.03)',
    firestoreFilter: 'slumber',
    swatch: 'linear-gradient(160deg, #fed7aa 0%, #fda4af 50%, #4c1d95 100%)',
  },
  {
    id: 'cyber',
    label: 'Cyber Night',
    cssFilter: 'contrast(1.26) saturate(1.52) hue-rotate(-18deg) brightness(0.98)',
    firestoreFilter: 'clarendon',
    swatch: 'radial-gradient(circle at 40% 30%, #38bdf8, #3b82f6 42%, #0f172a 85%)',
  },
  {
    id: 'velvet',
    label: 'Velvet Film',
    cssFilter: 'contrast(1.14) saturate(0.76) brightness(0.96) sepia(0.18)',
    firestoreFilter: 'slumber',
    swatch: 'linear-gradient(135deg, #d6d3d1 0%, #78716c 48%, #1c1917 100%)',
  },
];

function loadSavedEffects(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_EFFECTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function saveEffectsList(ids: string[]) {
  try {
    window.localStorage.setItem(SAVED_EFFECTS_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

async function bakeStoryImage(
  source: string,
  cssFilter: string,
  overlayText: string,
  mirror: boolean
): Promise<File | null> {
  if (!source) return null;
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(source)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      try {
        const targetW = Math.min(1080, img.naturalWidth || 1080);
        const targetH = Math.round((img.naturalHeight || 1920) * (targetW / (img.naturalWidth || 1080)));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.save();
        if (cssFilter && cssFilter !== 'none') {
          ctx.filter = cssFilter;
        }
        if (mirror) {
          ctx.translate(targetW, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        ctx.restore();

        // Bake Aa floating story text cleanly onto image if set
        const cleanText = overlayText.trim();
        if (cleanText) {
          ctx.save();
          const fontSize = Math.max(28, Math.round(targetW * 0.056));
          ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const lines = cleanText.split('\n').slice(0, 4);
          const lineH = fontSize * 1.25;
          const startY = targetH * 0.48 - ((lines.length - 1) * lineH) / 2;
          lines.forEach((line, idx) => {
            const y = startY + idx * lineH;
            const metrics = ctx.measureText(line);
            const padX = fontSize * 0.52;
            const padY = fontSize * 0.24;
            const rx = targetW / 2 - metrics.width / 2 - padX;
            const ry = y - fontSize / 2 - padY;
            const rw = metrics.width + padX * 2;
            const rh = fontSize + padY * 2;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
            ctx.beginPath();
            ctx.roundRect(rx, ry, rw, rh, 18);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.fillText(line, targetW / 2, y);
          });
          ctx.restore();
        }

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(null);
              return;
            }
            resolve(new File([blob], `story-${Date.now()}.jpg`, { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.9
        );
      } catch {
        // Canvas tainted by CORS or unsupported context -> caller uploads raw photo with filter fallback
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = source;
  });
}

/** Instagram-inspired standalone Story Camera & Effects Composer (/compose/story). */
export const StoryComposePage: React.FC<{ initialSongSlug?: string; initialLocation?: string }> = ({
  initialSongSlug,
  initialLocation,
}) => {
  const { currentUser, createStory, showToast } = useInstagram();
  const { navigate, goBack } = useRouter();

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [camReady, setCamReady] = useState(false);
  const [camError, setCamError] = useState('');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [zoomCap, setZoomCap] = useState({ min: 1, max: 5, step: 0.1, hw: false, hwMin: 1, hwMax: 1 });
  const [zoomSliderOpen, setZoomSliderOpen] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [flashPulse, setFlashPulse] = useState(false);
  const [gridOn, setGridOn] = useState(false);
  const [boomerangOn, setBoomerangOn] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saveCopy, setSaveCopy] = useState(false);
  const [mirrorFront, setMirrorFront] = useState(true);

  const [effectIdx, setEffectIdx] = useState(0);
  const [savedEffects, setSavedEffects] = useState<string[]>(() => loadSavedEffects());
  const [showArc, setShowArc] = useState(false);

  const [capturedRaw, setCapturedRaw] = useState<string>('');
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [isSelfieCapture, setIsSelfieCapture] = useState(false);
  const [overlayText, setOverlayText] = useState('');
  const [textOpen, setTextOpen] = useState(false);
  const [location, setLocation] = useState(initialLocation ?? '');
  const [selectedSong, setSelectedSong] = useState<SongTrack | null>(() =>
    initialSongSlug ? getCachedSongBySlug(initialSongSlug) : null
  );
  const [storyDurationMs, setStoryDurationMs] = useState<5000 | 10000 | 15000 | 30000>(5000);
  const [isCloseFriends, setIsCloseFriends] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [posting, setPosting] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const hwZoomBoundsRef = useRef<{ min: number; max: number; hw: boolean }>({ min: 1, max: 1, hw: false });
  const appliedHwZoomRef = useRef<number>(1);
  const zoomLevelRef = useRef<number>(1);
  const zoomCapRef = useRef(zoomCap);
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const camFallbackRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);
  const arcTimerRef = useRef<number | null>(null);
  const filterStripRef = useRef<HTMLDivElement>(null);
  const effectBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    zoomLevelRef.current = zoomLevel;
  }, [zoomLevel]);

  useEffect(() => {
    zoomCapRef.current = zoomCap;
  }, [zoomCap]);

  const activeEffect = STORY_EFFECTS[effectIdx] ?? STORY_EFFECTS[0];
  const isEffectSaved = savedEffects.includes(activeEffect.id);
  const inReview = Boolean(capturedRaw);

  const applyCameraZoom = useCallback((rawNext: number) => {
    const cap = zoomCapRef.current;
    const clamped = Math.round(Math.min(cap.max, Math.max(cap.min, rawNext)) * 100) / 100;
    zoomLevelRef.current = clamped;
    setZoomLevel(clamped);

    const hwBounds = hwZoomBoundsRef.current;
    const vTrack = streamRef.current?.getVideoTracks?.()[0];
    if (hwBounds.hw && vTrack && 'applyConstraints' in vTrack) {
      const targetHw = Math.min(hwBounds.max, Math.max(hwBounds.min, clamped));
      if (Math.abs(targetHw - appliedHwZoomRef.current) >= 0.04) {
        appliedHwZoomRef.current = targetHw;
        void vTrack
          .applyConstraints({
            advanced: [{ zoom: targetHw } as MediaTrackConstraintSet],
          })
          .catch(() => {
            // Fall back smoothly to digital scale preview
          });
      }
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    hwZoomBoundsRef.current = { min: 1, max: 1, hw: false };
    appliedHwZoomRef.current = 1;
    setCamReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera preview unavailable on this device. Choose a photo from Gallery.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1080 },
          height: { ideal: 1920 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCamError('');

      // Read hardware optical/sensor zoom capabilities when supported
      const vTrack = stream.getVideoTracks()[0];
      const caps = (vTrack?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
        zoom?: { min?: number; max?: number; step?: number };
      };
      if (caps.zoom && typeof caps.zoom.max === 'number' && caps.zoom.max > (caps.zoom.min ?? 1)) {
        const hwMin = Math.max(0.5, caps.zoom.min ?? 1);
        const hwMax = Math.max(hwMin + 0.25, caps.zoom.max);
        const nextCap = {
          min: hwMin,
          max: Math.max(hwMax, 5),
          step: Math.max(0.05, caps.zoom.step ?? 0.1),
          hw: true,
          hwMin,
          hwMax,
        };
        hwZoomBoundsRef.current = { min: hwMin, max: hwMax, hw: true };
        appliedHwZoomRef.current = Math.min(hwMax, Math.max(hwMin, 1));
        zoomCapRef.current = nextCap;
        setZoomCap(nextCap);
        setZoomLevel(appliedHwZoomRef.current);
      } else {
        const nextCap = { min: 1, max: 5, step: 0.1, hw: false, hwMin: 1, hwMax: 1 };
        hwZoomBoundsRef.current = { min: 1, max: 1, hw: false };
        appliedHwZoomRef.current = 1;
        zoomCapRef.current = nextCap;
        setZoomCap(nextCap);
        setZoomLevel(1);
      }
      setZoomSliderOpen(false);

      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        await v.play().catch(() => {});
      }
      setCamReady(true);
    } catch {
      setCamError('Tap Gallery or open your device camera to create a story.');
    }
  }, [facingMode, stopCamera]);

  useEffect(() => {
    if (!inReview) {
      void startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [inReview, startCamera, stopCamera]);

  // Smooth two-finger pinch-to-zoom (non-passive so browser never scrolls while zooming)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || inReview || !camReady) return;
    const dist = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchRef.current = {
          startDist: Math.max(12, dist(e.touches[0], e.touches[1])),
          startZoom: zoomLevelRef.current,
        };
      }
    };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const scale = dist(e.touches[0], e.touches[1]) / pinchRef.current.startDist;
        applyCameraZoom(pinchRef.current.startZoom * scale);
      }
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinchRef.current = null;
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [inReview, camReady, applyCameraZoom]);

  useEffect(() => {
    return () => {
      if (arcTimerRef.current) window.clearTimeout(arcTimerRef.current);
      if (capturedRaw.startsWith('blob:')) {
        URL.revokeObjectURL(capturedRaw);
      }
    };
  }, [capturedRaw]);

  const toggleFlash = async () => {
    const next = !flashOn;
    setFlashOn(next);
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (track && 'applyConstraints' in track) {
      try {
        await track.applyConstraints({
          advanced: [{ torch: next } as MediaTrackConstraintSet],
        });
      } catch {
        // Fallback screen-flash overlay handled on capture
      }
    }
  };

  const flashArcBriefly = () => {
    setShowArc(true);
    if (arcTimerRef.current) window.clearTimeout(arcTimerRef.current);
    arcTimerRef.current = window.setTimeout(() => setShowArc(false), 1800);
  };

  const selectEffect = (idx: number) => {
    setEffectIdx(idx);
    flashArcBriefly();
    const btn = effectBtnRefs.current[idx];
    if (btn) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const toggleSaveEffect = () => {
    const id = activeEffect.id;
    setSavedEffects((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveEffectsList(next);
      return next;
    });
    showToast(isEffectSaved ? 'Effect removed from saved' : `Saved "${activeEffect.label}"`);
  };

  const digitalZoomFactor = useMemo(() => {
    if (inReview) return 1;
    if (!zoomCap.hw) return Math.max(1, zoomLevel);
    const hwApplied = Math.min(zoomCap.hwMax, Math.max(zoomCap.hwMin, zoomLevel));
    return Math.max(1, zoomLevel / Math.max(0.5, hwApplied));
  }, [inReview, zoomCap.hw, zoomCap.hwMax, zoomCap.hwMin, zoomLevel]);

  const captureFromCamera = () => {
    const v = videoRef.current;
    if (!v || !camReady || !v.videoWidth) {
      fileRef.current?.click();
      return;
    }
    if (flashOn) {
      setFlashPulse(true);
      window.setTimeout(() => setFlashPulse(false), 220);
    }
    const vw = v.videoWidth;
    const vh = v.videoHeight;
    const cropFactor = Math.max(1, digitalZoomFactor);
    const srcW = vw / cropFactor;
    const srcH = vh / cropFactor;
    const sx = (vw - srcW) / 2;
    const sy = (vh - srcH) / 2;

    const canvas = document.createElement('canvas');
    canvas.width = vw;
    canvas.height = vh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const mirror = facingMode === 'user' && mirrorFront;
    if (mirror) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, sx, sy, srcW, srcH, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setCapturedRaw(dataUrl);
    setCapturedFile(null);
    setIsSelfieCapture(false); // already mirrored onto raw dataUrl
  };

  const pickGalleryFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (capturedRaw.startsWith('blob:')) URL.revokeObjectURL(capturedRaw);
    setCapturedRaw(URL.createObjectURL(file));
    setCapturedFile(file);
    setIsSelfieCapture(false);
  };

  const handleRetake = () => {
    if (capturedRaw.startsWith('blob:')) URL.revokeObjectURL(capturedRaw);
    setCapturedRaw('');
    setCapturedFile(null);
    setZoomLevel(hwZoomBoundsRef.current.hw ? Math.max(hwZoomBoundsRef.current.min, 1) : 1);
    setZoomSliderOpen(false);
  };

  const handleDetectLocation = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const geo = await detectCurrentLocationName();
      setLocation(geo.displayName);
      showToast(`Location set: ${geo.displayName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not detect location.');
    } finally {
      setLocating(false);
    }
  };

  const handleShare = async () => {
    if (!capturedRaw || posting) return;
    setPosting(true);
    try {
      let fileToUpload = capturedFile;
      const needsBake = activeEffect.cssFilter !== 'none' || Boolean(overlayText.trim());
      if (needsBake || !fileToUpload) {
        const baked = await bakeStoryImage(
          capturedRaw,
          activeEffect.cssFilter,
          overlayText,
          isSelfieCapture && mirrorFront
        );
        if (baked) {
          fileToUpload = baked;
        }
      }
      if (!fileToUpload) {
        const resp = await fetch(capturedRaw);
        const blob = await resp.blob();
        fileToUpload = new File([blob], `story-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' });
      }

      if (saveCopy) {
        try {
          const dl = URL.createObjectURL(fileToUpload);
          const a = document.createElement('a');
          a.href = dl;
          a.download = `feed-story-${Date.now()}.jpg`;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(dl), 1500);
        } catch {
          // ignore download errors
        }
      }

      const uploaded = await uploadMediaFile(fileToUpload, 'story');
      const stickerParts = [];
      if (location.trim()) stickerParts.push(`📍 ${location.trim().slice(0, 72)}`);
      else if (boomerangOn) stickerParts.push('∞ Loop');

      const capRaw = needsBake ? '' : overlayText.trim();
      await createStory({
        mediaSrc: uploaded.url,
        caption: attachSongToCaption(capRaw, selectedSong, 300),
        stickerText: stickerParts.join(' '),
        filter: activeEffect.firestoreFilter,
        isCloseFriends,
        durationMs: storyDurationMs,
      });
      navigate('/');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not share story.');
    } finally {
      setPosting(false);
    }
  };

  const arcDots = useMemo(() => {
    const count = 9;
    const mid = (count - 1) / 2;
    return Array.from({ length: count }, (_, i) => {
      const dist = Math.abs(i - mid) / mid; // 0 center -> 1 outer
      const offsetY = Math.round((1 - dist * dist) * 18); // smooth curved parabola
      const size = Math.max(3, Math.round((1 - dist * 0.65) * 8));
      const opacity = Math.max(0.32, 1 - dist * 0.62);
      return { i, offsetY, size, opacity };
    });
  }, []);

  const zoomPresets = useMemo(() => {
    const base = zoomCap.min < 0.9 ? [0.5, 1, 2, 3, 5] : [1, 2, 3, 5];
    const filtered = base.filter((p) => p >= zoomCap.min - 0.05 && p <= zoomCap.max + 0.05);
    return filtered.length >= 2 ? filtered : [1, 2, 3, 5];
  }, [zoomCap.min, zoomCap.max]);

  const previewFilterStyle = useMemo<React.CSSProperties>(() => {
    const transforms: string[] = [];
    if (!inReview && facingMode === 'user' && mirrorFront) {
      transforms.push('scaleX(-1)');
    }
    if (!inReview && digitalZoomFactor > 1.001) {
      transforms.push(`scale(${digitalZoomFactor.toFixed(3)})`);
    }
    return {
      filter: activeEffect.cssFilter,
      transform: transforms.length ? transforms.join(' ') : undefined,
      transformOrigin: 'center center',
    };
  }, [activeEffect.cssFilter, inReview, facingMode, mirrorFront, digitalZoomFactor]);

  return (
    <div className="sc-shell" data-no-swipe="true">
      {/* Main Rounded Camera / Story Preview Viewport */}
      <div ref={viewportRef} className={`sc-viewport ${boomerangOn ? 'is-loop-preview' : ''}`}>
        {inReview ? (
          <img
            src={capturedRaw}
            alt="Story preview"
            className="sc-media"
            style={previewFilterStyle}
            draggable={false}
          />
        ) : (
          <>
            <video
              ref={videoRef}
              className="sc-media"
              playsInline
              muted
              autoPlay
              style={{
                ...previewFilterStyle,
                display: camReady ? 'block' : 'none',
              }}
            />
            {!camReady && (
              <div className="sc-fallback-bg" style={{ filter: activeEffect.cssFilter }}>
                <div className="sc-fallback-glow" />
                <div className="sc-fallback-card">
                  <CameraIcon size={34} />
                  <strong>{camError ? 'Camera off' : 'Opening camera…'}</strong>
                  <p>{camError || 'Allow camera access or pick a photo from your Gallery.'}</p>
                  <div className="sc-fallback-btns">
                    <button type="button" onClick={() => fileRef.current?.click()}>
                      <GalleryIcon size={16} />
                      <span>Gallery</span>
                    </button>
                    <button type="button" onClick={() => camFallbackRef.current?.click()}>
                      <CameraIcon size={16} />
                      <span>Camera</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Rule-of-thirds / Layout grid overlay */}
        {gridOn && (
          <div className="sc-grid-overlay" aria-hidden="true">
            <span className="sc-grid-v sc-grid-v1" />
            <span className="sc-grid-v sc-grid-v2" />
            <span className="sc-grid-h sc-grid-h1" />
            <span className="sc-grid-h sc-grid-h2" />
          </div>
        )}

        {/* Screen-flash white pulse fallback */}
        {flashPulse && <div className="sc-flash-pulse" aria-hidden="true" />}

        <div className="sc-top-scrim" aria-hidden="true" />
        <div className="sc-bot-scrim" aria-hidden="true" />

        {/* Top Bar: Close / Back | Flash | Settings Gear */}
        <header className="sc-top-bar">
          <button
            type="button"
            className="sc-top-icon"
            aria-label={inReview ? 'Retake photo' : 'Close story camera'}
            onClick={() => (inReview ? handleRetake() : goBack('/'))}
          >
            {inReview ? <ArrowLeftIcon size={24} /> : <CloseIcon size={26} />}
          </button>

          {!inReview ? (
            <button
              type="button"
              className={`sc-top-icon ${flashOn ? 'is-active' : ''}`}
              aria-label={flashOn ? 'Turn flash off' : 'Turn flash on'}
              onClick={() => void toggleFlash()}
            >
              <FlashIcon off={!flashOn} size={24} />
            </button>
          ) : (
            <div className="sc-top-chips">
              {boomerangOn && <span className="sc-mini-pill">∞ Loop</span>}
              {isCloseFriends && <span className="sc-mini-pill is-green">★ Close</span>}
            </div>
          )}

          <button
            type="button"
            className="sc-top-icon"
            aria-label="Story camera settings"
            onClick={() => setSettingsOpen(true)}
          >
            <SettingsGearIcon size={24} />
          </button>
        </header>

        {/* Left Vertical Tool Rail (Aa | ∞ | Layout | ⌄ expand Music/Location) */}
        <div className="sc-left-rail">
          <button
            type="button"
            className={`sc-rail-btn ${textOpen || overlayText.trim() ? 'is-active' : ''}`}
            aria-label="Add text overlay"
            onClick={() => {
              setTextOpen((v) => {
                const next = !v;
                if (next) window.setTimeout(() => textInputRef.current?.focus(), 60);
                return next;
              });
            }}
          >
            <span className="sc-rail-aa">Aa</span>
          </button>

          <button
            type="button"
            className={`sc-rail-btn ${boomerangOn ? 'is-active' : ''}`}
            aria-label="Toggle loop mode"
            onClick={() => {
              setBoomerangOn((v) => !v);
              showToast(!boomerangOn ? 'Loop mode on' : 'Loop mode off');
            }}
          >
            <InfinityIcon size={25} />
          </button>

          <button
            type="button"
            className={`sc-rail-btn ${gridOn ? 'is-active' : ''}`}
            aria-label="Toggle layout grid"
            onClick={() => setGridOn((v) => !v)}
          >
            <LayoutGridIcon size={23} />
          </button>

          <button
            type="button"
            className={`sc-rail-btn ${toolsExpanded ? 'is-rotated' : ''}`}
            aria-label={toolsExpanded ? 'Hide extra tools' : 'Show music and location tools'}
            onClick={() => setToolsExpanded((v) => !v)}
          >
            <ChevronIcon dir="down" size={22} />
          </button>

          {toolsExpanded && (
            <div className="sc-rail-extra">
              <button
                type="button"
                className={`sc-rail-btn ${selectedSong ? 'is-active' : ''}`}
                aria-label="Add music"
                onClick={() => setMusicOpen(true)}
              >
                <MusicNoteIcon size={21} />
              </button>
              <button
                type="button"
                className={`sc-rail-btn ${location ? 'is-active' : ''}`}
                disabled={locating}
                aria-label="Add location"
                onClick={() => void handleDetectLocation()}
              >
                <MapPinIcon size={21} />
              </button>
              <button
                type="button"
                className={`sc-rail-btn ${isCloseFriends ? 'is-green' : ''}`}
                aria-label="Close Friends only"
                onClick={() => setIsCloseFriends((v) => !v)}
              >
                <StarIcon size={21} filled={isCloseFriends} />
              </button>
            </div>
          )}
        </div>

        {/* Floating Music & Location Badges on Stage */}
        {selectedSong && (
          <div className="sc-song-badge">
            <SongPill song={selectedSong} onRemove={() => setSelectedSong(null)} />
          </div>
        )}
        {location && (
          <button
            type="button"
            className="sc-loc-badge"
            onClick={() => setLocation('')}
            title="Tap to remove location"
          >
            <MapPinIcon size={13} />
            <span>{location}</span>
            <CloseIcon size={11} />
          </button>
        )}

        {/* Editable / Rendered Floating Aa Text Sticker */}
        {textOpen ? (
          <div className="sc-text-editor-wrap" onClick={() => setTextOpen(false)}>
            <textarea
              ref={textInputRef}
              className="sc-text-editor"
              rows={2}
              maxLength={120}
              placeholder="Type something…"
              value={overlayText}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setOverlayText(e.target.value)}
            />
            <button
              type="button"
              className="sc-text-done"
              onClick={(e) => {
                e.stopPropagation();
                setTextOpen(false);
              }}
            >
              Done
            </button>
          </div>
        ) : (
          overlayText.trim() && (
            <button
              type="button"
              className="sc-text-sticker"
              onClick={() => {
                setTextOpen(true);
                window.setTimeout(() => textInputRef.current?.focus(), 60);
              }}
            >
              {overlayText.trim()}
            </button>
          )
        )}

        {/* Curved Arc Dots Indicator (matches reference screenshot 2) */}
        {showArc && effectIdx > 0 && (
          <div className="sc-arc-dots" aria-hidden="true">
            {arcDots.map((d) => (
              <span
                key={d.i}
                style={{
                  width: d.size,
                  height: d.size,
                  opacity: d.opacity,
                  transform: `translateY(${d.offsetY}px)`,
                }}
              />
            ))}
          </div>
        )}

        {/* Compact Hardware + Digital Zoom HUD */}
        {!inReview && camReady && (
          <div className="sc-zoom-hud" data-no-swipe="true" onClick={(e) => e.stopPropagation()}>
            {zoomSliderOpen && (
              <div className="sc-zoom-slider-wrap">
                <input
                  type="range"
                  className="sc-zoom-slider"
                  min={zoomCap.min}
                  max={zoomCap.max}
                  step={zoomCap.step}
                  value={zoomLevel}
                  aria-label="Camera zoom level"
                  onChange={(e) => applyCameraZoom(Number(e.target.value))}
                />
                <span className="sc-zoom-slider-val">{zoomLevel.toFixed(1)}×</span>
              </div>
            )}
            <div className="sc-zoom-pills" role="group" aria-label="Zoom presets">
              {zoomPresets.map((preset) => {
                const isActive = Math.abs(zoomLevel - preset) < 0.16;
                const display =
                  isActive && Math.abs(zoomLevel - preset) >= 0.08
                    ? `${zoomLevel.toFixed(1)}×`
                    : `${preset}×`;
                return (
                  <button
                    key={preset}
                    type="button"
                    className={`sc-zoom-pill ${isActive ? 'is-active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => {
                      if (isActive) {
                        setZoomSliderOpen((v) => !v);
                      } else {
                        applyCameraZoom(preset);
                      }
                    }}
                  >
                    {display}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom Shutter + Effect Filter Carousel inside Viewport */}
        <div className="sc-shutter-zone" data-no-swipe="true">
          <div ref={filterStripRef} className="sc-filter-strip no-scrollbar" data-no-swipe="true">
            {STORY_EFFECTS.map((fx, idx) => {
              const isSelected = idx === effectIdx;
              const isNormal = fx.id === 'normal';
              return (
                <button
                  key={fx.id}
                  ref={(el) => {
                    effectBtnRefs.current[idx] = el;
                  }}
                  type="button"
                  className={`sc-fx-btn ${isSelected ? 'is-selected' : ''} ${isNormal ? 'is-shutter' : ''}`}
                  aria-label={isSelected ? (inReview ? fx.label : `Capture with ${fx.label}`) : `Select ${fx.label} filter`}
                  onClick={() => {
                    if (isSelected && !inReview) {
                      captureFromCamera();
                    } else {
                      selectEffect(idx);
                    }
                  }}
                >
                  {isNormal ? (
                    <span className="sc-shutter-core" />
                  ) : (
                    <span
                      className="sc-fx-orb"
                      style={{
                        background: inReview ? '#111' : fx.swatch,
                      }}
                    >
                      {inReview ? (
                        <img
                          src={capturedRaw}
                          alt=""
                          style={{ filter: fx.cssFilter }}
                          draggable={false}
                        />
                      ) : fx.badge ? (
                        <span className="sc-fx-badge">{fx.badge}</span>
                      ) : null}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Dock: Gallery Square | Mode Strip (or Active Effect Chip / Share Action) | Flip Camera */}
      <footer className="sc-bottom-bar">
        <button
          type="button"
          className="sc-gallery-thumb"
          aria-label="Open photo gallery"
          onClick={() => fileRef.current?.click()}
        >
          <img src={capturedRaw || currentUser.avatar} alt="" draggable={false} />
        </button>

        {inReview ? (
          <div className="sc-review-actions">
            <button
              type="button"
              className={`sc-aud-chip ${isCloseFriends ? 'is-green' : ''}`}
              onClick={() => setIsCloseFriends((v) => !v)}
            >
              <StarIcon size={13} filled={isCloseFriends} />
              <span>{isCloseFriends ? 'Close Friends' : 'Your story'}</span>
            </button>
            <button
              type="button"
              className="sc-share-pill"
              disabled={posting}
              onClick={() => void handleShare()}
            >
              {posting ? 'Sharing…' : 'Share story'}
            </button>
          </div>
        ) : effectIdx > 0 ? (
          <div className="sc-effect-pill">
            <button
              type="button"
              aria-label={isEffectSaved ? 'Unsave effect' : 'Save effect'}
              onClick={toggleSaveEffect}
            >
              <BookmarkIcon active={isEffectSaved} size={17} />
            </button>
            <span className="sc-effect-pill-name">{activeEffect.label}</span>
            <button
              type="button"
              aria-label="Clear filter"
              onClick={() => selectEffect(0)}
            >
              <CloseIcon size={15} />
            </button>
          </div>
        ) : (
          <div className="sc-mode-strip" role="tablist" aria-label="Create mode">
            <button
              type="button"
              role="tab"
              aria-selected={false}
              className="sc-mode-btn"
              onClick={() => navigate('/create')}
            >
              POST
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={true}
              className="sc-mode-btn is-active"
            >
              STORY
            </button>
          </div>
        )}

        <button
          type="button"
          className="sc-flip-btn"
          aria-label={inReview ? 'Add music' : 'Flip camera'}
          onClick={() => {
            if (inReview) {
              setMusicOpen(true);
            } else {
              setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'));
            }
          }}
        >
          {inReview ? <MusicNoteIcon size={22} /> : <FlipCameraIcon size={24} />}
        </button>
      </footer>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={pickGalleryFile}
      />
      <input
        ref={camFallbackRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={pickGalleryFile}
      />

      {/* Camera Settings Sheet */}
      {settingsOpen && (
        <div
          className="rb-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Story camera settings"
          onClick={() => setSettingsOpen(false)}
        >
          <div className="nf-opt-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="rb-sheet-handle" />
            <h3>Story Controls</h3>
            <div className="nf-opt-card">
              <div className="sc-duration-control">
                <span>Photo story duration</span>
                <div className="sc-duration-options" role="group" aria-label="Photo story duration">
                  {([5000, 10000, 15000, 30000] as const).map((duration) => (
                    <button
                      key={duration}
                      type="button"
                      className={storyDurationMs === duration ? 'is-active' : ''}
                      aria-pressed={storyDurationMs === duration}
                      onClick={() => setStoryDurationMs(duration)}
                    >
                      {duration / 1000}s
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="nf-opt-toggle-row"
                onClick={() => setIsCloseFriends((v) => !v)}
              >
                <span>Share with Close Friends only</span>
                <span className={`nf-switch ${isCloseFriends ? 'is-on' : ''}`} />
              </button>
              <button
                type="button"
                className="nf-opt-toggle-row"
                onClick={() => setMirrorFront((v) => !v)}
              >
                <span>Mirror front camera</span>
                <span className={`nf-switch ${mirrorFront ? 'is-on' : ''}`} />
              </button>
              <button
                type="button"
                className="nf-opt-toggle-row"
                onClick={() => setSaveCopy((v) => !v)}
              >
                <span>Save a copy to device</span>
                <span className={`nf-switch ${saveCopy ? 'is-on' : ''}`} />
              </button>
            </div>
            <button type="button" className="nf-done-btn" onClick={() => setSettingsOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}

      <MusicPickerModal
        open={musicOpen}
        onClose={() => setMusicOpen(false)}
        onSelect={setSelectedSong}
      />
    </div>
  );
};

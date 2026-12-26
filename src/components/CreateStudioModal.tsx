import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInstagram } from '../context/InstagramContext';
import {
  buildFilterCss,
  captureVideoFrame,
  deleteDraft,
  loadDrafts,
  renderCroppedImageCanvas,
  renderLayoutCollageCanvas,
  renderTextStoryCanvas,
  saveDraft,
  STORY_GRADIENTS,
  type CreateDraft,
  type LayoutPreset,
  type StoryFontStyle,
} from '../services/createStudioHelpers';
import { isUploadThingConfigured, uploadMediaFile } from '../services/mediaStorage';
import type { AspectChoice, PhotoFilter, ReelMotionTheme } from '../types/instagram';
import {
  AspectCropIcon,
  CameraIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  DraftsIcon,
  FlashIcon,
  FlipCameraIcon,
  GalleryIcon,
  InfinityIcon,
  LayoutGridIcon,
  MultiSelectIcon,
  PlayIcon,
  PlusIcon,
  SettingsGearIcon,
  TemplatesIcon,
  TrashIcon,
  UploadCloudIcon,
} from './Icons';

interface SessionAsset {
  id: string;
  url: string;
  isVideo: boolean;
  name: string;
  provider: 'uploadthing' | 'firestore-inline' | 'canvas';
}

const FILTERS: { id: PhotoFilter; label: string }[] = [
  { id: 'normal', label: 'Original' },
  { id: 'clarendon', label: 'Clarendon' },
  { id: 'gingham', label: 'Gingham' },
  { id: 'moon', label: 'Moon' },
  { id: 'lark', label: 'Lark' },
  { id: 'reyes', label: 'Reyes' },
  { id: 'juno', label: 'Juno' },
  { id: 'slumber', label: 'Slumber' },
];

const REEL_THEMES: { id: ReelMotionTheme; label: string }[] = [
  { id: 'tokyo-rain', label: 'Rain Shimmer' },
  { id: 'coastal-swell', label: 'Mist Drift' },
  { id: 'synth-pulse', label: 'Pulse Wave' },
  { id: 'matcha-steam', label: 'Sunlit Dust' },
];

const REEL_TEMPLATES: {
  id: string;
  title: string;
  subtitle: string;
  theme: ReelMotionTheme;
  filter: PhotoFilter;
  captionStarter: string;
}[] = [
  {
    id: 'daily-vlog',
    title: 'Daily Check-In',
    subtitle: 'Sunlit Dust · Warm everyday reel',
    theme: 'matcha-steam',
    filter: 'lark',
    captionStarter: 'Little moments from today #daily #moments',
  },
  {
    id: 'night-city',
    title: 'Night Drive',
    subtitle: 'Rain Shimmer · Moody contrast cut',
    theme: 'tokyo-rain',
    filter: 'clarendon',
    captionStarter: 'After-hours energy #night #city',
  },
  {
    id: 'weekend-dump',
    title: 'Weekend Recap',
    subtitle: 'Mist Drift · Calm cinematic feel',
    theme: 'coastal-swell',
    filter: 'gingham',
    captionStarter: 'Weekend rewind #weekend #friends',
  },
  {
    id: 'pulse-edit',
    title: 'Beat Drop',
    subtitle: 'Pulse Wave · Bold vivid look',
    theme: 'synth-pulse',
    filter: 'juno',
    captionStarter: 'Turning the volume up #music #reels',
  },
];

const QUICK_TAGS = ['#photography', '#minimal', '#daily', '#friends', '#moments'];
const STORY_FILTER_CYCLE: PhotoFilter[] = ['normal', 'clarendon', 'gingham', 'moon', 'lark', 'juno'];
const ASPECT_CYCLE: AspectChoice[] = ['1/1', '4/5', '4/3'];

type StoryTool = 'camera' | 'create' | 'boomerang' | 'layout';
type MediaFilter = 'all' | 'photos' | 'videos';

export const CreateStudioModal: React.FC<{ initialMode?: 'post' | 'story' | 'reel' }> = ({
  initialMode = 'post',
}) => {
  const { currentUser, createPost, createStory, setModal, showToast } = useInstagram();

  const [mode, setMode] = useState<'post' | 'story' | 'reel'>(initialMode);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Session gallery (strictly real media uploaded or captured by the user — zero dummy assets)
  const [sessionMedia, setSessionMedia] = useState<SessionAsset[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [multiSelect, setMultiSelect] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  const [recentsMenuOpen, setRecentsMenuOpen] = useState(false);

  // Upload & Drag state
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Crop & Zoom (Post preview)
  const [aspect, setAspect] = useState<AspectChoice>('4/5');
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [showGrid, setShowGrid] = useState(false);
  const dragOriginRef = useRef<{ x: number; y: number; startPanX: number; startPanY: number } | null>(null);

  // Story Camera / Create / Boomerang / Layout
  const [storyTool, setStoryTool] = useState<StoryTool>('camera');
  const [storyToolsExpanded, setStoryToolsExpanded] = useState(true);
  const [cameraFacing, setCameraFacing] = useState<'environment' | 'user'>('environment');
  const [cameraState, setCameraState] = useState<'idle' | 'active' | 'unavailable'>('idle');
  const [flashOn, setFlashOn] = useState(false);
  const [screenFlashing, setScreenFlashing] = useState(false);
  const [boomerangPreview, setBoomerangPreview] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storyText, setStoryText] = useState('');
  const [storyGradientIdx, setStoryGradientIdx] = useState(0);
  const [storyFontStyle, setStoryFontStyle] = useState<StoryFontStyle>('modern');
  const [layoutPreset, setLayoutPreset] = useState<LayoutPreset>('2-vertical');
  const [layoutSlots, setLayoutSlots] = useState<(string | null)[]>([null, null, null, null]);
  const [activeLayoutSlotIdx, setActiveLayoutSlotIdx] = useState<number | null>(null);

  // Reel Drawers
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [drafts, setDrafts] = useState<CreateDraft[]>(() => loadDrafts());

  // Edit & Share state
  const [filter, setFilter] = useState<PhotoFilter>('normal');
  const [brightness, setBrightness] = useState(1);
  const [contrast, setContrast] = useState(1);
  const [saturate, setSaturate] = useState(1);
  const [warmth, setWarmth] = useState(0);
  const [fade, setFade] = useState(0);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('Photography');
  const [stickerText, setStickerText] = useState('');
  const [isCloseFriends, setIsCloseFriends] = useState(false);
  const [commentsDisabled, setCommentsDisabled] = useState(false);
  const [reelTheme, setReelTheme] = useState<ReelMotionTheme>('tokyo-rain');
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraCaptureInputRef = useRef<HTMLInputElement>(null);
  const layoutInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextAssetCounterRef = useRef(1);

  const uploadThingReady = isUploadThingConfigured();
  const acceptTypes = uploadThingReady ? 'image/*,video/*' : 'image/*';

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Activate live camera only when in Story Step 1 camera/boomerang mode
  useEffect(() => {
    const needsCamera =
      mode === 'story' && step === 1 && !published && (storyTool === 'camera' || storyTool === 'boomerang');

    if (!needsCamera) {
      stopCameraStream();
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) setCameraState('unavailable');
        return;
      }
      if (!cancelled) setCameraState('idle');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: cameraFacing, width: { ideal: 1080 }, height: { ideal: 1920 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
        setCameraState('active');
      } catch {
        if (!cancelled) setCameraState('unavailable');
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [mode, step, storyTool, cameraFacing, published, stopCameraStream]);

  // Apply hardware torch when flash is toggled (best-effort on supported mobile cameras)
  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || typeof track.applyConstraints !== 'function') return;
    const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
    if (caps.torch) {
      void track
        .applyConstraints({ advanced: [{ torch: flashOn } as MediaTrackConstraintSet] })
        .catch(() => {});
    }
  }, [flashOn, cameraState]);

  const selectedAssets = useMemo(() => {
    const map = new Map(sessionMedia.map((item) => [item.id, item]));
    return selectedIds.map((id) => map.get(id)).filter((item): item is SessionAsset => Boolean(item));
  }, [sessionMedia, selectedIds]);

  const filteredMedia = useMemo(() => {
    if (mediaFilter === 'photos') return sessionMedia.filter((m) => !m.isVideo);
    if (mediaFilter === 'videos') return sessionMedia.filter((m) => m.isVideo);
    return sessionMedia;
  }, [sessionMedia, mediaFilter]);

  const activeAsset = selectedAssets[previewIdx] ?? selectedAssets[0] ?? null;
  const isDirty =
    !published &&
    (selectedAssets.length > 0 ||
      storyText.trim().length > 0 ||
      caption.trim().length > 0 ||
      layoutSlots.some(Boolean));

  const requestClose = useCallback(() => {
    if (isDirty) {
      setConfirmDiscard(true);
    } else {
      stopCameraStream();
      setModal({ type: 'none' });
    }
  }, [isDirty, stopCameraStream, setModal]);

  // Keyboard shortcuts: Escape closes/discards, Left/Right moves carousel preview
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDiscard) {
          setConfirmDiscard(false);
        } else if (draftsOpen || templatesOpen || settingsOpen || recentsMenuOpen) {
          setDraftsOpen(false);
          setTemplatesOpen(false);
          setSettingsOpen(false);
          setRecentsMenuOpen(false);
        } else {
          requestClose();
        }
      } else if (selectedAssets.length > 1 && step <= 2) {
        if (e.key === 'ArrowLeft') setPreviewIdx((i) => Math.max(0, i - 1));
        if (e.key === 'ArrowRight') setPreviewIdx((i) => Math.min(selectedAssets.length - 1, i + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confirmDiscard,
    draftsOpen,
    templatesOpen,
    settingsOpen,
    recentsMenuOpen,
    requestClose,
    selectedAssets.length,
    step,
  ]);

  const appendAsset = (url: string, isVideo: boolean, name: string, provider: SessionAsset['provider']) => {
    const id = `asset-${nextAssetCounterRef.current++}`;
    const newAsset: SessionAsset = { id, url, isVideo, name, provider };
    setSessionMedia((prev) => [newAsset, ...prev]);
    if (mode === 'post' && multiSelect) {
      setSelectedIds((prev) => {
        if (prev.length >= 5) return prev;
        return [...prev, id];
      });
    } else {
      setSelectedIds([id]);
      setPreviewIdx(0);
    }
    setZoom(1);
    setPanX(0);
    setPanY(0);
    return newAsset;
  };

  const ingestFiles = async (rawFiles: File[], targetMode: 'post' | 'story' | 'reel' = mode) => {
    const allowed = rawFiles.filter(
      (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
    );
    if (allowed.length === 0) {
      setUploadError('Please select a valid photo or video file.');
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      const slice = targetMode === 'post' ? allowed.slice(0, 5) : [allowed[0]];
      const purpose =
        targetMode === 'story'
          ? 'story'
          : targetMode === 'reel'
          ? 'reel'
          : slice.length > 1 || multiSelect
          ? 'carousel'
          : 'post';
      const results = await Promise.all(
        slice.map(async (file) => {
          const uploaded = await uploadMediaFile(file, purpose);
          return { uploaded, name: file.name || 'Upload' };
        })
      );

      const added: SessionAsset[] = results.map(({ uploaded, name }) => ({
        id: `asset-${nextAssetCounterRef.current++}`,
        url: uploaded.url,
        isVideo: uploaded.isVideo,
        name,
        provider: uploaded.provider,
      }));

      setSessionMedia((prev) => [...added, ...prev]);

      if (targetMode === 'post' && (multiSelect || added.length > 1)) {
        setMultiSelect(true);
        setSelectedIds((prev) => {
          const merged = [...prev, ...added.map((a) => a.id)];
          return merged.slice(0, 5);
        });
      } else {
        setSelectedIds([added[0].id]);
        setPreviewIdx(0);
      }

      setZoom(1);
      setPanX(0);
      setPanY(0);

      // In Story mode, picking a real photo moves straight into Edit preview like Instagram
      if (targetMode === 'story') {
        setStoryTool('camera');
        setStep(2);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed. Please try another file.';
      setUploadError(msg);
      showToast(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length > 0) void ingestFiles(files);
  };

  const handleLayoutSlotFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || activeLayoutSlotIdx === null) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image for the layout panel.');
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file, 'carousel');
      setLayoutSlots((prev) => prev.map((val, i) => (i === activeLayoutSlotIdx ? uploaded.url : val)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load image.');
    } finally {
      setUploading(false);
      setActiveLayoutSlotIdx(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void ingestFiles(Array.from(e.dataTransfer.files));
  };

  const handleTileClick = (item: SessionAsset) => {
    if (mode === 'post' && multiSelect) {
      setSelectedIds((prev) => {
        if (prev.includes(item.id)) {
          const next = prev.filter((id) => id !== item.id);
          setPreviewIdx((pi) => Math.min(pi, Math.max(0, next.length - 1)));
          return next;
        }
        if (prev.length >= 5) {
          showToast('Up to 5 items per carousel post.');
          return prev;
        }
        const next = [...prev, item.id];
        setPreviewIdx(next.length - 1);
        return next;
      });
    } else {
      setSelectedIds([item.id]);
      setPreviewIdx(0);
      setZoom(1);
      setPanX(0);
      setPanY(0);
      if (mode === 'story') {
        setStep(2);
      }
    }
  };

  const handleRemoveSessionAsset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessionMedia((prev) => prev.filter((a) => a.id !== id));
    setSelectedIds((prev) => {
      const next = prev.filter((x) => x !== id);
      setPreviewIdx((pi) => Math.min(pi, Math.max(0, next.length - 1)));
      return next;
    });
  };

  const handleCycleAspect = () => {
    setAspect((prev) => {
      const idx = ASPECT_CYCLE.indexOf(prev);
      return ASPECT_CYCLE[(idx + 1) % ASPECT_CYCLE.length];
    });
    setShowGrid(true);
    window.setTimeout(() => setShowGrid(false), 1100);
  };

  const handlePreviewPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeAsset || activeAsset.isVideo || mode !== 'post') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setShowGrid(true);
    dragOriginRef.current = { x: e.clientX, y: e.clientY, startPanX: panX, startPanY: panY };
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    const dx = ((e.clientX - origin.x) / 220) * 100;
    const dy = ((e.clientY - origin.y) / 220) * 100;
    setPanX(Math.max(-100, Math.min(100, origin.startPanX + dx)));
    setPanY(Math.max(-100, Math.min(100, origin.startPanY + dy)));
  };

  const handlePreviewPointerUp = () => {
    dragOriginRef.current = null;
    setShowGrid(false);
  };

  const handleModeChange = (nextMode: 'post' | 'story' | 'reel') => {
    setMode(nextMode);
    setStep(1);
    setUploadError(null);
    setRecentsMenuOpen(false);
    setDraftsOpen(false);
    setTemplatesOpen(false);
    setSettingsOpen(false);
    if (nextMode !== 'post') {
      setMultiSelect(false);
      setSelectedIds((prev) => (prev.length > 1 ? [prev[0]] : prev));
      setPreviewIdx(0);
    }
  };

  const activeGradient = STORY_GRADIENTS[storyGradientIdx] ?? STORY_GRADIENTS[0];
  const liveFilterCss = buildFilterCss(filter, brightness, contrast, saturate, warmth, fade);
  const filterClass = filter !== 'normal' ? `ig-filter-${filter}` : '';
  const customFilterStyle = liveFilterCss !== 'none' ? liveFilterCss : undefined;

  const handleStoryShutter = async () => {
    if (storyTool === 'create') {
      const url = renderTextStoryCanvas({
        text: storyText,
        gradient: activeGradient,
        fontStyle: storyFontStyle,
      });
      appendAsset(url, false, 'text-story.jpg', 'canvas');
      setStep(2);
      return;
    }

    if (storyTool === 'layout') {
      const requiredCount = layoutPreset === '2-vertical' ? 2 : 4;
      const picked = layoutSlots.slice(0, requiredCount).filter((s): s is string => Boolean(s));
      if (picked.length < requiredCount) {
        showToast(`Add ${requiredCount - picked.length} more photo${requiredCount - picked.length === 1 ? '' : 's'} to complete the layout.`);
        return;
      }
      setUploading(true);
      try {
        const url = await renderLayoutCollageCanvas(picked, layoutPreset);
        appendAsset(url, false, 'layout-story.jpg', 'canvas');
        setStep(2);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not build layout.');
      } finally {
        setUploading(false);
      }
      return;
    }

    if (cameraState === 'active' && videoRef.current) {
      if (flashOn) {
        setScreenFlashing(true);
        window.setTimeout(() => setScreenFlashing(false), 180);
      }
      if (storyTool === 'boomerang') {
        setBoomerangPreview(true);
        window.setTimeout(() => {
          if (videoRef.current) {
            const frame = captureVideoFrame(videoRef.current, liveFilterCss, cameraFacing === 'user');
            appendAsset(frame, false, 'boomerang-story.jpg', 'canvas');
            setBoomerangPreview(false);
            setStep(2);
          }
        }, 420);
      } else {
        const frame = captureVideoFrame(videoRef.current, liveFilterCss, cameraFacing === 'user');
        appendAsset(frame, false, 'camera-story.jpg', 'canvas');
        setStep(2);
      }
      return;
    }

    // Fallback when camera is unavailable on desktop/headless
    fileInputRef.current?.click();
  };

  const handleSaveDraft = () => {
    const draft: CreateDraft = {
      id: `draft-${Date.now()}`,
      mode,
      caption,
      location,
      category,
      aspect,
      filter,
      reelTheme,
      stickerText,
      isCloseFriends,
      commentsDisabled,
      thumbnail: activeAsset && !activeAsset.isVideo ? activeAsset.url : undefined,
      savedAt: Date.now(),
    };
    const res = saveDraft(draft);
    setDrafts(res.drafts);
    showToast(res.ok ? 'Saved to Drafts' : 'Could not save draft locally.');
    setConfirmDiscard(false);
  };

  const handleApplyDraft = (draft: CreateDraft) => {
    setMode(draft.mode);
    setCaption(draft.caption);
    setLocation(draft.location);
    setCategory(draft.category);
    setAspect(draft.aspect);
    setFilter(draft.filter);
    setReelTheme(draft.reelTheme);
    setStickerText(draft.stickerText);
    setIsCloseFriends(draft.isCloseFriends);
    setCommentsDisabled(draft.commentsDisabled);
    if (draft.thumbnail) {
      appendAsset(draft.thumbnail, false, 'draft.jpg', 'canvas');
    }
    setDraftsOpen(false);
    showToast('Draft loaded');
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts(deleteDraft(id));
  };

  const resetAdjustments = () => {
    setBrightness(1);
    setContrast(1);
    setSaturate(1);
    setWarmth(0);
    setFade(0);
    setFilter('normal');
  };

  const handleNextStep = () => {
    if (mode === 'story' && step === 1) {
      void handleStoryShutter();
      return;
    }
    if (selectedAssets.length === 0) {
      showToast('Select at least one photo or video first.');
      return;
    }
    setStep((s) => (s === 1 ? 2 : 3));
  };

  const handlePublish = async () => {
    if (selectedAssets.length === 0 || publishing || published) return;
    setPublishing(true);
    setUploadError(null);
    try {
      const processedUrls = await Promise.all(
        selectedAssets.map(async (asset) => {
          if (asset.isVideo || asset.provider === 'uploadthing') {
            return asset.url;
          }
          const needsCropBake =
            mode === 'post' && (zoom > 1 || panX !== 0 || panY !== 0);
          if (needsCropBake) {
            return renderCroppedImageCanvas({
              src: asset.url,
              aspect,
              zoom,
              panX,
              panY,
              maxChars: selectedAssets.length > 1 ? 160000 : 320000,
            });
          }
          return asset.url;
        })
      );

      if (mode === 'story') {
        await createStory({
          mediaSrc: processedUrls[0],
          caption,
          stickerText,
          filter,
          isCloseFriends,
        });
      } else {
        const hasVideo = selectedAssets[0].isVideo;
        await createPost({
          kind: mode === 'reel' ? 'reel' : processedUrls.length > 1 ? 'carousel' : 'post',
          images: processedUrls,
          mediaType: hasVideo ? 'video' : mode === 'reel' ? 'reel' : 'image',
          aspect,
          filter,
          brightness,
          contrast,
          saturate,
          caption,
          location,
          category,
          commentsDisabled,
          reelTheme,
        });
      }
      stopCameraStream();
      setPublished(true);
    } catch {
      setUploadError('Could not publish to live Feed. Please try again.');
    } finally {
      setPublishing(false);
    }
  };

  const maxCaption = mode === 'story' ? 300 : 2200;
  const canProceedFromStep1 =
    mode === 'story'
      ? storyTool === 'create'
        ? true
        : storyTool === 'layout'
        ? layoutSlots.slice(0, layoutPreset === '2-vertical' ? 2 : 4).every(Boolean)
        : selectedAssets.length > 0
      : selectedAssets.length > 0;

  const isStoryFullCamera = mode === 'story' && step === 1 && !published;
  const headerTitle = published
    ? 'Shared'
    : publishing
    ? 'Publishing...'
    : step === 1
    ? mode === 'reel'
      ? 'New reel'
      : mode === 'story'
      ? 'Add to story'
      : 'New post'
    : step === 2
    ? 'Edit'
    : `New ${mode}`;

  return (
    <div
      className={`ig-modal-backdrop ig-studio-backdrop ${isStoryFullCamera ? 'is-story-cam' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
      onClick={() => requestClose()}
    >
      {/* Hidden real file inputs */}
      <input
        ref={fileInputRef}
        id="create-file-upload"
        type="file"
        accept={acceptTypes}
        multiple={mode === 'post'}
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />
      <input
        ref={cameraCaptureInputRef}
        type="file"
        accept={acceptTypes}
        capture="environment"
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />
      <input
        ref={layoutInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleLayoutSlotFileChange(e)}
        style={{ display: 'none' }}
      />

      <div
        className={`ig-studio-shell ${isStoryFullCamera ? 'is-story-cam' : ''} ${
          mode === 'reel' && step === 1 ? 'is-reel-picker' : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Unified inline header (NO overlapping floating close button!) */}
        {!isStoryFullCamera && (
          <header className="ig-studio-header">
            <button
              id="create-close-or-back-btn"
              type="button"
              className="ig-studio-header__btn"
              aria-label={step > 1 && !published ? 'Previous step' : 'Close create dialog'}
              onClick={() => {
                if (step > 1 && !published) {
                  setStep((s) => (s === 3 ? 2 : 1));
                } else {
                  requestClose();
                }
              }}
            >
              {step > 1 && !published ? <ChevronIcon dir="left" size={22} /> : <CloseIcon size={22} />}
            </button>

            <h2 className="ig-studio-header__title">{headerTitle}</h2>

            <div className="ig-studio-header__right">
              {published ? (
                <button
                  type="button"
                  className="ig-studio-next-btn"
                  onClick={() => setModal({ type: 'none' })}
                >
                  Done
                </button>
              ) : step < 3 ? (
                <>
                  {mode === 'reel' && step === 1 && (
                    <button
                      type="button"
                      className="ig-studio-header__btn"
                      aria-label="Reel settings"
                      onClick={() => setSettingsOpen((v) => !v)}
                    >
                      <SettingsGearIcon size={20} />
                    </button>
                  )}
                  <button
                    id="create-next-btn"
                    type="button"
                    className="ig-studio-next-btn"
                    disabled={!canProceedFromStep1 || uploading}
                    onClick={handleNextStep}
                  >
                    Next
                  </button>
                </>
              ) : (
                <button
                  id="create-publish-btn"
                  type="button"
                  className="ig-studio-next-btn"
                  disabled={selectedAssets.length === 0 || publishing}
                  onClick={() => void handlePublish()}
                >
                  {publishing ? 'Sharing...' : 'Share'}
                </button>
              )}
            </div>
          </header>
        )}

        {/* Inline Error Toast/Banner */}
        {uploadError && !published && (
          <div className="ig-studio-error" role="alert">
            <span>{uploadError}</span>
            <button type="button" aria-label="Dismiss error" onClick={() => setUploadError(null)}>
              <CloseIcon size={14} />
            </button>
          </div>
        )}

        {/* PUBLISHED SUCCESS STATE */}
        {published ? (
          <div className="ig-create-published ig-anim-rise">
            <div className="ig-create-published__ring">
              <CheckIcon size={36} />
            </div>
            <h3>Your {mode} has been shared</h3>
            <p>Live now on Feed.</p>
            <button
              type="button"
              className="ig-btn ig-btn--primary"
              style={{ marginTop: 8 }}
              onClick={() => setModal({ type: 'none' })}
            >
              Back to Feed
            </button>
          </div>
        ) : isStoryFullCamera ? (
          /* ================= STORY MODE (Full-bleed 9:16 Camera / Create / Boomerang / Layout) ================= */
          <div className="ig-story-cam-stage">
            {screenFlashing && <div className="ig-story-screen-flash" aria-hidden="true" />}

            {/* Main 9:16 Surface */}
            <div
              className={`ig-story-cam-viewport ${boomerangPreview ? 'is-boomerang' : ''}`}
              style={storyTool === 'create' ? { background: activeGradient.css } : undefined}
            >
              {storyTool === 'create' ? (
                <div className="ig-story-create-canvas">
                  <textarea
                    className={`ig-story-create-textarea is-font-${storyFontStyle}`}
                    placeholder="Type something..."
                    maxLength={220}
                    value={storyText}
                    onChange={(e) => setStoryText(e.target.value)}
                  />
                  <div className="ig-story-font-pills">
                    {(['modern', 'classic', 'bold'] as const).map((fs) => (
                      <button
                        key={fs}
                        type="button"
                        className={storyFontStyle === fs ? 'is-active' : ''}
                        onClick={() => setStoryFontStyle(fs)}
                      >
                        {fs === 'modern' ? 'Modern' : fs === 'classic' ? 'Classic' : 'Bold'}
                      </button>
                    ))}
                  </div>
                </div>
              ) : storyTool === 'layout' ? (
                <div className="ig-story-layout-builder">
                  <div className="ig-story-layout-presets">
                    <button
                      type="button"
                      className={layoutPreset === '2-vertical' ? 'is-active' : ''}
                      onClick={() => setLayoutPreset('2-vertical')}
                    >
                      2 Split
                    </button>
                    <button
                      type="button"
                      className={layoutPreset === '4-grid' ? 'is-active' : ''}
                      onClick={() => setLayoutPreset('4-grid')}
                    >
                      4 Grid
                    </button>
                  </div>
                  <div className={`ig-story-layout-grid is-${layoutPreset}`}>
                    {Array.from({ length: layoutPreset === '2-vertical' ? 2 : 4 }, (_, idx) => {
                      const img = layoutSlots[idx];
                      return (
                        <button
                          key={idx}
                          type="button"
                          className="ig-story-layout-slot"
                          onClick={() => {
                            setActiveLayoutSlotIdx(idx);
                            layoutInputRef.current?.click();
                          }}
                        >
                          {img ? (
                            <>
                              <img src={img} alt={`Layout panel ${idx + 1}`} />
                              <span
                                className="ig-story-slot-clear"
                                role="button"
                                tabIndex={0}
                                aria-label="Remove panel photo"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLayoutSlots((prev) => prev.map((v, i) => (i === idx ? null : v)));
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.stopPropagation();
                                    setLayoutSlots((prev) => prev.map((v, i) => (i === idx ? null : v)));
                                  }
                                }}
                              >
                                <CloseIcon size={12} />
                              </span>
                            </>
                          ) : (
                            <span className="ig-story-slot-empty">
                              <PlusIcon size={24} />
                              <small>Photo {idx + 1}</small>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : cameraState === 'active' ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`ig-story-cam-video ${filterClass}`}
                  style={{
                    transform: cameraFacing === 'user' ? 'scaleX(-1)' : undefined,
                  }}
                />
              ) : (
                <div className="ig-story-cam-fallback">
                  <div className="ig-story-cam-fallback__icon">
                    <CameraIcon size={32} />
                  </div>
                  <h3>{cameraState === 'idle' ? 'Opening camera...' : 'Camera unavailable'}</h3>
                  <p>
                    Upload a photo from your device, build a layout collage, or create a gradient text story.
                  </p>
                  <div className="ig-story-cam-fallback__actions">
                    <button
                      type="button"
                      className="ig-btn ig-btn--primary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Upload photo
                    </button>
                    <button
                      type="button"
                      className="ig-btn ig-btn--secondary"
                      onClick={() => setStoryTool('create')}
                    >
                      Aa Text story
                    </button>
                  </div>
                </div>
              )}

              {/* Top Overlay Bar (× | Flash | Gear) */}
              <div className="ig-story-cam-top">
                <button
                  type="button"
                  className="ig-story-cam-iconbtn"
                  aria-label="Close create dialog"
                  onClick={requestClose}
                >
                  <CloseIcon size={24} />
                </button>
                <button
                  type="button"
                  className={`ig-story-cam-iconbtn ${flashOn ? 'is-lit' : ''}`}
                  aria-label={flashOn ? 'Turn flash off' : 'Turn flash on'}
                  onClick={() => setFlashOn((f) => !f)}
                >
                  <FlashIcon off={!flashOn} size={22} />
                </button>
                <button
                  type="button"
                  className="ig-story-cam-iconbtn"
                  aria-label="Story settings"
                  onClick={() => setSettingsOpen((v) => !v)}
                >
                  <SettingsGearIcon size={22} />
                </button>
              </div>

              {/* Quick Settings Popover */}
              {settingsOpen && (
                <div className="ig-studio-popover">
                  <label className="ig-toggle-row">
                    <span>Close Friends only</span>
                    <input
                      type="checkbox"
                      checked={isCloseFriends}
                      onChange={(e) => setIsCloseFriends(e.target.checked)}
                    />
                  </label>
                  <button
                    type="button"
                    className="ig-studio-popover__btn"
                    onClick={() => {
                      setSettingsOpen(false);
                      fileInputRef.current?.click();
                    }}
                  >
                    Upload from device
                  </button>
                </div>
              )}

              {/* Left Vertical Tool Rail (Aa Create | Boomerang | Layout | Collapse) */}
              <div className="ig-story-tool-rail">
                <button
                  type="button"
                  className={`ig-story-tool-btn ${storyTool === 'create' ? 'is-active' : ''}`}
                  onClick={() => setStoryTool((t) => (t === 'create' ? 'camera' : 'create'))}
                >
                  <span className="ig-story-tool-aa">Aa</span>
                  <span>Create</span>
                </button>

                {storyToolsExpanded && (
                  <>
                    <button
                      type="button"
                      className={`ig-story-tool-btn ${storyTool === 'boomerang' ? 'is-active' : ''}`}
                      onClick={() => setStoryTool((t) => (t === 'boomerang' ? 'camera' : 'boomerang'))}
                    >
                      <InfinityIcon size={22} />
                      <span>Boomerang</span>
                    </button>

                    <button
                      type="button"
                      className={`ig-story-tool-btn ${storyTool === 'layout' ? 'is-active' : ''}`}
                      onClick={() => setStoryTool((t) => (t === 'layout' ? 'camera' : 'layout'))}
                    >
                      <LayoutGridIcon size={21} />
                      <span>Layout</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  className="ig-story-tool-btn ig-story-tool-toggle"
                  aria-label={storyToolsExpanded ? 'Collapse tools' : 'Expand tools'}
                  onClick={() => setStoryToolsExpanded((v) => !v)}
                >
                  <ChevronIcon dir={storyToolsExpanded ? 'down' : 'up'} size={18} />
                </button>
              </div>

              {/* Bottom Shutter & Effect Swatch Bar */}
              <div className="ig-story-shutter-row">
                <div className="ig-story-swatch-strip">
                  {storyTool === 'create' ? (
                    STORY_GRADIENTS.slice(0, 2).map((g, i) => (
                      <button
                        key={g.id}
                        type="button"
                        aria-label={`${g.label} gradient`}
                        className={`ig-story-swatch ${storyGradientIdx === i ? 'is-active' : ''}`}
                        style={{ background: g.css }}
                        onClick={() => setStoryGradientIdx(i)}
                      />
                    ))
                  ) : (
                    STORY_FILTER_CYCLE.slice(0, 1).map((f) => (
                      <button
                        key={f}
                        type="button"
                        aria-label="Original look"
                        className={`ig-story-swatch ${filter === f ? 'is-active' : ''}`}
                        onClick={() => setFilter(f)}
                      />
                    ))
                  )}
                </div>

                <button
                  id="story-shutter-btn"
                  type="button"
                  className={`ig-story-shutter ${storyTool === 'boomerang' ? 'is-boomerang' : ''}`}
                  aria-label={
                    storyTool === 'create'
                      ? 'Use text story'
                      : storyTool === 'layout'
                      ? 'Use layout collage'
                      : 'Capture story photo'
                  }
                  disabled={uploading}
                  onClick={() => void handleStoryShutter()}
                >
                  <span className="ig-story-shutter__inner">
                    {storyTool === 'create' || storyTool === 'layout' ? (
                      <ChevronIcon dir="right" size={24} />
                    ) : storyTool === 'boomerang' ? (
                      <InfinityIcon size={24} />
                    ) : null}
                  </span>
                </button>

                <div className="ig-story-swatch-strip">
                  {storyTool === 'create'
                    ? STORY_GRADIENTS.slice(2, 4).map((g, i) => (
                        <button
                          key={g.id}
                          type="button"
                          aria-label={`${g.label} gradient`}
                          className={`ig-story-swatch ${storyGradientIdx === i + 2 ? 'is-active' : ''}`}
                          style={{ background: g.css }}
                          onClick={() => setStoryGradientIdx(i + 2)}
                        />
                      ))
                    : STORY_FILTER_CYCLE.slice(1, 3).map((f) => (
                        <button
                          key={f}
                          type="button"
                          aria-label={`${f} filter`}
                          className={`ig-story-swatch is-filter-${f} ${filter === f ? 'is-active' : ''}`}
                          onClick={() => setFilter(f)}
                        />
                      ))}
                </div>
              </div>
            </div>

            {/* Bottom Dock: Gallery thumb | Mode Pill | Flip Camera */}
            <div className="ig-story-cam-dock">
              <button
                type="button"
                className="ig-story-gallery-btn"
                aria-label="Open device gallery"
                onClick={() => fileInputRef.current?.click()}
              >
                {sessionMedia[0] && !sessionMedia[0].isVideo ? (
                  <img src={sessionMedia[0].url} alt="" />
                ) : (
                  <GalleryIcon size={20} />
                )}
              </button>

              <nav className="ig-studio-mode-pill" aria-label="Create mode">
                {(['post', 'story', 'reel'] as const).map((m) => (
                  <button
                    key={m}
                    id={`create-mode-${m}`}
                    type="button"
                    className={mode === m ? 'is-active' : ''}
                    onClick={() => handleModeChange(m)}
                  >
                    {m.toUpperCase()}
                  </button>
                ))}
              </nav>

              <button
                type="button"
                className="ig-story-cam-iconbtn"
                aria-label="Flip camera"
                onClick={() => setCameraFacing((f) => (f === 'user' ? 'environment' : 'user'))}
              >
                <FlipCameraIcon size={22} />
              </button>
            </div>
          </div>
        ) : step === 1 ? (
          /* ================= STEP 1: NEW POST / NEW REEL PICKER ================= */
          <div className={`ig-studio-step1 ${mode === 'reel' ? 'is-reel-layout' : ''}`}>
            {/* Post mode: Large Square/Aspect Crop Preview */}
            {mode === 'post' && (
              <div
                className={`ig-studio-crop-stage ${dragging ? 'is-dragging' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
              >
                {activeAsset ? (
                  <div
                    className="ig-studio-crop-frame"
                    style={{ aspectRatio: aspect.replace('/', ' / ') }}
                    onPointerDown={handlePreviewPointerDown}
                    onPointerMove={handlePreviewPointerMove}
                    onPointerUp={handlePreviewPointerUp}
                    onPointerCancel={handlePreviewPointerUp}
                  >
                    {activeAsset.isVideo ? (
                      <video
                        src={activeAsset.url}
                        controls
                        muted
                        loop
                        playsInline
                        className={filterClass}
                        style={{ filter: customFilterStyle }}
                      />
                    ) : (
                      <img
                        src={activeAsset.url}
                        alt="Selected preview"
                        draggable={false}
                        className={filterClass}
                        style={{
                          filter: customFilterStyle,
                          transform: `translate(${panX * 0.25}%, ${panY * 0.25}%) scale(${zoom})`,
                        }}
                      />
                    )}

                    {/* 3×3 Rule-of-Thirds Crop Grid (matches Reference Screenshot 1) */}
                    {!activeAsset.isVideo && (
                      <div className={`ig-crop-grid ${showGrid ? 'is-bright' : ''}`} aria-hidden="true">
                        <span className="v1" />
                        <span className="v2" />
                        <span className="h1" />
                        <span className="h2" />
                      </div>
                    )}

                    {/* Bottom-Left Aspect Ratio Toggle Button */}
                    <button
                      type="button"
                      className="ig-crop-aspect-btn"
                      aria-label={`Change aspect ratio (currently ${aspect})`}
                      title={`Aspect ratio: ${aspect.replace('/', ':')}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCycleAspect();
                      }}
                    >
                      <AspectCropIcon size={17} />
                      <span>{aspect.replace('/', ':')}</span>
                    </button>

                    {/* Carousel Slide Arrows */}
                    {selectedAssets.length > 1 && (
                      <>
                        <span className="ig-carousel-count">
                          {previewIdx + 1}/{selectedAssets.length}
                        </span>
                        {previewIdx > 0 && (
                          <button
                            type="button"
                            className="ig-carousel-btn ig-carousel-btn--prev"
                            aria-label="Previous slide"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewIdx((i) => i - 1);
                            }}
                          >
                            <ChevronIcon dir="left" size={14} />
                          </button>
                        )}
                        {previewIdx < selectedAssets.length - 1 && (
                          <button
                            type="button"
                            className="ig-carousel-btn ig-carousel-btn--next"
                            aria-label="Next slide"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewIdx((i) => i + 1);
                            }}
                          >
                            <ChevronIcon dir="right" size={14} />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <label htmlFor="create-file-upload" className="ig-create-empty-drop">
                    <UploadCloudIcon size={50} />
                    <h3>{uploading ? 'Optimizing your upload...' : 'Select photos to share'}</h3>
                    <p>
                      {uploadThingReady
                        ? 'Upload up to 5 photos or videos via UploadThing CDN'
                        : 'Select up to 5 photos (connect UploadThing endpoint for videos)'}
                    </p>
                    <span className="ig-btn ig-btn--primary" style={{ marginTop: 8 }}>
                      Select from device
                    </span>
                  </label>
                )}

                {dragging && (
                  <div className="ig-create-drop-overlay">
                    <UploadCloudIcon size={38} />
                    <span>Drop media to upload</span>
                  </div>
                )}
              </div>
            )}

            {/* Right Panel (Desktop) / Bottom Picker Sheet (Mobile) */}
            <div className="ig-studio-picker-pane">
              {/* Reel Top Quick Action Pills (matches Reference Screenshot 3) */}
              {mode === 'reel' && (
                <div className="ig-reel-quick-pills">
                  <button
                    type="button"
                    className={`ig-reel-pill-btn ${draftsOpen ? 'is-active' : ''}`}
                    onClick={() => {
                      setDrafts(loadDrafts());
                      setDraftsOpen((v) => !v);
                      setTemplatesOpen(false);
                    }}
                  >
                    <DraftsIcon size={18} />
                    <span>Drafts{drafts.length > 0 ? ` (${drafts.length})` : ''}</span>
                  </button>

                  <button
                    type="button"
                    className={`ig-reel-pill-btn ${templatesOpen ? 'is-active' : ''}`}
                    onClick={() => {
                      setTemplatesOpen((v) => !v);
                      setDraftsOpen(false);
                    }}
                  >
                    <TemplatesIcon size={18} />
                    <span>Templates</span>
                  </button>
                </div>
              )}

              {/* Reel Settings Popover */}
              {mode === 'reel' && settingsOpen && (
                <div className="ig-studio-inline-drawer">
                  <label className="ig-toggle-row">
                    <span>Turn off commenting</span>
                    <input
                      type="checkbox"
                      checked={commentsDisabled}
                      onChange={(e) => setCommentsDisabled(e.target.checked)}
                    />
                  </label>
                </div>
              )}

              {/* Drafts Drawer */}
              {mode === 'reel' && draftsOpen && (
                <div className="ig-studio-inline-drawer">
                  <div className="ig-studio-drawer-head">
                    <strong>Saved Drafts</strong>
                    <button type="button" onClick={() => setDraftsOpen(false)}>
                      Done
                    </button>
                  </div>
                  {drafts.length === 0 ? (
                    <p className="ig-studio-muted">
                      No drafts yet. Save any post or reel in Step 3 to pick up where you left off.
                    </p>
                  ) : (
                    <div className="ig-studio-drafts-list">
                      {drafts.map((d) => (
                        <div key={d.id} className="ig-studio-draft-row">
                          <button type="button" className="ig-studio-draft-load" onClick={() => handleApplyDraft(d)}>
                            {d.thumbnail ? (
                              <img src={d.thumbnail} alt="" />
                            ) : (
                              <span className="ig-studio-draft-thumb">{d.mode.toUpperCase()}</span>
                            )}
                            <div>
                              <strong>{d.caption || `Untitled ${d.mode}`}</strong>
                              <small>{d.mode} · {d.filter}</small>
                            </div>
                          </button>
                          <button
                            type="button"
                            aria-label="Delete draft"
                            className="ig-icon-btn"
                            onClick={() => handleDeleteDraft(d.id)}
                          >
                            <TrashIcon size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Templates Drawer */}
              {mode === 'reel' && templatesOpen && (
                <div className="ig-studio-inline-drawer">
                  <div className="ig-studio-drawer-head">
                    <strong>Reel Templates</strong>
                    <button type="button" onClick={() => setTemplatesOpen(false)}>
                      Close
                    </button>
                  </div>
                  <div className="ig-studio-template-grid">
                    {REEL_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        className={`ig-studio-template-card ${reelTheme === tpl.theme ? 'is-active' : ''}`}
                        onClick={() => {
                          setReelTheme(tpl.theme);
                          setFilter(tpl.filter);
                          setCaption((prev) => prev || tpl.captionStarter);
                          setTemplatesOpen(false);
                          showToast(`Template applied: ${tpl.title}`);
                        }}
                      >
                        <strong>{tpl.title}</strong>
                        <small>{tpl.subtitle}</small>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Zoom Slider when an image is loaded in Post mode */}
              {mode === 'post' && activeAsset && !activeAsset.isVideo && (
                <div className="ig-studio-zoom-bar">
                  <span>Zoom</span>
                  <input
                    type="range"
                    className="ig-range-slider"
                    min={1}
                    max={2.4}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => {
                      setZoom(Number(e.target.value));
                      setShowGrid(true);
                    }}
                    onPointerUp={() => setShowGrid(false)}
                  />
                  <span>{Math.round(zoom * 100)}%</span>
                </div>
              )}

              {/* Sub-bar: Recents v  |  Select Pill (matches Screenshots 1 & 3) */}
              <div className="ig-studio-subbar">
                <div className="ig-studio-recents-wrap">
                  <button
                    type="button"
                    className="ig-studio-recents-btn"
                    onClick={() => setRecentsMenuOpen((v) => !v)}
                  >
                    <span>
                      {mediaFilter === 'all'
                        ? 'Recents'
                        : mediaFilter === 'photos'
                        ? 'Photos'
                        : 'Videos'}
                    </span>
                    <ChevronIcon dir="down" size={14} />
                  </button>

                  {recentsMenuOpen && (
                    <div className="ig-studio-recents-menu">
                      <button
                        type="button"
                        onClick={() => {
                          setMediaFilter('all');
                          setRecentsMenuOpen(false);
                        }}
                      >
                        All session media
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMediaFilter('photos');
                          setRecentsMenuOpen(false);
                        }}
                      >
                        Photos only
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMediaFilter('videos');
                          setRecentsMenuOpen(false);
                        }}
                      >
                        Videos only
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRecentsMenuOpen(false);
                          fileInputRef.current?.click();
                        }}
                      >
                        + Add from device
                      </button>
                    </div>
                  )}
                </div>

                {mode === 'post' && (
                  <button
                    type="button"
                    className={`ig-studio-select-pill ${multiSelect ? 'is-active' : ''}`}
                    onClick={() => {
                      setMultiSelect((prev) => {
                        const next = !prev;
                        if (!next && selectedIds.length > 1) {
                          setSelectedIds([selectedIds[0]]);
                          setPreviewIdx(0);
                        }
                        return next;
                      });
                    }}
                  >
                    <MultiSelectIcon size={15} />
                    <span>
                      {multiSelect
                        ? selectedIds.length > 0
                          ? `Select (${selectedIds.length}/5)`
                          : 'Select'
                        : 'Select'}
                    </span>
                  </button>
                )}
              </div>

              {/* Thumbnail Grid: 4-col square (Post) / 3-col 9:16 portrait (Reel) */}
              <div className={`ig-studio-grid ${mode === 'reel' ? 'is-reel-grid' : 'is-post-grid'}`}>
                {/* Tile 1: Camera capture */}
                <button
                  type="button"
                  className="ig-studio-tile ig-studio-tile--action"
                  aria-label="Open camera"
                  onClick={() => cameraCaptureInputRef.current?.click()}
                >
                  <CameraIcon size={mode === 'reel' ? 28 : 24} />
                  <span>Camera</span>
                </button>

                {/* Tile 2: Add from device */}
                <button
                  type="button"
                  className="ig-studio-tile ig-studio-tile--action"
                  aria-label="Add photos or videos from device"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <PlusIcon size={mode === 'reel' ? 28 : 24} />
                  <span>{uploading ? 'Loading...' : 'Add media'}</span>
                </button>

                {/* Real user session media */}
                {filteredMedia.map((item) => {
                  const selIndex = selectedIds.indexOf(item.id);
                  const isSelected = selIndex >= 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`ig-studio-tile ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => handleTileClick(item)}
                    >
                      {item.isVideo ? (
                        <>
                          <video src={item.url} muted playsInline />
                          <span className="ig-studio-tile-play" aria-hidden="true">
                            <PlayIcon size={12} />
                          </span>
                        </>
                      ) : (
                        <img src={item.url} alt={item.name} />
                      )}

                      {multiSelect && (
                        <span className={`ig-studio-tile-badge ${isSelected ? 'is-numbered' : ''}`}>
                          {isSelected ? selIndex + 1 : ''}
                        </span>
                      )}

                      {!multiSelect && isSelected && (
                        <span className="ig-studio-tile-badge is-numbered">
                          <CheckIcon size={12} />
                        </span>
                      )}

                      <span
                        className="ig-studio-tile-rm"
                        role="button"
                        tabIndex={0}
                        aria-label="Remove item"
                        onClick={(e) => handleRemoveSessionAsset(item.id, e)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            handleRemoveSessionAsset(item.id, e as unknown as React.MouseEvent);
                          }
                        }}
                      >
                        <CloseIcon size={10} />
                      </span>
                    </button>
                  );
                })}
              </div>

              {mode === 'reel' && !uploadThingReady && (
                <p className="ig-studio-storage-hint">
                  Photos work immediately as Reels. Connect <code>VITE_UPLOADTHING_ENDPOINT</code> to upload MP4/WebM videos.
                </p>
              )}

              {/* Bottom Mode Pill Switcher */}
              <div className="ig-studio-mode-dock">
                <nav className="ig-studio-mode-pill" aria-label="Create mode">
                  {(['post', 'story', 'reel'] as const).map((m) => (
                    <button
                      key={m}
                      id={`create-mode-${m}`}
                      type="button"
                      className={mode === m ? 'is-active' : ''}
                      onClick={() => handleModeChange(m)}
                    >
                      {m.toUpperCase()}
                    </button>
                  ))}
                </nav>
              </div>
            </div>
          </div>
        ) : (
          /* ================= STEP 2 (EDIT) & STEP 3 (SHARE) ================= */
          <div className="ig-studio-edit-body">
            <div className="ig-studio-edit-preview">
              {activeAsset && (
                <div
                  className="ig-create-preview-frame"
                  style={{
                    aspectRatio:
                      mode === 'story' || mode === 'reel' ? '9 / 16' : aspect.replace('/', ' / '),
                  }}
                >
                  {activeAsset.isVideo ? (
                    <video
                      src={activeAsset.url}
                      controls
                      muted
                      loop
                      playsInline
                      className={filterClass}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        filter: customFilterStyle,
                      }}
                    />
                  ) : (
                    <img
                      src={activeAsset.url}
                      alt="Upload preview"
                      className={filterClass}
                      style={{
                        filter: customFilterStyle,
                        transform:
                          mode === 'post'
                            ? `translate(${panX * 0.25}%, ${panY * 0.25}%) scale(${zoom})`
                            : undefined,
                      }}
                    />
                  )}
                  {mode === 'story' && stickerText && (
                    <div className="ig-story-sticker">{stickerText}</div>
                  )}
                  {selectedAssets.length > 1 && (
                    <>
                      <span className="ig-carousel-count">
                        {previewIdx + 1}/{selectedAssets.length}
                      </span>
                      {previewIdx > 0 && (
                        <button
                          type="button"
                          className="ig-carousel-btn ig-carousel-btn--prev"
                          aria-label="Previous slide"
                          onClick={() => setPreviewIdx((i) => i - 1)}
                        >
                          <ChevronIcon dir="left" size={14} />
                        </button>
                      )}
                      {previewIdx < selectedAssets.length - 1 && (
                        <button
                          type="button"
                          className="ig-carousel-btn ig-carousel-btn--next"
                          aria-label="Next slide"
                          onClick={() => setPreviewIdx((i) => i + 1)}
                        >
                          <ChevronIcon dir="right" size={14} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            <div key={step} className="ig-create-controls ig-anim-rise">
              {step === 2 && activeAsset && (
                <>
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                      }}
                    >
                      <span className="ig-create-section-label" style={{ marginBottom: 0 }}>
                        FILTERS
                      </span>
                      <button
                        type="button"
                        className="ig-link-blue"
                        style={{ fontSize: 12 }}
                        onClick={resetAdjustments}
                      >
                        Reset
                      </button>
                    </div>
                    <div className="ig-filter-grid">
                      {FILTERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`ig-filter-thumb ${filter === f.id ? 'is-active' : ''}`}
                          onClick={() => setFilter(f.id)}
                        >
                          {activeAsset.isVideo ? (
                            <video
                              src={activeAsset.url}
                              muted
                              className={f.id !== 'normal' ? `ig-filter-${f.id}` : ''}
                              style={{
                                width: '100%',
                                aspectRatio: '1 / 1',
                                objectFit: 'cover',
                                borderRadius: 8,
                              }}
                            />
                          ) : (
                            <img
                              src={activeAsset.url}
                              alt={f.label}
                              className={f.id !== 'normal' ? `ig-filter-${f.id}` : ''}
                            />
                          )}
                          <span>{f.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {mode === 'reel' && (
                    <div>
                      <div className="ig-create-section-label">MOTION EFFECT</div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {REEL_THEMES.map((rt) => (
                          <button
                            key={rt.id}
                            type="button"
                            className={`ig-chip ${reelTheme === rt.id ? 'is-active' : ''}`}
                            onClick={() => setReelTheme(rt.id)}
                          >
                            {rt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="ig-adjust-group">
                    <div className="ig-create-section-label">ADJUSTMENTS</div>
                    <label className="ig-slider-row">
                      <div>
                        <span>Brightness</span>
                        <span>{Math.round((brightness - 1) * 100)}</span>
                      </div>
                      <input
                        type="range"
                        className="ig-range-slider"
                        min={0.7}
                        max={1.3}
                        step={0.05}
                        value={brightness}
                        onChange={(e) => setBrightness(Number(e.target.value))}
                      />
                    </label>
                    <label className="ig-slider-row">
                      <div>
                        <span>Contrast</span>
                        <span>{Math.round((contrast - 1) * 100)}</span>
                      </div>
                      <input
                        type="range"
                        className="ig-range-slider"
                        min={0.7}
                        max={1.4}
                        step={0.05}
                        value={contrast}
                        onChange={(e) => setContrast(Number(e.target.value))}
                      />
                    </label>
                    <label className="ig-slider-row">
                      <div>
                        <span>Saturation</span>
                        <span>{Math.round((saturate - 1) * 100)}</span>
                      </div>
                      <input
                        type="range"
                        className="ig-range-slider"
                        min={0}
                        max={1.6}
                        step={0.05}
                        value={saturate}
                        onChange={(e) => setSaturate(Number(e.target.value))}
                      />
                    </label>
                    <label className="ig-slider-row">
                      <div>
                        <span>Warmth</span>
                        <span>{Math.round(warmth * 100)}</span>
                      </div>
                      <input
                        type="range"
                        className="ig-range-slider"
                        min={0}
                        max={1}
                        step={0.05}
                        value={warmth}
                        onChange={(e) => setWarmth(Number(e.target.value))}
                      />
                    </label>
                    <label className="ig-slider-row">
                      <div>
                        <span>Fade</span>
                        <span>{Math.round(fade * 100)}</span>
                      </div>
                      <input
                        type="range"
                        className="ig-range-slider"
                        min={0}
                        max={1}
                        step={0.05}
                        value={fade}
                        onChange={(e) => setFade(Number(e.target.value))}
                      />
                    </label>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.username}
                      style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }}
                    />
                    <strong style={{ fontSize: 14 }}>{currentUser.username}</strong>
                  </div>

                  <div>
                    <textarea
                      id="create-caption-input"
                      className="ig-input-field"
                      rows={4}
                      maxLength={maxCaption}
                      placeholder={
                        mode === 'story'
                          ? 'Add a caption to your story...'
                          : 'Write a caption with #hashtags and @mentions...'
                      }
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                    />
                    <div className="ig-create-caption-meta">
                      <div className="ig-create-quick-tags">
                        {QUICK_TAGS.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              setCaption((prev) =>
                                `${prev}${prev ? ' ' : ''}${tag}`.slice(0, maxCaption)
                              )
                            }
                          >
                            {tag}
                          </button>
                        ))}
                      </div>
                      <span>
                        {caption.length}/{maxCaption}
                      </span>
                    </div>
                  </div>

                  {mode === 'story' ? (
                    <>
                      <input
                        type="text"
                        maxLength={80}
                        className="ig-input-field"
                        placeholder="Sticker text (optional)"
                        value={stickerText}
                        onChange={(e) => setStickerText(e.target.value)}
                      />
                      <label className="ig-toggle-row">
                        <span>Close Friends ring</span>
                        <input
                          type="checkbox"
                          checked={isCloseFriends}
                          onChange={(e) => setIsCloseFriends(e.target.checked)}
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      <div className="ig-studio-meta-grid">
                        <input
                          type="text"
                          maxLength={120}
                          className="ig-input-field"
                          placeholder="Add location"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                        />
                        <select
                          className="ig-input-field"
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                        >
                          <option value="Photography">Photography</option>
                          <option value="Coffee & Food">Coffee & Food</option>
                          <option value="Nature">Nature</option>
                          <option value="Music">Music</option>
                          <option value="Ceramics">Ceramics</option>
                          <option value="Architecture">Architecture</option>
                        </select>
                      </div>

                      <label className="ig-toggle-row">
                        <span>Turn off commenting</span>
                        <input
                          type="checkbox"
                          checked={commentsDisabled}
                          onChange={(e) => setCommentsDisabled(e.target.checked)}
                        />
                      </label>
                    </>
                  )}

                  <div className="ig-studio-share-actions">
                    <button
                      type="button"
                      className="ig-btn ig-btn--secondary"
                      onClick={handleSaveDraft}
                    >
                      Save draft
                    </button>
                    <button
                      type="button"
                      className="ig-btn ig-btn--primary"
                      disabled={selectedAssets.length === 0 || publishing}
                      onClick={() => void handlePublish()}
                    >
                      {publishing ? 'Sharing...' : `Share ${mode}`}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Discard Draft Confirmation Sheet */}
        {confirmDiscard && (
          <div className="ig-studio-discard-backdrop" onClick={() => setConfirmDiscard(false)}>
            <div className="ig-studio-discard-card" onClick={(e) => e.stopPropagation()}>
              <h3>Discard {mode}?</h3>
              <p>If you leave now, your edits won’t be shared. You can save them as a draft.</p>
              <button
                type="button"
                className="ig-studio-discard-btn is-danger"
                onClick={() => {
                  stopCameraStream();
                  setModal({ type: 'none' });
                }}
              >
                Discard
              </button>
              <button type="button" className="ig-studio-discard-btn" onClick={handleSaveDraft}>
                Save draft
              </button>
              <button
                type="button"
                className="ig-studio-discard-btn"
                onClick={() => setConfirmDiscard(false)}
              >
                Keep editing
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
